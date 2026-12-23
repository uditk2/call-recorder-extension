import { cleanLanguages, pairOf } from "./language.js";

// The Whisper models. Nobody picks one: a computer whose graphics chip can run it gets the large one, every other computer gets the
// small one that runs on the processor. Sizes are the compressed files in the
// ONNX repositories on Hugging Face. How they compare is in docs/transcription-plan.md, "Accuracy, measured".
/**
 * @typedef {object} TranscriptionModel
 * @property {string} id
 * @property {string} repo Hugging Face repository that holds the ONNX files.
 * @property {string} label
 * @property {number} downloadMb Approximate size of the first download.
 * @property {"wasm" | "webgpu"} device Where it runs: the processor, or the graphics chip.
 * @property {string} dtype Which compressed version of the files is used.
 * @property {boolean} multilingual English-only models cannot write any other language.
 * @property {number} windowSec Longest stretch of speech sent in one go. Short
 *   stretches keep a sentence in the other language from being swallowed.
 * @property {[string, string]} [trainedOn] The two mixed languages it was trained on.
 * @property {false} [timestamps] False when it cannot give times inside a window. Then a window is one line.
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
    // 28 seconds is a little faster and scores the same, but it sometimes skips a few quiet seconds.
    windowSec: 15,
  },
  {
    id: "hinglish",
    repo: "onnx-community/Whisper-Hindi2Hinglish-Apex-ONNX",
    label: "Hindi and English mixed, needs a graphics chip",
    device: "webgpu",
    dtype: "q4f16",
    downloadMb: 601,
    multilingual: true,
    windowSec: 15,
    trainedOn: ["hi", "en"],
    // It was trained without them. Asked for times it repeats itself and writes stray "nan" and Cyrillic letters.
    timestamps: false,
  },
];

/** The model for a computer that cannot run the large one. */
export const DEFAULT_MODEL_ID = "base";

/**
 * The best model for these languages on this computer. One person's choice needs one model, so that is all they download.
 * @param {{ gpu: boolean; languages?: string[] }} options gpu: the browser can use the graphics chip, with the half precision numbers the
 *   large models need.
 */
export function bestModelId({ gpu, languages }) {
  if (!gpu) return DEFAULT_MODEL_ID;
  const pair = pairOf(cleanLanguages(languages));
  return TRANSCRIPTION_MODELS.find((x) => pair && isTrainedOn(x, pair.codes))?.id ?? "turbo";
}

/** @param {TranscriptionModel} model @param {string[]} codes */
export function isTrainedOn(model, codes) {
  return codes.length === 2 && codes.every((c) => model.trainedOn?.includes(c) ?? false);
}

/** @returns {TranscriptionModel} */
export function modelById(id) {
  const found = TRANSCRIPTION_MODELS.find((m) => m.id === id);
  if (!found) throw new Error(`Unknown transcription model: ${id}`);
  return found;
}
