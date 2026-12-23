// The language of a person's calls. They pick one, once, and every part of every call is written with it. Nothing is detected: people
// switch language in the middle of a sentence, so a guess per stretch of audio is wrong for them.
//
// Hinglish is a language here, not a mix of two. Whisper is told one language and garbles or translates the other, but there is a Whisper
// model trained on Hinglish itself. Another mix can join the list when it has such a model. How this was measured is in
// docs/transcription-plan.md, "Two languages in one call, measured".

/**
 * @typedef {object} CallLanguage
 * @property {string} code
 * @property {string} name
 * @property {string} [modelId] The model for it, when it is not the general one.
 * @property {string} [whisperCode] What Whisper is told, when it is not the code itself.
 * @property {string} [tip] Shown under the picker when it is chosen.
 */

/** @type {CallLanguage[]} In alphabetical order. Languages the model writes poorly (Tamil, Kannada, Bengali ...) are left out. */
export const LANGUAGES = [
  { code: "ar", name: "Arabic" },
  { code: "zh", name: "Chinese" },
  { code: "nl", name: "Dutch" },
  { code: "en", name: "English" },
  { code: "fr", name: "French" },
  { code: "de", name: "German" },
  { code: "hi", name: "Hindi", tip: "Written in Hindi letters. If English is mixed in, choose Hinglish." },
  // Its model was trained on Hinglish written in English letters, with the language set to English.
  { code: "hinglish", name: "Hinglish", modelId: "hinglish", whisperCode: "en", tip: "Written in English letters." },
  { code: "id", name: "Indonesian" },
  { code: "it", name: "Italian" },
  { code: "ja", name: "Japanese" },
  { code: "ko", name: "Korean" },
  { code: "pt", name: "Portuguese" },
  { code: "ru", name: "Russian" },
  { code: "es", name: "Spanish" },
  { code: "tr", name: "Turkish" },
  { code: "vi", name: "Vietnamese" },
];

/** What the picker starts from. */
export const DEFAULT_LANGUAGE = "en";

const byCode = new Map(LANGUAGES.map((l) => [l.code, l]));

/** The language for a code, or the default. Stored choices go through this, so an old or broken one cannot stop a transcript. */
export function languageFor(code) {
  return byCode.get(code) ?? byCode.get(DEFAULT_LANGUAGE);
}

/** What the engine is told. @returns {{ language: string }} */
export function decodingFor(code) {
  const l = languageFor(code);
  return { language: l.whisperCode ?? l.code };
}
