// The transcript of one recording: make it, read it, copy it, save it as text or subtitles, delete it.
// The only question is the language, asked once. The recording is found by itself, and the transcript is saved in its folder.
import { messageOf } from "../domain/errors.js";
import { formatClock, toPlainText, toSrt, transcriptFileName } from "../domain/transcription/transcript.js";
import { formatBytes, formatDuration } from "../shared/format.js";
import { modelForLanguage } from "../domain/transcription/models.js";
import { canUseGpu } from "../transcription/gpuSupport.js";
import { isModelCached } from "../transcription/transformersCache.js";
import { el, setText } from "./dom.js";
import { BETA_NOTE, betaBadge } from "./beta.js";
import { confirmDelete } from "./dialog.js";
import { icon } from "./icons.js";
import { askToTranscribe, languageName, requireFolder, showUnsupported } from "./prompts.js";

/** Saves text as a file by the usual download link. It goes to the Downloads folder. */
function downloadText(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function eta(ms) {
  return ms === null || ms === undefined ? "" : ms < 60_000 ? "Less than a minute left." : `About ${Math.ceil(ms / 60_000)} min left.`;
}

/** What is worth saying about a transcript under its title. */
const factsOf = (t) => [formatDuration(t.durationSec * 1000), t.language && t.language !== "auto" ? languageName(t.language) : null].filter(Boolean);

/**
 * @param {object} deps
 * @param {HTMLElement} deps.container
 * @param {ReturnType<typeof import("../transcription/createLibraryTranscription.js").createLibraryTranscription>} deps.transcription
 * @param {(id: string) => object | undefined} deps.findRecord The recording as the page knows it: id, title, folder, file name, location.
 * @param {{ read: () => Promise<string | null>, save: (code: string) => Promise<void> }} deps.language The saved choice, null until made.
 * @param {(error: unknown) => void} deps.onError
 * @param {() => void} deps.onClearError
 * @param {() => Promise<void>} deps.onChanged A transcript was made or deleted.
 * @param {(recordId: string) => void} deps.onRunning A transcript is starting, so its page should be in front.
 * @param {() => void} deps.onLeave There is nothing left to show here, so the list should be in front.
 */
export function createTranscriptView({ container, transcription, findRecord, language, onError, onClearError, onChanged, onRunning, onLeave }) {
  let running = null; // { recordId, node } while a transcript is being made
  let shownId = null; // whose transcript is on screen, so one that finishes in the background never covers another

  function put(recordId, ...nodes) {
    shownId = recordId;
    container.replaceChildren(...nodes.filter(Boolean));
  }

  async function askToDelete(t) {
    const yes = await confirmDelete({
      title: "Delete this transcript?",
      what: t.title,
      details: factsOf(t).join(" · "),
      text: "The recording is not touched, and neither are the text files saved next to it.",
      confirm: "Delete transcript",
      keep: "Keep it",
    });
    if (!yes) return;
    await transcription.repository.remove(t.recordId);
    await onChanged();
    onLeave();
  }

  function open(t) {
    const record = findRecord(t.recordId);
    const copyButton = el("button", { class: "btn small", text: "Copy text" });
    copyButton.addEventListener("click", () => {
      void navigator.clipboard.writeText(toPlainText(t.segments)).then(() => {
        setText(copyButton, "Copied");
        setTimeout(() => setText(copyButton, "Copy text"), 1500);
      }, onError);
    });
    const body = t.segments.length
      ? t.segments.map((s) => el("div", { class: "seg" }, [el("time", { text: formatClock(s.start) }), el("span", { text: s.text })]))
      : [el("p", { class: "muted", text: "No speech was found in this recording." })];
    const where = t.files?.length
      ? el("p", { class: "faint", text: `Saved next to the recording: ${t.files.join(" and ")}.` })
      : t.filesError
        ? el("p", { class: "notice warn", text: t.filesError })
        : null;
    put(
      t.recordId,
      el("div", { class: "stack tight" }, [
        el("h1", { text: record?.title ?? t.title }),
        el("div", { class: "meta dots" }, [el("span", {}, ["Transcript", betaBadge()]), ...factsOf(t).map((text) => el("span", { text }))]),
      ]),
      el("div", { class: "row spread" }, [
        el("div", { class: "row tight" }, [
          copyButton,
          el("button", {
            class: "btn small",
            text: "Save as text",
            on: {
              click: () =>
                downloadText(transcriptFileName(`${t.title} transcript`, "txt"), toPlainText(t.segments, { timestamps: true }), "text/plain"),
            },
          }),
          el("button", {
            class: "btn small",
            text: "Save as subtitles",
            on: { click: () => downloadText(transcriptFileName(`${t.title} transcript`, "srt"), toSrt(t.segments), "text/plain") },
          }),
          // Without its recording there is nothing to listen to again.
          record ? el("button", { class: "btn small", text: "Transcribe again", on: { click: () => void startFor(record, { ask: true }) } }) : null,
        ]),
        el(
          "button",
          {
            class: "btn small icon-only quiet danger",
            attrs: { "aria-label": "Delete transcript", title: "Delete transcript" },
            on: { click: () => void askToDelete(t).catch(onError) },
          },
          [icon("trash")],
        ),
      ]),
      where,
      el("section", { class: "card transcript-text" }, body),
      el("p", { class: "faint", text: BETA_NOTE }),
    );
  }

  /**
   * Starts at once when nothing is missing. Otherwise asks first: for the language and the download, then for the folder.
   * @param {{ ask?: boolean }} [options] ask: ask for the language anyway. A second try is mostly about having picked the wrong one.
   */
  async function startFor(record, { ask = false } = {}) {
    onClearError();
    try {
      if (running) throw new Error("Another recording is being transcribed. Wait for it to finish, or stop it first.");
      if (!(await canUseGpu())) return showUnsupported();
      let spoken = await language.read();
      const model = modelForLanguage(spoken ?? undefined);
      if (ask || !spoken || !(await isModelCached(model.repo, model.dtype).catch(() => false))) {
        spoken = await askToTranscribe(spoken);
        if (!spoken) return;
        await language.save(spoken);
      }
      const root = await requireFolder(transcription.access, record);
      if (root) await run(record, root, spoken);
    } catch (e) {
      onError(e);
    }
  }

  async function run(record, root, spoken) {
    const model = modelForLanguage(spoken);
    const cached = await isModelCached(model.repo, model.dtype).catch(() => false);
    const progress = el("progress", { attrs: { max: "1", value: "0" } });
    const status = el("p", { class: "muted", attrs: { "aria-live": "polite" } });
    const live = el("div", { class: "transcript-text" });
    const stopButton = el("button", { class: "btn", text: "Stop" });
    const note = cached
      ? null
      : el("p", {
          class: "notice",
          text: "One time only: the speech model is being downloaded to your computer. It is kept, so later transcripts start straight away.",
        });
    const node = el("div", { class: "stack" }, [
      el("h1", { text: record.title }),
      el("section", { class: "card stack" }, [
        el("h2", {}, ["Transcribing", betaBadge()]),
        note,
        el("p", { class: "muted", text: `Language: ${languageName(spoken)}` }),
        el("p", { class: "faint", text: "Keep this tab open until it finishes. A long call can take a while." }),
        progress,
        status,
        el("div", { class: "row" }, [stopButton]),
        live,
      ]),
    ]);
    const controller = new AbortController();
    running = { recordId: record.id, node };
    put(record.id, node);
    onRunning(record.id);
    window.onbeforeunload = () => true;
    stopButton.addEventListener("click", () => {
      controller.abort();
      stopButton.disabled = true;
      setText(status, "Stopping after this part...");
    });
    /** The model is put away first, so the next transcript cannot start while it is still going. */
    const finish = async () => {
      await transcription.engine.dispose().catch((e) => console.warn(messageOf(e)));
      running = null;
      window.onbeforeunload = null;
      await onChanged();
    };
    try {
      const file = await transcription.access.readFile(root, record);
      const t = await transcription.service.run({
        record,
        file,
        language: spoken,
        signal: controller.signal,
        onProgress: (p) => {
          if (p.phase === "decoding") setText(status, "Reading the recording...");
          if (p.phase === "model") {
            progress.value = p.totalBytes ? p.loadedBytes / p.totalBytes : 0;
            setText(status, `Getting the speech model (${formatBytes(p.loadedBytes)} of ${formatBytes(p.totalBytes)})...`);
          }
          if (p.phase === "transcribing") {
            progress.value = p.total ? p.done / p.total : 1;
            setText(status, `Part ${p.done} of ${p.total}. ${eta(p.etaMs)}`.trim());
            live.replaceChildren(
              ...p.segments
                .slice(-4)
                .map((s) => el("div", { class: "seg" }, [el("time", { text: formatClock(s.start) }), el("span", { text: s.text })])),
            );
          }
        },
      });
      await finish();
      if (shownId === record.id) open(t);
    } catch (e) {
      await finish();
      if (shownId === record.id) onLeave();
      if (e?.code === "model-failed") showUnsupported({ failed: true });
      else if (e?.code !== "cancelled") onError(e);
    }
  }

  return {
    startFor,
    open,
    runningId: () => running?.recordId ?? null,
    showRunning: () => put(running.recordId, running.node),
    /** The page moved away from here. */
    left: () => void (shownId = null),
  };
}
