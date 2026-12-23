import { AppError, messageOf } from "../domain/errors.js";
import { cleanLanguages, decodingFor } from "../domain/transcription/language.js";
import { DEFAULT_MODEL_ID, isTrainedOn, modelById } from "../domain/transcription/models.js";
import { planWindows } from "../domain/transcription/speechPlanner.js";
import { placeSegments } from "../domain/transcription/transcript.js";

export const SAMPLE_RATE = 16_000;

/**
 * Makes a transcript of one recording: decode the audio, pick the stretches with speech, send them to the engine one window at a time,
 * and save the result. Knows nothing about Chrome or any particular engine; everything it uses is handed in.
 */
export class TranscriptionService {
  d;
  /** @param {{ decoder: import("../domain/transcription/ports.js").AudioDecoder, engine: import("../domain/transcription/ports.js").TranscriptionEngine, repository: import("../domain/transcription/ports.js").TranscriptRepository, clock: import("../domain/ports.js").Clock, files?: import("../domain/transcription/ports.js").TranscriptFiles }} deps */
  constructor(deps) {
    this.d = deps;
  }

  /**
   * @param {object} job
   * @param {{ id: string; title: string }} job.record The recording, with whatever the file store needs to find its folder.
   * @param {Blob} job.file The recording's audio or video file.
   * @param {string} [job.modelId] Defaults to the one model every transcript uses.
   * @param {string[]} [job.languages] The one or two languages spoken, as codes. English when left out.
   * @param {(p: import("../domain/transcription/ports.js").TranscriptionProgress) => void} [job.onProgress]
   * @param {AbortSignal} [job.signal] Aborting stops after the window that is running.
   * @returns {Promise<import("../domain/transcription/transcript.js").Transcript>}
   */
  async run({ record, file, modelId = DEFAULT_MODEL_ID, languages, onProgress = () => {}, signal }) {
    const stopIfAborted = () => {
      if (signal?.aborted) throw new AppError("cancelled", "Transcription stopped.");
    };
    onProgress({ phase: "decoding" });
    const pcm = await this.d.decoder.decode(file);
    stopIfAborted();

    await this.d.engine.prepare(modelId, (p) => onProgress({ phase: "model", ...p }));
    stopIfAborted();

    const plan = planWindows(pcm, SAMPLE_RATE, { maxWindowSec: modelById(modelId).windowSec });
    const segments = [];
    const started = this.d.clock.now();
    const chosen = cleanLanguages(languages);
    const decoding = decodingFor(chosen, isTrainedOn(modelById(modelId), chosen));
    const total = plan.windows.length;
    for (const [i, w] of plan.windows.entries()) {
      // Checked before each window, so a stop that arrives while a window is running takes effect as soon as that window ends.
      stopIfAborted();
      const audio = pcm.subarray(Math.floor(w.start * SAMPLE_RATE), Math.ceil(w.end * SAMPLE_RATE));
      segments.push(...placeSegments(await this.d.engine.transcribe(audio, decoding), w.start, w.end));
      const done = i + 1;
      // The estimate counts windows, because a window of speech takes about as long however short it is.
      const elapsed = this.d.clock.now() - started;
      onProgress({
        phase: "transcribing",
        done,
        total,
        etaMs: done < total ? Math.round((elapsed / done) * (total - done)) : 0,
        segments: [...segments],
      });
    }

    stopIfAborted();
    const transcript = {
      recordId: record.id,
      title: record.title,
      createdAt: this.d.clock.now(),
      model: modelId,
      languages: chosen,
      durationSec: plan.totalSec,
      segments,
    };
    // The text files are for the person to find. If they cannot be written the transcript is still kept and shown.
    if (this.d.files) {
      try {
        transcript.files = await this.d.files.save(record, transcript);
      } catch (e) {
        transcript.filesError = messageOf(e);
      }
    }
    await this.d.repository.save(transcript);
    return transcript;
  }
}
