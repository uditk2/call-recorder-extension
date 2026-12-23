import { el } from "./dom.js";

let count = 0;

/**
 * A pop-up over the page.
 * @param {{ title: string; badge?: Node; body: (Node | null)[]; actions: HTMLButtonElement[]; onClose?: () => void }} options onClose runs however it closes.
 * @returns {{ close: () => void }}
 */
export function openDialog({ title, badge, body, actions, onClose = () => {} }) {
  const id = `dialog-title-${++count}`;
  const dialog = el("dialog", { class: "dialog", attrs: { "aria-labelledby": id } }, [
    el("h2", { class: "dialog-title", attrs: { id } }, [el("span", { text: title }), badge ?? null]),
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

/** @param {{ kind?: "primary" | "delete" }} [options] */
export function dialogButton(text, onClick, { kind } = {}) {
  return el("button", { class: `btn ${kind ?? ""}`.trim(), text, on: { click: onClick } });
}

/**
 * Asks before something is lost. The keyboard starts on the safe answer, so a stray Return deletes nothing.
 * @param {{ title: string; what?: string; details?: string; text: string; confirm: string; keep: string }} options what, details: the thing itself.
 * @returns {Promise<boolean>}
 */
export function confirmDelete({ title, what, details, text, confirm, keep }) {
  return new Promise((resolve) => {
    let yes = false;
    const safe = dialogButton(keep, () => close());
    safe.autofocus = true;
    const { close } = openDialog({
      title,
      body: [
        what ? el("div", { class: "dialog-item" }, [el("div", { class: "title clip", text: what }), details ? el("div", { class: "muted", text: details }) : null]) : null,
        el("p", { text }),
      ],
      actions: [
        safe,
        dialogButton(confirm, () => {
          yes = true;
          close();
        }, { kind: "delete" }),
      ],
      onClose: () => resolve(yes),
    });
  });
}
