// "What language are your meetings in?" Used in the library, and in the question asked before the first transcript.
import { DEFAULT_LANGUAGE, LANGUAGES, languageFor } from "../domain/transcription/language.js";
import { el, setText, show } from "./dom.js";

/**
 * @param {string | null} chosen The saved choice, or null when the person has not chosen yet.
 * @param {(code: string) => void} [onChange]
 */
export function createLanguagePicker(chosen, onChange = () => {}) {
  const select = el(
    "select",
    { attrs: { "aria-label": "Meeting language" } },
    LANGUAGES.map((l) => el("option", { text: l.name, attrs: { value: l.code } })),
  );
  const tip = el("span", { class: "faint" });
  select.value = languageFor(chosen ?? DEFAULT_LANGUAGE).code;
  const refresh = () => {
    const text = languageFor(select.value).tip;
    setText(tip, text ?? "");
    show(tip, Boolean(text));
  };
  refresh();
  select.addEventListener("change", () => {
    refresh();
    onChange(select.value);
  });
  return { node: el("div", { class: "row languages" }, [select, tip]), value: () => select.value };
}
