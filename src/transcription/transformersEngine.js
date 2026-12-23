// The first transcription engine: Whisper run through Transformers.js and ONNX Runtime Web, in the page, on this computer.
// Built as its own file (dist/transcribe/engine.js) and loaded only when someone presses Transcribe, because it is large.
import { env, pipeline } from "@huggingface/transformers";
import { modelById } from "../domain/transcription/models.js";
import { MODEL_CACHE_NAME } from "./transformersCache.js";

/**
 * @param {{ wasmPaths: string, remoteHost: string, threads: number }} options
 *   wasmPaths: folder, inside the extension, that holds the ONNX Runtime files. remoteHost: where models are downloaded from, once.
 * @returns {import("../domain/transcription/ports.js").TranscriptionEngine}
 */
export function createTransformersEngine({ wasmPaths, remoteHost, threads }) {
  env.allowLocalModels = false;
  env.useBrowserCache = true;
  env.cacheKey = MODEL_CACHE_NAME;
  env.remoteHost = remoteHost;
  env.remotePathTemplate = "{model}/resolve/{revision}/";
  env.backends.onnx.wasm.wasmPaths = wasmPaths;
  env.backends.onnx.wasm.numThreads = threads;

  let recognizer = null;
  let loadedId = null;

  async function dispose() {
    await recognizer?.dispose?.();
    recognizer = null;
    loadedId = null;
  }

  return {
    async prepare(modelId, onProgress) {
      if (recognizer && loadedId === modelId) return;
      await dispose();
      const model = modelById(modelId);
      // Asks Chrome not to throw the model away when the disk is nearly full. A refusal is fine, it only means a second download.
      await navigator.storage?.persist?.().catch(() => false);
      // On the processor the model gets a worker of its own, so the page stays responsive (the Stop button, the progress bar) while it
      // works. On the graphics chip the page only waits, and ONNX Runtime cannot use the chip from that worker.
      env.backends.onnx.wasm.proxy = model.device === "wasm";
      const perFile = new Map();
      recognizer = await pipeline("automatic-speech-recognition", model.repo, {
        dtype: { encoder_model: model.dtype, decoder_model_merged: model.dtype },
        device: model.device,
        progress_callback: (p) => {
          if (p.status !== "progress" || !p.file) return;
          perFile.set(p.file, { loaded: p.loaded, total: p.total });
          let loadedBytes = 0;
          let totalBytes = 0;
          for (const f of perFile.values()) {
            loadedBytes += f.loaded;
            totalBytes += f.total;
          }
          onProgress({ loadedBytes, totalBytes });
        },
      });
      loadedId = modelId;
    },

    async transcribe(audio, { language, hint } = {}) {
      if (!recognizer || !loadedId) throw new Error("The model is not loaded.");
      // A phrase may not repeat four words in a row for long: on a stretch it cannot make out, Whisper falls into "haan haan haan ..." and
      // keeps going for minutes.
      let shown = "";
      const options = { return_timestamps: modelById(loadedId).timestamps !== false, no_repeat_ngram_size: 4 };
      // English-only models refuse a language or task.
      if (modelById(loadedId).multilingual) {
        options.task = "transcribe";
        if (language) options.language = language;
        // A hint is text Whisper is told came just before this audio, so it copies the spelling and style. Whisper reads it before its
        // usual start tokens, which Transformers.js does not add by itself, so the start of the sequence is built here.
        if (hint) {
          const config = recognizer.model.generation_config;
          const prompt = recognizer.tokenizer.encode(` ${hint}`, { add_special_tokens: false });
          shown = recognizer.tokenizer.decode(prompt).trim();
          options.decoder_input_ids = [
            config.prev_sot_token_id,
            ...prompt,
            config.decoder_start_token_id,
            config.lang_to_id[`<|${language ?? "en"}|>`],
            config.task_to_id.transcribe,
          ];
          delete options.language;
          delete options.task;
        }
      }
      let result;
      try {
        result = await recognizer(audio.slice(), options);
      } catch (e) {
        // Transformers.js throws this when the model wrote nothing at all, on a stretch with noise but no words. That is an empty answer,
        // not a reason to lose the rest of the transcript.
        if (/token_ids must be a non-empty array/.test(e?.message ?? "")) return [];
        throw e;
      }
      const chunks = result.chunks?.length ? result.chunks : [{ text: result.text, timestamp: [0, null] }];
      const lines = chunks.map((c) => ({ start: c.timestamp?.[0] ?? 0, end: c.timestamp?.[1] ?? Number.NaN, text: c.text }));
      // Transformers.js hands the hint back at the start of the first line, so it is cut off again.
      if (shown && lines[0]?.text.trim().startsWith(shown)) lines[0].text = lines[0].text.trim().slice(shown.length);
      return lines;
    },

    dispose,
  };
}
