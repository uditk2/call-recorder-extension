// The languages people speak in their calls. The person picks one, or two that they mix, and every part of every call is written with
// that choice. Nothing is detected: people switch language in the middle of a sentence, so one guess per stretch of audio is wrong.
//
// Only what was measured to work is offered. Whisper is told one language per stretch, and on mixed speech it translates or garbles the
// other one, so a pair needs a model trained on that mix. See docs/transcription-plan.md, "Two languages in one call, measured".

/** @type {{ code: string; name: string }[]} Whisper's codes. Languages the model writes poorly (Tamil, Kannada, Bengali ...) are left out. */
export const LANGUAGES = [
  { code: "en", name: "English" },
  { code: "hi", name: "Hindi" },
  { code: "ar", name: "Arabic" },
  { code: "zh", name: "Chinese" },
  { code: "nl", name: "Dutch" },
  { code: "fr", name: "French" },
  { code: "de", name: "German" },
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

/**
 * @typedef {object} LanguagePair Two languages mixed in one call.
 * @property {[string, string]} codes
 * @property {{ language: string; hint?: string }} trained How to ask a model trained on this mix.
 * @property {{ language: string; hint?: string }} general How to ask an ordinary model, on a computer that cannot run the trained one. The
 *   hint is a sentence in the style wanted, which the model copies. Short: a long one gets copied into the transcript.
 */

/** @type {LanguagePair[]} */
export const PAIRS = [
  {
    codes: ["hi", "en"],
    trained: { language: "en" },
    // In English letters on purpose. With Hindi letters here, a stretch of plain English comes out as gibberish.
    general: { language: "hi", hint: "Namaste, kaise ho? Haan, theek hai. Main kal bhej deta hoon." },
  },
];

const byCode = new Map(LANGUAGES.map((l) => [l.code, l]));

/** What a new user starts from in the pickers. */
export const DEFAULT_LANGUAGES = ["en"];

/** The pair two codes make, in either order. */
export function pairOf(codes) {
  return codes.length === 2 ? PAIRS.find((p) => p.codes.every((c) => codes.includes(c))) : undefined;
}

/** The languages that can be picked next to this one. */
export function partnersOf(code) {
  return PAIRS.filter((p) => p.codes.includes(code)).map((p) => byCode.get(p.codes.find((c) => c !== code)));
}

/**
 * One known language, or a pair we support, or the default. Stored choices go through this, so an old or broken one cannot stop a transcript.
 * @param {unknown} codes
 * @returns {string[]}
 */
export function cleanLanguages(codes) {
  const known = Array.isArray(codes) ? [...new Set(codes)].filter((c) => byCode.has(c)).slice(0, 2) : [];
  if (pairOf(known)) return known;
  return known.length ? [known[0]] : [...DEFAULT_LANGUAGES];
}

/** "Hindi + English" */
export function languagesLabel(codes) {
  return cleanLanguages(codes)
    .map((c) => byCode.get(c).name)
    .join(" + ");
}

/**
 * How to ask a model to write a call in the chosen languages.
 * @param {string[]} codes
 * @param {boolean} [trained] The model was trained on this pair.
 * @returns {{ language: string; hint?: string }}
 */
export function decodingFor(codes, trained = false) {
  const chosen = cleanLanguages(codes);
  const pair = pairOf(chosen);
  if (!pair) return { language: chosen[0] };
  return trained ? pair.trained : pair.general;
}
