import { KeyValueSettingsStore } from "../application/keyValueRepositories.js";
import { ChromeKeyValueStore } from "../infra/chromeKeyValueStore.js";
import { formatBytes, formatDuration } from "../shared/format.js";
import { createLibraryTranscription } from "../transcription/createLibraryTranscription.js";
import { background, byId, el, setText, show, showError } from "./dom.js";
import { RecordingAudio, extractAudioLazily } from "../audio/recordingAudio.js";
import { confirmDelete } from "./dialog.js";
import { icon } from "./icons.js";
import { createLanguagePicker } from "./languagePicker.js";
import { requireFolder } from "./prompts.js";
import { openShareDialog } from "./shareDialog.js";
import { createTranscriptsView } from "./transcripts.js";
const list = byId("list");
const empty = byId("empty");
const errorBox = byId("error");
let records = [];
/** Finished transcripts by recording, so a card can open its own. */
let transcripts = new Map();
const titleOf = (r) => r.tabTitle || r.siteName;
/** What the Transcripts tab needs to find a recording and save its transcript next to it. */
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
const view = createTranscriptsView({
  language,
  container: byId("pane-transcripts"),
  transcription,
  findRecord: async (id) => {
    const r = (await background("recording/list", {})).find((x) => x.id === id);
    return r && forTranscript(r);
  },
  onError: (e) => showError(errorBox, e),
  onClearError: () => show(errorBox, false),
  onRunning: () => selectTab("transcripts"),
  onChanged: () => void load(),
});
const PAGES = { recordings: "My recordings", transcripts: "Transcripts" };
/** The address keeps the tab (library.html#transcripts), so a reload stays on it and the settings page can link to it. */
function selectTab(name) {
  for (const id of Object.keys(PAGES)) {
    if (id === name) byId(`tab-${id}`).setAttribute("aria-current", "page");
    else byId(`tab-${id}`).removeAttribute("aria-current");
    show(byId(`pane-${id}`), id === name);
  }
  setText(byId("heading"), PAGES[name]);
  document.title = `${PAGES[name]} - Call Recorder`;
  if (location.hash !== `#${name}`) history.replaceState(null, "", `#${name}`);
  if (name === "transcripts" && !view.isRunning()) void view.showList();
}
const tabInAddress = () => (location.hash === "#transcripts" ? "transcripts" : "recordings");
window.addEventListener("hashchange", () => selectTab(tabInAddress()));
// With a transcript open the address already says #transcripts, so pressing the tab again has to bring the list back itself.
byId("tab-transcripts").addEventListener("click", () => selectTab("transcripts"));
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
/** @param {{ kind?: string; iconName?: string; iconOnly?: boolean }} [look] An icon-only button still has its label, for the tooltip and screen readers. */
function button(label, onClick, { kind = "", iconName, iconOnly = false } = {}) {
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
    [iconName ? icon(iconName) : null, iconOnly ? null : el("span", { text: label })],
  );
  return node;
}
const when = (r) => new Date(r.startedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
const factsOf = (r) =>
  [when(r), r.durationMs !== undefined ? formatDuration(r.durationMs) : null, r.sizeBytes !== undefined ? formatBytes(r.sizeBytes) : null].filter(Boolean);

/** Deleting is asked about first, whenever it loses a recording: its file, or the only copy of one that was never saved. */
async function askToDelete(r) {
  const saved = r.status === "saved";
  const yes = await confirmDelete({
    title: saved ? "Delete this recording?" : "Delete this unsaved recording?",
    what: titleOf(r),
    details: factsOf(r).join(" · "),
    text: saved
      ? "The video file is deleted from this computer for good. Its transcript and saved audio, if there are any, stay in the folder."
      : "It has not been saved as a file yet, so this is the only copy. It is deleted for good.",
    confirm: "Delete recording",
    keep: "Keep recording",
  });
  if (yes) await background("recording/remove", { recordId: r.id, deleteFile: saved });
}
function actionsFor(r) {
  if (r.status === "recording" || r.status === "saving") return null;
  const main = [];
  const side = [];
  const inDownloads = r.location?.kind === "downloads";
  if (r.status === "saved") {
    const transcript = transcripts.get(r.id);
    main.push(
      transcript
        ? button("Open transcript", async () => {
            selectTab("transcripts");
            view.open(transcript);
          }, { iconName: "text" })
        : button("Transcribe", () => view.startFor(forTranscript(r)), { kind: "primary", iconName: "text" }),
      button("Save audio", () => saveAudio(r), { kind: "quiet", iconName: "audio" }),
      button("Share", () => share(r), { kind: "quiet", iconName: "share" }),
    );
    if (inDownloads) side.push(button("Show in folder", () => background("recording/reveal", { recordId: r.id }), { kind: "quiet", iconName: "folder", iconOnly: true }));
    else side.push(button("Remove from list", () => background("recording/remove", { recordId: r.id, deleteFile: false }), { kind: "quiet" }));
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
let poll;
async function load() {
  clearTimeout(poll);
  try {
    records = await background("recording/list", {});
    transcripts = new Map((await transcription.repository.all()).map((t) => [t.recordId, t]));
    list.replaceChildren(...records.map(card));
    show(empty, records.length === 0);
    // While something is recording or saving the page keeps itself fresh.
    if (records.some((r) => r.status === "recording" || r.status === "saving")) poll = setTimeout(() => void load(), 2000);
  } catch (e) {
    showError(errorBox, e);
  }
}
setText(byId("empty"), "No recordings yet. Open a call tab, click the extension icon and press Start.");
selectTab(tabInAddress());
void load();
void showLanguage();
