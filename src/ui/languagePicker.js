// "Meeting language". Used in the library, and in the question asked before the first transcript.
// A real <select>, so the keyboard and screen readers work. Chrome 135 and later draw it in our own style (see "language picker" in
// styles.css). Older versions show the system's list, with the same names.
import { DEFAULT_LANGUAGE, LANGUAGES, languageFor } from "../domain/transcription/language.js";
import { el } from "./dom.js";

/**
 * @param {string | null} chosen The saved choice, or null when the person has not chosen yet.
 * @param {(code: string) => void} [onChange]
 */
export function createLanguagePicker(chosen, onChange = () => {}) {
  const styled = globalThis.CSS?.supports("appearance", "base-select");
  const option = (l) =>
    el("option", { attrs: { value: l.code } }, [
      el("span", { class: "lang-name", text: l.name }),
      styled ? el("span", { class: "lang-note", text: l.note }) : null,
    ]);
  const select = el("select", { class: "lang-select", attrs: { "aria-label": "Meeting language" } }, [
    styled ? el("button", {}, [el("selectedcontent")]) : null,
    ...LANGUAGES.map(option),
  ]);
  select.value = languageFor(chosen ?? DEFAULT_LANGUAGE).code;
  select.addEventListener("change", () => onChange(select.value));
  return { node: select, value: () => select.value };
}
