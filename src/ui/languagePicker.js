// The two pickers for "what do you speak in meetings". Used in the library, and in the question asked before the first transcript.
import { DEFAULT_LANGUAGES, LANGUAGES, cleanLanguages, partnersOf } from "../domain/transcription/language.js";
import { el, show } from "./dom.js";

/**
 * @param {string[] | null} chosen The saved choice, or null when the person has not chosen yet.
 * @param {(codes: string[]) => void} [onChange]
 */
export function createLanguagePicker(chosen, onChange = () => {}) {
  const [first, second] = chosen ? cleanLanguages(chosen) : DEFAULT_LANGUAGES;
  const option = (l) => el("option", { text: l.name, attrs: { value: l.code } });
  const main = el("select", { attrs: { "aria-label": "Main language" } }, LANGUAGES.map(option));
  const other = el("select", { attrs: { "aria-label": "Second language" } });
  const extra = el("div", { class: "row" }, [el("span", { class: "muted", text: "and" }), other]);
  main.value = first;
  // Only the languages that work next to the first one are offered. With none, there is no second picker.
  const refresh = (wanted) => {
    const partners = partnersOf(main.value);
    other.replaceChildren(el("option", { text: "No second language", attrs: { value: "" } }), ...partners.map(option));
    other.value = partners.some((l) => l.code === wanted) ? wanted : "";
    show(extra, partners.length > 0);
  };
  refresh(second);
  const value = () => cleanLanguages([main.value, other.value]);
  main.addEventListener("change", () => {
    refresh("");
    onChange(value());
  });
  other.addEventListener("change", () => onChange(value()));
  return { node: el("div", { class: "row languages" }, [main, extra]), value };
}
