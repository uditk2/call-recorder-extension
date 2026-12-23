// The first transcription engine: Whisper run through Transformers.js and ONNX Runtime Web, on this computer's graphics chip.
// Built as its own file (dist/transcribe/engine.js) and loaded only when someone presses Transcribe, because it is large.
import { env, pipeline } from "@huggingface/transformers";
import { AppError } from "../domain/errors.js";
import { modelById } from "../domain/transcription/models.js";
import { explainEngineError } from "./engineErrors.js";
import { MODEL_CACHE_NAME, isModelCached } from "./transformersCache.js";

/**
 * @param {{ wasmPaths: string, remoteHost: string }} options
 *   wasmPaths: folder, inside the extension, that holds the ONNX Runtime files. remoteHost: where models are downloaded from, once.
 * @returns {import("../domain/transcription/ports.js").TranscriptionEngine}
 */
export function createTransformersEngine({ wasmPaths, remoteHost }) {
  env.allowLocalModels = false;
  env.useBrowserCache = true;
  env.cacheKey = MODEL_CACHE_NAME;
  env.remoteHost = remoteHost;
  env.remotePathTemplate = "{model}/resolve/{revision}/";
  env.backends.onnx.wasm.wasmPaths = wasmPaths;
  // The few steps that do not run on the graphics chip get one thread. More need a cross-origin isolated page, and isolating the
  // extension's pages stops Chrome from starting tab capture (the recorder fails with "Error starting tab capture").
  env.backends.onnx.wasm.numThreads = 1;
  // ONNX Runtime cannot use the graphics chip from its worker. The page only waits for the chip, so it stays responsive without one.
  env.backends.onnx.wasm.proxy = false;

  let recognizer = null;
  let model = null;

  async function dispose() {
    const old = recognizer;
    recognizer = null;
    model = null;
    await old?.dispose?.();
  }

  return {
    async prepare(modelId, onProgress) {
      if (recognizer && model?.id === modelId) return;
      await dispose();
      const wanted = modelById(modelId);
      // Asks Chrome not to throw the model away when the disk is nearly full. A refusal is fine, it only means a second download.
      await navigator.storage?.persist?.().catch(() => false);
      const perFile = new Map();
      try {
        recognizer = await pipeline("automatic-speech-recognition", wanted.repo, {
          dtype: { encoder_model: wanted.dtype, decoder_model_merged: wanted.dtype },
          device: "webgpu",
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
      } catch (e) {
        throw explainEngineError(e, { downloaded: await isModelCached(wanted.repo, wanted.dtype).catch(() => false) });
      }
      model = wanted;
    },

    async transcribe(audio, { language }) {
      if (!recognizer || !model) throw new AppError("model-failed", "The model is not loaded.");
      const options = {
        task: "transcribe",
        language,
        return_timestamps: model.timestamps !== false,
        // A phrase may not repeat four words in a row for long: on a stretch it cannot make out, Whisper falls into "haan haan haan ..."
        // and keeps going for minutes.
        no_repeat_ngram_size: 4,
      };
      let result;
      try {
        result = await recognizer(audio.slice(), options);
      } catch (e) {
        // Transformers.js throws this when the model wrote nothing at all, on a stretch with noise but no words. That is an empty answer,
        // not a reason to lose the rest of the transcript.
        if (/token_ids must be a non-empty array/.test(e?.message ?? "")) return [];
        throw explainEngineError(e, { downloaded: true });
      }
      const chunks = result.chunks?.length ? result.chunks : [{ text: result.text, timestamp: [0, null] }];
      return chunks.map((c) => ({ start: c.timestamp?.[0] ?? 0, end: c.timestamp?.[1] ?? Number.NaN, text: c.text }));
    },

    dispose,
  };
}
