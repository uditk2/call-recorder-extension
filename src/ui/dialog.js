import { el } from "./dom.js";

let count = 0;

/**
 * A pop-up over the page.
 * @param {{ title: string; body: (Node | null)[]; actions: HTMLButtonElement[]; onClose?: () => void }} options onClose runs however it closes.
 * @returns {{ close: () => void }}
 */
export function openDialog({ title, body, actions, onClose = () => {} }) {
  const id = `dialog-title-${++count}`;
  const dialog = el("dialog", { class: "dialog", attrs: { "aria-labelledby": id } }, [
    el("h2", { class: "dialog-title", text: title, attrs: { id } }),
    ...body,
    el("div", { class: "row dialog-actions" }, actions),
  ]);
  // The Escape key closes a dialog by itself, so the clean-up hangs on the close event, which every way of closing ends in.
  dialog.addEventListener("close", () => {
    dialog.remove();
    onClose();
  });
  document.body.append(dialog);
  dialog.showModal();
  return { close: () => dialog.close() };
}

export function dialogButton(text, onClick, { primary = false } = {}) {
  return el("button", { class: primary ? "btn primary" : "btn", text, on: { click: onClick } });
}
