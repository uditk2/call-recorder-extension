// The whole way from Transcribe to a finished transcript, with a stand-in for the speech model, so it runs on a computer without a graphics chip.
// What it checks is the page: starting, leaving, coming back, finishing in the background and stopping. Run `npm run build:dev` first.
import { execFileSync, execSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let playwright;
try { playwright = require("playwright"); }
catch { playwright = require(path.join(execSync("npm root -g").toString().trim(), "playwright")); }
const { chromium } = playwright;

const results = [];
const check = (name, ok, detail = "") => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  ${detail}` : ""}`); };
const work = mkdtempSync(path.join(tmpdir(), "transcript-flow-"));
const ext = path.join(work, "ext");
cpSync("dist-dev", ext, { recursive: true });
writeFileSync(path.join(ext, "transcribe/engine.js"), `export const createTransformersEngine = () => ({
  async prepare() {}, async dispose() {},
  async transcribe() { await new Promise((r) => setTimeout(r, 2500)); return [{ start: 0, end: 2, text: "Made by the stand-in" }]; },
});`);
const video = path.join(work, "call.webm");
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", "tests/fixtures/voice.wav", "-c:a", "libopus", video]);
const bytes = readFileSync(video).toString("base64");

const context = await chromium.launchPersistentContext(path.join(work, "profile"), { channel: "chromium", headless: true, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`] });
await context.addInitScript(() => {
  const adapter = { features: new Set(["shader-f16"]), info: { isFallbackAdapter: false } };
  Object.defineProperty(navigator, "gpu", { value: { requestAdapter: async () => adapter } });
});
const problems = [];
let page;
try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
  await worker.evaluate(() => chrome.storage.local.set({
    recordings: ["one", "two"].map((id, i) => ({
      id, status: "saved", startedAt: Date.now() - i * 1000, durationMs: 16_000, sizeBytes: 1e6, siteId: "google-meet", siteName: "Google Meet", host: "m", tabTitle: `Call ${id}`, tabId: 1,
      stagingName: "x", folder: id, fileName: "call.webm", mimeType: "video/webm", location: { kind: "downloads", downloadId: 1, path: `/x/Call Recordings/${id}/call.webm`, relativePath: [id, "call.webm"] },
    })),
  }));
  page = await context.newPage();
  page.on("pageerror", (e) => problems.push(e.message));
  await page.goto(`chrome-extension://${new URL(worker.url()).host}/library.html`);
  await page.evaluate(async (b64) => {
    const data = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const root = await (await navigator.storage.getDirectory()).getDirectoryHandle("Call Recordings", { create: true });
    for (const id of ["one", "two"]) {
      const out = await (await (await root.getDirectoryHandle(id, { create: true })).getFileHandle("call.webm", { create: true })).createWritable();
      await out.write(data);
      await out.close();
    }
    const db = await new Promise((yes, no) => { const q = indexedDB.open("call-recorder", 1); q.onupgradeneeded = () => q.result.createObjectStore("handles"); q.onsuccess = () => yes(q.result); q.onerror = () => no(q.error); });
    await new Promise((yes) => { const t = db.transaction("handles", "readwrite"); t.objectStore("handles").put(root, "recordings-root"); t.oncomplete = yes; });
    db.close();
  }, bytes);
  const card = (name) => page.locator("#list article", { hasText: name });
  const press = (name, button) => card(name).getByRole("button", { name: button }).click();
  const start = () => page.locator("dialog").getByRole("button", { name: /transcribe$/i }).click();
  const back = () => page.getByRole("link", { name: "All recordings" }).click();
  const text = page.getByText("Made by the stand-in").first();

  await press("Call one", /^Transcribe$/);
  check("the pop-up says transcripts are in beta", /Transcribe on this computer\s*Beta/.test(await page.locator("dialog").innerText()));
  await start();
  await page.locator("progress").waitFor();
  check("transcribing shows on the recording's own page", await page.getByRole("heading", { name: "Call one", level: 1 }).isVisible());
  await page.getByRole("button", { name: "Copy text" }).waitFor({ timeout: 60_000 });
  check("and ends in the transcript", await text.isVisible());
  await back();
  check("the card then opens it", (await card("Call one").getByRole("button", { name: "Open transcript" }).count()) === 1);

  await press("Call two", /^Transcribe$/);
  await start();
  await page.locator("progress").waitFor();
  await back();
  await card("Call two").getByRole("button", { name: /See progress/ }).waitFor();
  check("leaving keeps it going, and the card says so", (await card("Call two").getByRole("button", { name: "Delete recording" }).count()) === 0);
  await press("Call two", /See progress/);
  check("the card leads back to the progress", await page.locator("progress").isVisible());
  await back();
  await press("Call one", "Open transcript");
  await page.getByRole("button", { name: "Transcribe again" }).click();
  await page.getByText("Another recording is being transcribed").waitFor();
  check("a second one is refused while the first is running", (await page.locator("dialog").count()) === 0);
  await page.waitForFunction(async () => (await chrome.storage.local.get("transcripts")).transcripts.length === 2, null, { timeout: 60_000 });
  await page.waitForTimeout(500);
  check("finishing in the background does not cover what is being read", await page.getByRole("heading", { name: "Call one", level: 1 }).isVisible());
  await back();
  await card("Call two").getByRole("button", { name: "Open transcript" }).waitFor();
  check("and the list has it", true);

  await press("Call two", "Open transcript");
  await page.getByRole("button", { name: "Transcribe again" }).click();
  await page.locator("dialog select").selectOption("hinglish");
  await start();
  await page.getByText("Language: Hinglish").waitFor();
  await page.getByRole("button", { name: "Stop" }).click();
  await card("Call two").getByRole("button", { name: "Open transcript" }).waitFor({ timeout: 30_000 });
  check("Transcribe again asks for the language, and stopping keeps the old transcript", (await page.evaluate(async () => (await chrome.storage.local.get("transcripts")).transcripts.find((t) => t.recordId === "two").language)) === "en");
  check("no error is left on the page", !(await page.locator("#error").isVisible()), await page.locator("#error").innerText());
  check("no errors in the page", problems.length === 0, problems.join(" | "));
} catch (e) {
  check("the test ran to the end", false, String(e).slice(0, 500));
  if (page) console.log(await page.locator("body").innerText().catch(() => "?"));
} finally {
  await context.close();
}
const failed = results.filter((ok) => !ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
