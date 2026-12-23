// The Whisper models. Nobody picks one: a computer whose graphics chip can run it gets the large one, every other computer gets the
// small one that runs on the processor. Hindi goes to a model trained on Hindi-English speech. Sizes are the compressed files in the
// ONNX repositories on Hugging Face. How they compare is in docs/transcription-plan.md, "Accuracy, measured".
/**
 * @typedef {object} TranscriptionModel
 * @property {string} id
 * @property {string} repo Hugging Face repository that holds the ONNX files.
 * @property {string} label
 * @property {number} downloadMb Approximate size of the first download.
 * @property {"wasm" | "webgpu"} device Where it runs: the processor, or the graphics chip.
 * @property {string} dtype Which compressed version of the files is used.
 * @property {boolean} multilingual English-only models cannot detect or switch language.
 * @property {number} windowSec Longest stretch of speech sent in one go. A model that switches language is given short stretches,
 *   because a window is written in one language and a long one can swallow a sentence in the other.
 * @property {string} [hindiModelId] The model that writes the windows this one hears as Hindi. Downloaded only if a call has any.
 * @property {string} [decodeLanguage] The language the model is always told, whatever is spoken.
 */

/** @type {TranscriptionModel[]} */
export const TRANSCRIPTION_MODELS = [
  {
    id: "tiny.en",
    repo: "onnx-community/whisper-tiny.en",
    label: "Fast, English only",
    device: "wasm",
    dtype: "q8",
    downloadMb: 41,
    multilingual: false,
    windowSec: 28,
  },
  {
    id: "base",
    repo: "onnx-community/whisper-base",
    label: "Balanced, many languages",
    device: "wasm",
    dtype: "q8",
    downloadMb: 77,
    multilingual: true,
    windowSec: 10,
  },
  {
    id: "small",
    repo: "onnx-community/whisper-small",
    label: "Better, many languages",
    device: "wasm",
    dtype: "q8",
    downloadMb: 249,
    multilingual: true,
    windowSec: 10,
  },
  {
    id: "turbo",
    repo: "onnx-community/whisper-large-v3-turbo",
    label: "Most accurate, needs a graphics chip",
    device: "webgpu",
    dtype: "q4f16",
    downloadMb: 564,
    multilingual: true,
    // 28 seconds is a little faster and scores the same, but it sometimes skips a few quiet seconds and hides a change of language.
    windowSec: 15,
    hindiModelId: "hinglish",
  },
  {
    id: "hinglish",
    repo: "onnx-community/Whisper-Hindi2Hinglish-Apex-ONNX",
    label: "Hindi and English mixed, written in English letters",
    device: "webgpu",
    dtype: "q4f16",
    downloadMb: 601,
    multilingual: true,
    windowSec: 15,
    decodeLanguage: "en",
  },
];

/** The model for a computer that cannot run the large one. */
export const DEFAULT_MODEL_ID = "base";

/**
 * The best model this computer can run.
 * @param {{ gpu: boolean }} computer gpu: the browser can use the graphics chip, with the half precision numbers the large model needs.
 */
export function bestModelId({ gpu }) {
  return gpu ? "turbo" : DEFAULT_MODEL_ID;
}

/** @returns {TranscriptionModel} */
export function modelById(id) {
  const found = TRANSCRIPTION_MODELS.find((m) => m.id === id);
  if (!found) throw new Error(`Unknown transcription model: ${id}`);
  return found;
}
