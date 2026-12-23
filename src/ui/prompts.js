// What the library asks or says before it touches a recording. Each resolves when the person answers; closing the pop-up is a "no".
import { languageFor } from "../domain/transcription/language.js";
import { modelForLanguage } from "../domain/transcription/models.js";
import { isModelCached } from "../transcription/transformersCache.js";
import { BETA_NOTE, betaBadge } from "./beta.js";
import { dialogButton, openDialog } from "./dialog.js";
import { el, setText, show } from "./dom.js";
import { icon } from "./icons.js";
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
    actions: [dialogButton("OK", () => close(), { kind: "primary" })],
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
    const tip = el("p", { class: "faint", attrs: { "aria-live": "polite" } });
    const download = el("strong");
    const downloadText = el("span");
    const fact = (name, children) => el("li", {}, [icon(name), el("div", {}, children)]);
    const start = dialogButton("Transcribe", () => {
      answer = picker.value();
      close();
    }, { kind: "primary" });
    const describe = async (code) => {
      const advice = languageFor(code).tip;
      setText(tip, advice ?? "");
      show(tip, Boolean(advice));
      const model = modelForLanguage(code);
      const cached = await isModelCached(model.repo, model.dtype).catch(() => false);
      if (picker.value() !== code) return; // changed again while we looked
      setText(start, cached ? "Transcribe" : "Download and transcribe");
      setText(download, cached ? "The speech model is ready" : `Downloads a speech model, about ${Math.round(model.downloadMb / 10) * 10} MB`);
      setText(downloadText, cached ? "It is already on this computer." : "One time only. It is kept on this computer.");
    };
    const picker = createLanguagePicker(saved, (code) => void describe(code));
    const { close } = openDialog({
      title: "Transcribe on this computer",
      badge: betaBadge(),
      body: [
        el("label", { class: "field" }, ["What language are your meetings in?", picker.node]),
        tip,
        el("ul", { class: "facts" }, [
          fact("download", [download, downloadText]),
          fact("shield", [el("strong", { text: "Your recording stays here" }), el("span", { text: "It is turned into text on this computer and never uploaded." })]),
        ]),
        el("p", { class: "faint", text: BETA_NOTE }),
      ],
      actions: [dialogButton("Cancel", () => close()), start],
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
    }, { kind: "primary" });
    const { close } = openDialog({
      title: "Allow access to your recordings",
      body: [
        el("p", { text: `Call Recorder needs to read ${chosen ? `"${record.location.folderName}"` : "Downloads/Call Recordings"}.` }),
        chosen ? null : el("p", { class: "muted", text: 'Next, pick the "Call Recordings" folder inside Downloads.' }),
        el("p", { class: "faint", text: "Everything stays on your computer." }),
      ],
      actions: [dialogButton("Cancel", () => close()), allow],
      onClose: () => {
        if (!done) resolve(null);
      },
    });
  });
}

/** "Hinglish" */
export const languageName = (code) => languageFor(code).name;
