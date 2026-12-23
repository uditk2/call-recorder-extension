import { KeyValueSettingsStore } from "../application/keyValueRepositories.js";
import { ChromeKeyValueStore } from "../infra/chromeKeyValueStore.js";
import { formatBytes, formatDuration } from "../shared/format.js";
import { createLibraryTranscription } from "../transcription/createLibraryTranscription.js";
import { background, byId, el, setText, show, showError } from "./dom.js";
import { RecordingAudio, extractAudioLazily } from "../audio/recordingAudio.js";
import { createLanguagePicker } from "./languagePicker.js";
import { requireFolder } from "./prompts.js";
import { openShareDialog } from "./shareDialog.js";
import { createTranscriptsView } from "./transcripts.js";
const list = byId("list");
const empty = byId("empty");
const errorBox = byId("error");
let records = [];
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
});
function selectTab(name) {
  for (const id of ["recordings", "transcripts"]) {
    byId(`tab-${id}`).setAttribute("aria-selected", String(id === name));
    show(byId(`pane-${id}`), id === name);
  }
  if (name === "transcripts" && !view.isRunning()) void view.showList();
}
byId("tab-recordings").addEventListener("click", () => selectTab("recordings"));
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
function button(label, onClick, extra = "") {
  return el("button", {
    class: `btn small ${extra}`.trim(),
    text: label,
    on: {
      click: () => {
        show(errorBox, false);
        void onClick()
          .catch((e) => showError(errorBox, e))
          .finally(load);
      },
    },
  });
}
function card(r) {
  const status = STATUS[r.status];
  const live = r.status === "recording" || r.status === "saving";
  const where = whereText(r);
  const actions = [];
  if (r.status === "unfinished" || r.status === "failed") {
    actions.push(button("Save now", () => background("recording/recover", { recordId: r.id }).then(() => {}), "primary"));
  }
  if (r.status === "saved" && r.location?.kind === "downloads") {
    actions.push(button("Show in folder", () => background("recording/reveal", { recordId: r.id }).then(() => {})));
    actions.push(
      button("Delete file", () => background("recording/remove", { recordId: r.id, deleteFile: true }).then(() => {}), "danger"),
    );
  }
  if (r.status === "saved") {
    actions.push(
      button("Transcribe", () => view.startFor(forTranscript(r))),
      button("Save audio", () => saveAudio(r)),
      button("Share", () => share(r)),
    );
  }
  if (!live && !(r.status === "saved" && r.location?.kind === "downloads")) {
    actions.push(
      button("Remove from list", () => background("recording/remove", { recordId: r.id, deleteFile: false }).then(() => {}), "danger"),
    );
  }
  return el("article", { class: "card rec-item" }, [
    el("div", { class: "row spread" }, [
      el("div", { class: "title clip", text: titleOf(r) }),
      el("span", { class: `chip ${status.kind}`.trim(), text: status.label }),
    ]),
    el("div", { class: "meta" }, [
      el("span", { text: r.siteName }),
      el("span", { text: new Date(r.startedAt).toLocaleString() }),
      r.durationMs !== undefined ? el("span", { text: formatDuration(r.durationMs) }) : null,
      r.sizeBytes !== undefined ? el("span", { text: formatBytes(r.sizeBytes) }) : null,
    ]),
    where ? el("div", { class: "faint clip", text: where, attrs: { title: where } }) : null,
    audioNotes.has(r.id) ? el("p", { class: "notice", text: audioNotes.get(r.id) }) : null,
    r.warning ? el("p", { class: "notice warn", text: r.warning }) : null,
    r.error && r.status !== "saved" ? el("p", { class: "notice err", text: r.error }) : null,
    actions.length ? el("div", { class: "row" }, actions) : null,
  ]);
}
let poll;
async function load() {
  clearTimeout(poll);
  try {
    records = await background("recording/list", {});
    list.replaceChildren(...records.map(card));
    show(empty, records.length === 0);
    // While something is recording or saving the page keeps itself fresh.
    if (records.some((r) => r.status === "recording" || r.status === "saving")) poll = setTimeout(() => void load(), 2000);
  } catch (e) {
    showError(errorBox, e);
  }
}
setText(byId("empty"), "No recordings yet. Open a call tab, click the extension icon and press Start.");
void load();
void showLanguage();
