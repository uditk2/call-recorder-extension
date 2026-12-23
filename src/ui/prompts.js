// What the library asks or says before it touches a recording. Each resolves when the person answers; closing the pop-up is a "no".
import { languageFor } from "../domain/transcription/language.js";
import { modelForLanguage } from "../domain/transcription/models.js";
import { isModelCached } from "../transcription/transformersCache.js";
import { dialogButton, openDialog } from "./dialog.js";
import { el, setText } from "./dom.js";
import { createLanguagePicker } from "./languagePicker.js";

/** Says why there will be no transcript here. */
export function showUnsupported({ failed = false } = {}) {
  const { close } = openDialog({
    title: "Transcripts won't work on this computer",
    body: [
      el("p", {
        text: failed
          ? "The speech model runs on your own computer, and this computer's graphics chip could not run it. It may not have enough memory."
          : "The speech model runs on your own computer and needs a graphics chip that Chrome can use. We couldn't find one here.",
      }),
      el("p", { class: "muted", text: "Your recording is saved, and you can still save or share its audio." }),
    ],
    actions: [dialogButton("OK", () => close(), { primary: true })],
  });
}

/**
 * Asks for the language, and says what will be downloaded, before anything is. Nothing happens until the button is pressed.
 * @param {string | null} saved The language chosen earlier, if any.
 * @returns {Promise<string | null>} The language, or null when the person cancels.
 */
export function askToTranscribe(saved) {
  return new Promise((resolve) => {
    let answer = null;
    const note = el("p", { attrs: { "aria-live": "polite" } });
    const start = dialogButton("Transcribe", () => {
      answer = picker.value();
      close();
    }, { primary: true });
    const describe = async (code) => {
      const model = modelForLanguage(code);
      const cached = await isModelCached(model.repo, model.dtype).catch(() => false);
      if (picker.value() !== code) return; // changed again while we looked
      setText(start, cached ? "Transcribe" : "Download and transcribe");
      setText(
        note,
        cached
          ? "The speech model is already on your computer. Your recording is turned into text here and is never uploaded."
          : `To do this, we download a speech model to your computer: about ${Math.round(model.downloadMb / 10) * 10} MB, one time only. Your recording is then turned into text here. It is never uploaded.`,
      );
    };
    const picker = createLanguagePicker(saved, (code) => void describe(code));
    const { close } = openDialog({
      title: "Transcribe on this computer",
      body: [el("p", { class: "muted", text: "What language are your meetings in?" }), picker.node, note],
      actions: [start, dialogButton("Cancel", () => close())],
      onClose: () => resolve(answer),
    });
    void describe(picker.value());
  });
}

/**
 * The recordings folder, asking for it once when Chrome has not allowed it yet.
 * @param {import("../transcription/recordingsAccess.js").RecordingsAccess} access
 * @param {object} record
 * @returns {Promise<FileSystemDirectoryHandle | null>} null when the person says no.
 */
export async function requireFolder(access, record) {
  const ready = await access.ready(record).catch(() => null);
  if (ready) return ready;
  const chosen = record.location?.kind === "folder";
  return new Promise((resolve, reject) => {
    let done = false;
    const allow = dialogButton("Allow access", () => {
      allow.disabled = true;
      // Chrome's folder prompt only opens from a click, so this runs straight from the button.
      access.grant(record).then(
        (root) => {
          done = true;
          close();
          resolve(root);
        },
        (e) => {
          done = true;
          close();
          if (e?.name === "AbortError") resolve(null);
          else reject(e);
        },
      );
    }, { primary: true });
    const { close } = openDialog({
      title: "Allow access to your recordings",
      body: [
        el("p", { text: `Call Recorder needs to read ${chosen ? `"${record.location.folderName}"` : "Downloads/Call Recordings"}.` }),
        chosen ? null : el("p", { class: "muted", text: 'Next, pick the "Call Recordings" folder inside Downloads.' }),
        el("p", { class: "faint", text: "Everything stays on your computer." }),
      ],
      actions: [allow, dialogButton("Cancel", () => close())],
      onClose: () => {
        if (!done) resolve(null);
      },
    });
  });
}

/** "Hinglish" */
export const languageName = (code) => languageFor(code).name;
