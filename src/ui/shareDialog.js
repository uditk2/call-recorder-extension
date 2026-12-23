// Share: hands the audio, the transcript or both to the computer's own share window. Nothing is uploaded by us, and no link is made.
import { toPlainText, transcriptFileName } from "../domain/transcription/transcript.js";
import { formatBytes } from "../shared/format.js";
import { dialogButton, openDialog } from "./dialog.js";
import { el, setText, show, showError } from "./dom.js";

const CANNOT_SHARE = "This computer can't share files from Chrome, so they are saved next to the recording instead.";

/**
 * @param {object} options
 * @param {string} options.title
 * @param {Promise<File>} options.audio Being made while the pop-up is open.
 * @param {import("../domain/transcription/transcript.js").Transcript | undefined} options.transcript
 * @param {(files: File[]) => Promise<string>} options.save Used when this computer cannot share files. Says where they went.
 * @param {Pick<Navigator, "share" | "canShare">} [options.sharer]
 */
export function openShareDialog({ title, audio, transcript, save, sharer = navigator }) {
  const text = transcript?.segments.length
    ? new File([toPlainText(transcript.segments, { timestamps: true })], transcriptFileName(`${title} transcript`, "txt"), { type: "text/plain" })
    : null;
  let audioFile = null;
  const status = el("p", { class: "faint", text: "Getting the audio ready...", attrs: { "aria-live": "polite" } });
  const how = el("p", { class: "faint", text: "We don't upload anything." });
  const error = el("p", { class: "notice err" });
  show(error, false);
  const option = (label, enabled) => {
    const box = el("input", { attrs: { type: "checkbox" } });
    box.checked = enabled;
    box.disabled = !enabled;
    const name = el("span", { text: label });
    return { box, name, node: el("label", { class: "check" }, [box, name]) };
  };
  const audioOption = option("Audio", true);
  const textOption = text ? option(`Transcript (${formatBytes(text.size)})`, true) : null;
  const chosen = () => [audioOption.box.checked ? audioFile : null, textOption?.box.checked ? text : null].filter(Boolean);
  // Waits for the audio only when it is wanted.
  const pending = () => audioOption.box.checked && !audioFile;
  const canShare = () => Boolean(sharer.canShare?.({ files: chosen() }));
  const send = dialogButton("Share", () => void press(), { kind: "primary" });
  const refresh = () => {
    send.disabled = pending() || chosen().length === 0;
    if (send.disabled) return;
    const works = canShare();
    setText(send, works ? "Share" : "Save files");
    setText(how, works ? "This opens your computer's share window. We don't upload anything." : CANNOT_SHARE);
  };
  async function press() {
    show(error, false);
    const files = chosen();
    try {
      if (canShare()) {
        // Chrome opens the share window only for a click, so nothing may be waited for before this line.
        await sharer.share({ files, title });
        close();
      } else {
        send.disabled = true;
        setText(status, await save(files));
        show(status, true);
      }
    } catch (e) {
      if (e?.name !== "AbortError") showError(error, e); // closing the share window is not a mistake
      refresh();
    }
  }
  const { close } = openDialog({
    title: "Share",
    body: [
      el("div", { class: "stack" }, [audioOption.node, textOption?.node ?? null]),
      status,
      error,
      how,
    ],
    actions: [dialogButton("Close", () => close()), send],
  });
  for (const o of [audioOption, textOption]) o?.box.addEventListener("change", refresh);
  refresh();
  audio.then(
    (file) => {
      audioFile = file;
      setText(audioOption.name, `Audio (${formatBytes(file.size)})`);
      show(status, false);
      refresh();
    },
    (e) => {
      audioOption.box.checked = false;
      audioOption.box.disabled = true;
      show(status, false);
      showError(error, e);
      refresh();
    },
  );
}
