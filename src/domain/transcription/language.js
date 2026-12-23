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
 * @property {string} note Shown next to the name: the language's own name for itself, or what sets it apart.
 * @property {string} [modelId] The model for it, when it is not the general one.
 * @property {string} [whisperCode] What Whisper is told, when it is not the code itself.
 * @property {string} [tip] Shown under the picker when it is chosen.
 */

/** @type {CallLanguage[]} In alphabetical order. Languages the model writes poorly (Tamil, Kannada, Bengali ...) are left out. */
export const LANGUAGES = [
  { code: "ar", name: "Arabic", note: "العربية" },
  { code: "zh", name: "Chinese", note: "中文" },
  { code: "nl", name: "Dutch", note: "Nederlands" },
  { code: "en", name: "English", note: "" },
  { code: "fr", name: "French", note: "Français" },
  { code: "de", name: "German", note: "Deutsch" },
  { code: "hi", name: "Hindi", note: "हिन्दी", tip: "Written in Hindi letters. If English is mixed in, choose Hinglish." },
  // Its model was trained on Hinglish written in English letters, with the language set to English.
  { code: "hinglish", name: "Hinglish", note: "in English letters", modelId: "hinglish", whisperCode: "en" },
  { code: "id", name: "Indonesian", note: "Bahasa Indonesia" },
  { code: "it", name: "Italian", note: "Italiano" },
  { code: "ja", name: "Japanese", note: "日本語" },
  { code: "ko", name: "Korean", note: "한국어" },
  { code: "pt", name: "Portuguese", note: "Português" },
  { code: "ru", name: "Russian", note: "Русский" },
  { code: "es", name: "Spanish", note: "Español" },
  { code: "tr", name: "Turkish", note: "Türkçe" },
  { code: "vi", name: "Vietnamese", note: "Tiếng Việt" },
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
