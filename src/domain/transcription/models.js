import { languageFor } from "./language.js";

// The Whisper models. Nobody picks one: the language decides. Both need a graphics chip. A model small enough for the processor gets about
// one word in four wrong, which is worse than no transcript, so other computers are told instead. Sizes are the compressed files in the
// ONNX repositories on Hugging Face. How they compare is in docs/transcription-plan.md, "Accuracy, measured".
/**
 * @typedef {object} TranscriptionModel
 * @property {string} id
 * @property {string} repo Hugging Face repository that holds the ONNX files.
 * @property {string} dtype Which compressed version of the files is used.
 * @property {number} downloadMb Approximate size of the first download.
 * @property {number} windowSec Longest stretch of speech sent in one go.
 * @property {false} [timestamps] False when it cannot give times inside a window. Then a window is one line.
 */

/** @type {TranscriptionModel[]} */
export const TRANSCRIPTION_MODELS = [
  {
    id: "turbo",
    repo: "onnx-community/whisper-large-v3-turbo",
    dtype: "q4f16",
    downloadMb: 564,
    // 28 seconds is a little faster and scores the same, but it sometimes skips a few quiet seconds.
    windowSec: 15,
  },
  {
    id: "hinglish",
    repo: "onnx-community/Whisper-Hindi2Hinglish-Apex-ONNX",
    dtype: "q4f16",
    downloadMb: 601,
    windowSec: 15,
    // It was trained without them. Asked for times it repeats itself and writes stray "nan" and Cyrillic letters.
    timestamps: false,
  },
];

export const DEFAULT_MODEL_ID = "turbo";

/** @returns {TranscriptionModel} */
export function modelById(id) {
  const found = TRANSCRIPTION_MODELS.find((m) => m.id === id);
  if (!found) throw new Error(`Unknown transcription model: ${id}`);
  return found;
}

/** The one model a language needs, so one is all a person downloads. @param {string} [code] */
export function modelForLanguage(code) {
  return modelById(languageFor(code).modelId ?? DEFAULT_MODEL_ID);
}
