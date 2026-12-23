// Transformers.js keeps downloaded models in the browser's Cache Storage, under this name. A model is "ready" once both its files are there.
// Kept apart from the engine so the page can ask "is it downloaded?" without loading the engine, which is large.
export const MODEL_CACHE_NAME = "transformers-cache";
/** How Transformers.js names the files of each compressed version. */
const FILE_SUFFIX = { q8: "quantized", q4f16: "q4f16" };

/**
 * @param {string} repo Hugging Face repository, for example "onnx-community/whisper-base".
 * @param {string} dtype The compressed version, for example "q8".
 * @param {CacheStorage} [cacheStorage]
 */
export async function isModelCached(repo, dtype, cacheStorage = globalThis.caches) {
  if (!cacheStorage) return false;
  const cache = await cacheStorage.open(MODEL_CACHE_NAME);
  const keys = (await cache.keys()).map((r) => r.url);
  const files = ["encoder_model", "decoder_model_merged"].map((name) => `onnx/${name}_${FILE_SUFFIX[dtype]}.onnx`);
  return files.every((file) => keys.some((url) => url.includes(`/${repo}/`) && url.endsWith(file)));
}
