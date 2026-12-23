// Line icons, drawn here so nothing is fetched. They take the colour of the text around them.
const PATHS = {
  download: ["M12 4v11", "m7 11 5 5 5-5", "M5 20h14"],
  shield: ["M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3Z", "m9 12 2 2 4-4.500"],
  folder: ["M3.500 7a2 2 0 0 1 2-2h4l2 2.500h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7Z"],
  trash: ["M4.500 7h15", "M9.500 7V4.500h5V7", "m6.500 7 .8 12.500h9.400L17.500 7", "M10.200 11v5", "M13.800 11v5"],
  audio: ["M5 10v4", "M9 7v10", "M13 4v16", "M17 8v8", "M21 11v2"],
  share: ["M12 15V4", "m8 7.500 4-4 4 4", "M6 12v7h12v-7"],
  text: ["M5 6h14", "M5 11h14", "M5 16h9"],
};
const NS = "http://www.w3.org/2000/svg";

export function icon(name) {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  for (const d of PATHS[name]) {
    const p = document.createElementNS(NS, "path");
    p.setAttribute("d", d);
    svg.append(p);
  }
  return svg;
}
