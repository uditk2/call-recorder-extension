import { el } from "./dom.js";

/** The label on everything about transcripts while they are in beta. To end the beta, remove this file and what uses it. */
export const betaBadge = (attrs = {}) => el("span", { class: "beta", text: "Beta", attrs });

export const BETA_NOTE = "Transcripts are in beta and can contain mistakes. Check anything important against the recording.";
