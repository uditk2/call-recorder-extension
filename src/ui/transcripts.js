// The Transcripts tab of the library: make a transcript of a recording, read it, copy it, save it as text or subtitles.
// The only question is the language, asked once. The recording is found by itself, and the transcript is saved in its folder.
import { messageOf } from "../domain/errors.js";
import { formatClock, toPlainText, toSrt, transcriptFileName } from "../domain/transcription/transcript.js";
import { formatBytes, formatDuration } from "../shared/format.js";
import { modelForLanguage } from "../domain/transcription/models.js";
import { canUseGpu } from "../transcription/gpuSupport.js";
import { isModelCached } from "../transcription/transformersCache.js";
import { el, setText } from "./dom.js";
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

const factsOf = (t) =>
  [
    new Date(t.createdAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }),
    formatDuration(t.durationSec * 1000),
    t.language && t.language !== "auto" ? languageName(t.language) : null,
  ].filter(Boolean);

/**
 * @param {object} deps
 * @param {HTMLElement} deps.container
 * @param {ReturnType<typeof import("../transcription/createLibraryTranscription.js").createLibraryTranscription>} deps.transcription
 * @param {(id: string) => Promise<object | undefined>} deps.findRecord The recording as the library knows it: id, title, folder, file name, location.
 * @param {{ read: () => Promise<string | null>, save: (code: string) => Promise<void> }} deps.language The saved choice, null until made.
 * @param {(error: unknown) => void} deps.onError
 * @param {() => void} deps.onClearError
 * @param {() => void} deps.onChanged A transcript was made or deleted.
 * @param {() => void} deps.onRunning A transcript is starting, so the tab that shows it should be in front.
 */
export function createTranscriptsView({ container, transcription, findRecord, language, onError, onClearError, onRunning, onChanged }) {
  let running = null; // { controller } while a transcript is being made
  let shown = 0; // counts what was put on screen, so a list that loads late never covers a transcript opened meanwhile

  async function showList() {
    const turn = ++shown;
    const transcripts = (await transcription.repository.all()).sort((a, b) => b.createdAt - a.createdAt);
    if (turn !== shown) return;
    const cards = transcripts.map((t) =>
      el("article", { class: "card rec-item" }, [
        el("h2", { class: "title clip", text: t.title, attrs: { title: t.title } }),
        el(
          "div",
          { class: "meta dots" },
          factsOf(t).map((text) => el("span", { text })),
        ),
        el("div", { class: "row spread" }, [
          el("button", { class: "btn small", on: { click: () => showViewer(t) } }, [icon("text"), el("span", { text: "Open" })]),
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
      ]),
    );
    container.replaceChildren(
      ...(cards.length ? cards : [el("p", { class: "empty card", text: "No transcripts yet. Press Transcribe on a recording." })]),
    );
  }

  async function askToDelete(t) {
    const yes = await confirmDelete({
      title: "Delete this transcript?",
      what: t.title,
      details: factsOf(t).join(" · "),
      text: "It is removed from this page. The recording is not touched, and neither are the text files saved next to it.",
      confirm: "Delete transcript",
      keep: "Keep it",
    });
    if (!yes) return;
    await transcription.repository.remove(t.recordId);
    onChanged();
    await showList();
  }

  function showViewer(t) {
    shown += 1;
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
    container.replaceChildren(
      el("div", { class: "row spread" }, [
        el("div", { class: "title clip", text: t.title }),
        el("button", { class: "btn small", text: "Back", on: { click: () => void showList() } }),
      ]),
      el("div", { class: "row" }, [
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
        el("button", {
          class: "btn small",
          text: "Transcribe again",
          on: {
            click: () =>
              void findRecord(t.recordId).then((r) =>
                r ? startFor(r) : onError(new Error("That recording is no longer in your list.")),
              ),
          },
        }),
      ]),
      where,
      el("section", { class: "card transcript-text" }, body),
    );
  }

  /** Starts at once when nothing is missing. Otherwise asks first: for the language and the download, then for the folder. */
  async function startFor(record) {
    onClearError();
    try {
      if (!(await canUseGpu())) return showUnsupported();
      let spoken = await language.read();
      const model = modelForLanguage(spoken ?? undefined);
      if (!spoken || !(await isModelCached(model.repo, model.dtype).catch(() => false))) {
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
    onRunning();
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
    shown += 1;
    container.replaceChildren(
      el("section", { class: "card stack" }, [
        el("div", { class: "title clip", text: `Transcribe: ${record.title}` }),
        note,
        el("p", { class: "muted", text: `Language: ${languageName(spoken)}` }),
        el("p", { class: "faint", text: "Keep this tab open until it finishes. A long call can take a while." }),
        progress,
        status,
        el("div", { class: "row" }, [stopButton]),
        live,
      ]),
    );
    const controller = new AbortController();
    running = { controller };
    window.onbeforeunload = () => true;
    stopButton.addEventListener("click", () => {
      controller.abort();
      stopButton.disabled = true;
      setText(status, "Stopping after this part...");
    });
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
      onChanged();
      showViewer(t);
    } catch (e) {
      if (e?.code === "model-failed") showUnsupported({ failed: true });
      else if (e?.code !== "cancelled") onError(e);
      void showList();
    } finally {
      running = null;
      window.onbeforeunload = null;
      await transcription.engine.dispose().catch((e) => console.warn(messageOf(e)));
    }
  }

  return { showList, startFor, open: showViewer, isRunning: () => running !== null };
}
