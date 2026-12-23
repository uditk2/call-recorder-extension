import { KeyValueSettingsStore } from "../application/keyValueRepositories.js";
import { ChromeKeyValueStore } from "../infra/chromeKeyValueStore.js";
import { formatBytes, formatDuration } from "../shared/format.js";
import { createLibraryTranscription } from "../transcription/createLibraryTranscription.js";
import { background, byId, el, setText, show, showError } from "./dom.js";
import { RecordingAudio, extractAudioLazily } from "../audio/recordingAudio.js";
import { confirmDelete } from "./dialog.js";
import { betaBadge } from "./beta.js";
import { icon } from "./icons.js";
import { createLanguagePicker } from "./languagePicker.js";
import { requireFolder } from "./prompts.js";
import { openShareDialog } from "./shareDialog.js";
import { createTranscriptView } from "./transcripts.js";
const list = byId("list");
const empty = byId("empty");
const errorBox = byId("error");
let records = [];
/** Finished transcripts by recording, so a card can open its own. */
let transcripts = new Map();
const titleOf = (r) => r.tabTitle || r.siteName;
/** What it takes to find a recording and save its transcript next to it. */
const forTranscript = (r) => ({ id: r.id, title: titleOf(r), fileName: r.fileName, folder: r.folder, location: r.location });
const settings = new KeyValueSettingsStore(new ChromeKeyValueStore());
const language = {
  read: async () => (await settings.read()).language,
  save: async (code) => {
    await settings.write({ language: code });
    await showLanguage();
  },
};
/** The row above the list, there once the person has chosen. Changing it counts for every transcript made from then on. */
async function showLanguage() {
  const chosen = await language.read();
  show(byId("language"), chosen !== null);
  if (!chosen) return;
  const picker = createLanguagePicker(chosen, (code) => void settings.write({ language: code }).catch((e) => showError(errorBox, e)));
  byId("language-picker").replaceChildren(picker.node);
}
const transcription = createLibraryTranscription();
const audio = new RecordingAudio({ access: transcription.access, extract: extractAudioLazily });
/** What Save audio did, by recording, for as long as this page is open. */
const audioNotes = new Map();
const view = createTranscriptView({
  language,
  container: byId("pane-transcript"),
  transcription,
  findRecord: (id) => {
    const r = records.find((x) => x.id === id);
    return r && forTranscript(r);
  },
  onError: (e) => showError(errorBox, e),
  onClearError: () => show(errorBox, false),
  onRunning: (id) => goTo(id),
  onLeave: () => goTo(null),
  onChanged: () => load(),
});
/** Each transcript has an address of its own (library.html#transcript=<recording>), so Back and reload do what they should. */
const PREFIX = "#transcript=";
const idInAddress = () => (location.hash.startsWith(PREFIX) ? decodeURIComponent(location.hash.slice(PREFIX.length)) : null);
function goTo(id) {
  const hash = id === null ? "#recordings" : PREFIX + encodeURIComponent(id);
  if (location.hash === hash) showPage();
  else location.hash = hash; // showPage follows from the hashchange event
}
/** Shows what the address asks for: the list, or one recording's transcript. */
function showPage() {
  const id = idInAddress();
  const transcript = transcripts.get(id);
  const isRunning = id !== null && view.runningId() === id;
  const onTranscript = isRunning || transcript !== undefined;
  if (isRunning) view.showRunning();
  else if (transcript) view.open(transcript);
  else {
    view.left();
    void load(); // a transcript may have started or ended since the list was drawn
  }
  show(byId("page-list"), !onTranscript);
  show(byId("page-transcript"), onTranscript);
  document.title = `${onTranscript ? "Transcript" : "My recordings"} - Call Recorder`;
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", showPage);
const STATUS = {
  recording: { label: "Recording", kind: "warn" },
  saving: { label: "Saving", kind: "warn" },
  saved: { label: "Saved", kind: "ok" },
  unfinished: { label: "Not saved yet", kind: "warn" },
  failed: { label: "Failed", kind: "err" },
};
function whereText(r) {
  if (r.status !== "saved" || !r.location) return null;
  return r.location.kind === "folder" ? `Folder: ${r.location.folderName}` : r.location.path;
}
async function saveAudio(r) {
  const record = forTranscript(r);
  const root = await requireFolder(transcription.access, record);
  if (!root) return;
  audioNotes.set(r.id, "Taking the audio out...");
  await load();
  try {
    const file = await audio.save(root, record);
    audioNotes.set(r.id, `Audio saved next to the recording: ${file.name} (${formatBytes(file.size)})`);
  } catch (e) {
    audioNotes.delete(r.id);
    throw e;
  }
}
async function share(r) {
  const record = forTranscript(r);
  const root = await requireFolder(transcription.access, record);
  if (!root) return;
  const transcript = await transcription.repository.get(r.id);
  openShareDialog({
    title: record.title,
    audio: audio.make(root, record),
    transcript,
    save: async (files) => {
      for (const file of files) await transcription.access.writeNextTo(root, record, file.name, file);
      if (r.location?.kind === "downloads") await background("recording/reveal", { recordId: r.id }).catch(() => {});
      return "Saved next to the recording.";
    },
  });
}
/** @param {{ kind?: string; iconName?: string; iconOnly?: boolean; badge?: Node | null }} [look] An icon-only button still has its label, for the tooltip and screen readers. */
function button(label, onClick, { kind = "", iconName, iconOnly = false, badge = null } = {}) {
  const node = el(
    "button",
    {
      class: `btn small ${iconOnly ? "icon-only" : ""} ${kind}`.replace(/\s+/g, " ").trim(),
      attrs: iconOnly ? { "aria-label": label, title: label } : {},
      on: {
        click: () => {
          show(errorBox, false);
          void onClick()
            .catch((e) => showError(errorBox, e))
            .finally(load);
        },
      },
    },
    [iconName ? icon(iconName) : null, iconOnly ? null : el("span", { text: label }), badge],
  );
  return node;
}
const when = (r) => new Date(r.startedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
const factsOf = (r) =>
  [when(r), r.durationMs !== undefined ? formatDuration(r.durationMs) : null, r.sizeBytes !== undefined ? formatBytes(r.sizeBytes) : null].filter(Boolean);

/** A transcript belongs to its recording, so it goes when the recording goes. */
async function remove(r, deleteFile) {
  await background("recording/remove", { recordId: r.id, deleteFile });
  await transcription.repository.remove(r.id);
}
/** Deleting is asked about first, whenever it loses a recording: its file, or the only copy of one that was never saved. */
async function askToDelete(r) {
  const saved = r.status === "saved";
  const what = transcripts.has(r.id) ? "The video file and its transcript are" : "The video file is";
  const yes = await confirmDelete({
    title: saved ? "Delete this recording?" : "Delete this unsaved recording?",
    what: titleOf(r),
    details: factsOf(r).join(" · "),
    text: saved
      ? `${what} deleted from this computer for good. Text and audio files you have in its folder stay there.`
      : "It has not been saved as a file yet, so this is the only copy. It is deleted for good.",
    confirm: "Delete recording",
    keep: "Keep recording",
  });
  if (yes) await remove(r, saved);
}
/** Taking a recording off the list leaves its files alone, so it only asks when a transcript would go with it. */
async function removeFromList(r) {
  const yes =
    !transcripts.has(r.id) ||
    (await confirmDelete({
      title: "Remove from the list?",
      what: titleOf(r),
      details: factsOf(r).join(" · "),
      text: "The video and the other files in its folder stay. The transcript kept here is deleted.",
      confirm: "Remove",
      keep: "Keep it",
    }));
  if (yes) await remove(r, false);
}
function actionsFor(r) {
  if (r.status === "recording" || r.status === "saving") return null;
  if (view.runningId() === r.id) return el("div", { class: "row" }, [button("Transcribing... See progress", async () => goTo(r.id), { iconName: "text" })]);
  const main = [];
  const side = [];
  const inDownloads = r.location?.kind === "downloads";
  if (r.status === "saved") {
    const transcript = transcripts.get(r.id);
    main.push(
      transcript
        ? button("Open transcript", async () => goTo(r.id), { iconName: "text" })
        : button("Transcribe", () => view.startFor(forTranscript(r)), { kind: "primary", iconName: "text", badge: betaBadge({ "aria-hidden": "true" }) }), // said aloud in the pop-up that follows
      button("Save audio", () => saveAudio(r), { kind: "quiet", iconName: "audio" }),
      button("Share", () => share(r), { kind: "quiet", iconName: "share" }),
    );
    if (inDownloads) side.push(button("Show in folder", () => background("recording/reveal", { recordId: r.id }), { kind: "quiet", iconName: "folder", iconOnly: true }));
    else side.push(button("Remove from list", () => removeFromList(r), { kind: "quiet" }));
  } else {
    main.push(button("Save now", () => background("recording/recover", { recordId: r.id }), { kind: "primary" }));
  }
  if (r.status !== "saved" || inDownloads) side.push(button("Delete recording", () => askToDelete(r), { kind: "quiet danger", iconName: "trash", iconOnly: true }));
  return el("div", { class: "row spread" }, [el("div", { class: "row tight" }, main), el("div", { class: "row tight" }, side)]);
}
function card(r) {
  const status = STATUS[r.status];
  const where = whereText(r);
  return el("article", { class: "card rec-item" }, [
    el("div", { class: "row spread nowrap" }, [
      el("h2", { class: "title clip", text: titleOf(r), attrs: { title: titleOf(r) } }),
      // Saved is how a recording should be, so only the others carry a label.
      r.status === "saved" ? null : el("span", { class: `chip ${status.kind}`.trim(), text: status.label }),
    ]),
    el("div", { class: "meta dots", attrs: where ? { title: where } : {} }, [el("span", { text: r.siteName }), ...factsOf(r).map((text) => el("span", { text }))]),
    audioNotes.has(r.id) ? el("p", { class: "notice", text: audioNotes.get(r.id) }) : null,
    r.warning ? el("p", { class: "notice warn", text: r.warning }) : null,
    r.error && r.status !== "saved" ? el("p", { class: "notice err", text: r.error }) : null,
    actionsFor(r),
  ]);
}
/** A transcript from before the two were deleted together, whose recording is gone. It is kept until the person deletes it. */
function leftoverCard(t) {
  return el("article", { class: "card rec-item" }, [
    el("div", { class: "row spread nowrap" }, [
      el("h2", { class: "title clip", text: t.title, attrs: { title: t.title } }),
      el("span", { class: "chip", text: "Transcript only" }),
    ]),
    el("div", { class: "meta dots" }, [el("span", { text: when({ startedAt: t.createdAt }) }), el("span", { text: "The recording was deleted" })]),
    el("div", { class: "row" }, [button("Open transcript", async () => goTo(t.recordId), { iconName: "text" })]),
  ]);
}
let poll;
async function load() {
  clearTimeout(poll);
  try {
    records = await background("recording/list", {});
    transcripts = new Map((await transcription.repository.all()).map((t) => [t.recordId, t]));
    const known = new Set(records.map((r) => r.id));
    const leftovers = [...transcripts.values()].filter((t) => !known.has(t.recordId));
    list.replaceChildren(...records.map(card), ...leftovers.map(leftoverCard));
    show(empty, records.length + leftovers.length === 0);
    // While something is recording or saving the page keeps itself fresh.
    if (records.some((r) => r.status === "recording" || r.status === "saving")) poll = setTimeout(() => void load(), 2000);
  } catch (e) {
    showError(errorBox, e);
  }
}
setText(byId("empty"), "No recordings yet. Open a call tab, click the extension icon and press Start.");
// The first look needs the lists, because the address may ask for a transcript.
void load().then(showPage);
void showLanguage();
