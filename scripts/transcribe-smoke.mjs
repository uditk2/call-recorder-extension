// Runs the library's Transcribe, Save audio and Share in a real Chromium with the extension loaded.
// On a computer with a usable graphics chip the transcript is really made. Without one, the message that says so is checked instead.
// Models come from a local server; missing files are fetched once into tests/.models (about 560 MB, only when there is a graphics chip).
// The recordings folder is a folder in the browser's private file system, because a test cannot click a folder picker.
// Run `npm run build:dev` first. Needs ffmpeg.
import { execFileSync, execSync } from "node:child_process";
import { cpSync, createReadStream, existsSync, mkdirSync, mkdtempSync, statSync, writeFileSync } from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require("playwright"); }
catch { playwright = require(path.join(execSync("npm root -g").toString().trim(), "playwright")); }
const { chromium } = playwright;

const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  ${detail}` : ""}`); };

const REPO = "onnx-community/whisper-large-v3-turbo";
const FILES = ["config.json", "generation_config.json", "preprocessor_config.json", "tokenizer.json", "tokenizer_config.json", "onnx/encoder_model_q4f16.onnx", "onnx/decoder_model_merged_q4f16.onnx"];
const modelsDir = path.resolve("tests/.models");

// ---- two recordings like the recorder makes them: MP4 with AAC, and WebM with Opus ----
const work = mkdtempSync(path.join(tmpdir(), "library-smoke-"));
const ff = (...args) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args]);
const picture = ["-f", "lavfi", "-i", "testsrc=size=320x180:rate=5"];
const RECORDINGS = {
  "call-a": { file: "call-a.mp4", title: "MP4 call", codec: "aac", audio: "call-a-audio.m4a" },
  "call-b": { file: "call-b.webm", title: "WebM call", codec: "opus", audio: "call-b-audio.webm" },
};
const video = { "call-a": ["libx264", "-pix_fmt", "yuv420p", "-movflags", "frag_keyframe+empty_moov"], "call-b": ["libvpx-vp9", "-deadline", "realtime"] };
for (const [id, r] of Object.entries(RECORDINGS)) {
  ff(...picture, "-i", "tests/fixtures/voice.wav", "-shortest", "-c:v", ...video[id], "-c:a", r.codec === "aac" ? "aac" : "libopus", path.join(work, r.file));
}
const probe = (file) => JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_name,codec_type:format=duration", "-of", "json", file]).toString());

let modelRequests = 0;
const server = http.createServer((req, res) => {
  res.setHeader("access-control-allow-origin", "*");
  const pathname = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const file = pathname.startsWith("/rec/") ? path.join(work, path.basename(pathname)) : path.join(modelsDir, pathname);
  if (!pathname.startsWith("/rec/")) modelRequests++;
  if (!existsSync(file)) { res.statusCode = 404; res.end(); return; }
  res.setHeader("content-length", statSync(file).size);
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(8792, r));

const ext = mkdtempSync(path.join(tmpdir(), "call-recorder-ext-"));
cpSync("dist-dev", ext, { recursive: true });
let page;
const problems = [];
const context = await chromium.launchPersistentContext(mkdtempSync(path.join(tmpdir(), "call-recorder-profile-")), {
  channel: "chromium", headless: true, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
});
const card = (title) => page.locator("#list article", { hasText: title });
const press = (title, name) => card(title).getByRole("button", { name, exact: true }).click();
const dialog = () => page.locator("dialog[open]");
/** A file in the test's recordings folder, copied out so ffprobe can read it. */
async function readBack(folder, name) {
  const bytes = await page.evaluate(async ([f, n]) => {
    const dir = await (await (await navigator.storage.getDirectory()).getDirectoryHandle("Call Recordings")).getDirectoryHandle(f);
    return Array.from(new Uint8Array(await (await (await dir.getFileHandle(n)).getFile()).arrayBuffer()));
  }, [folder, name]);
  const out = path.join(work, `out-${name}`);
  writeFileSync(out, Buffer.from(bytes));
  return out;
}

try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker", { timeout: 15_000 }));
  const id = new URL(worker.url()).host;
  await worker.evaluate((list) => chrome.storage.local.set({
    recordings: Object.entries(list).map(([folder, r], i) => ({
      id: folder, status: "saved", startedAt: Date.now() - i * 1000, durationMs: 16_000, sizeBytes: 1_000_000, siteId: "google-meet", siteName: "Google Meet",
      host: "meet.google.com", tabTitle: r.title, tabId: 1, stagingName: "x", folder, fileName: r.file, mimeType: "video/mp4",
      location: { kind: "downloads", downloadId: 1, path: `/home/me/Downloads/Call Recordings/${folder}/${r.file}`, relativePath: [folder, r.file] },
    })),
  }), RECORDINGS);

  page = await context.newPage();
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
  await page.goto(`chrome-extension://${id}/library.html`);
  await page.evaluate(() => localStorage.setItem("transcriptionHost", "http://localhost:8792/"));
  await page.reload();
  await card("MP4 call").waitFor();
  const gpu = await page.evaluate(async () => {
    const a = await navigator.gpu?.requestAdapter();
    return Boolean(a && !a.info?.isFallbackAdapter && a.features.has("shader-f16"));
  });
  console.log(`      graphics chip: ${gpu ? "yes" : "no"}`);
  for (const name of ["Transcribe", "Save audio", "Share"]) check(`a saved recording has a ${name} button`, (await card("MP4 call").getByRole("button", { name, exact: true }).count()) === 1);
  check("the language row is hidden until a choice is made", !(await page.locator("#language").isVisible()));

  // ---- the folder is asked for once, by whichever button comes first ----
  await press("MP4 call", "Save audio");
  await page.getByRole("button", { name: "Allow access" }).waitFor({ timeout: 15_000 });
  check("the folder request names the folder", /Downloads\/Call Recordings/.test(await dialog().innerText()));
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.locator("dialog").waitFor({ state: "detached" });
  const afterCancel = { dialogs: await page.locator("dialog").count(), error: (await page.locator("#error").isVisible()) ? await page.locator("#error").innerText() : "" };
  check("cancelling leaves the page as it was", afterCancel.dialogs === 0 && !afterCancel.error, JSON.stringify(afterCancel));
  await page.evaluate(async (list) => {
    const root = await (await navigator.storage.getDirectory()).getDirectoryHandle("Call Recordings", { create: true });
    for (const [folder, r] of Object.entries(list)) {
      const dir = await root.getDirectoryHandle(folder, { create: true });
      const out = await (await dir.getFileHandle(r.file, { create: true })).createWritable();
      await out.write(await (await fetch(`http://localhost:8792/rec/${r.file}`)).blob());
      await out.close();
    }
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open("call-recorder", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("handles");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    await new Promise((resolve) => {
      const tx = db.transaction("handles", "readwrite");
      tx.objectStore("handles").put(root, "recordings-root");
      tx.oncomplete = resolve;
    });
    db.close();
  }, RECORDINGS);

  // ---- Save audio ----
  for (const [folder, r] of Object.entries(RECORDINGS)) {
    await press(r.title, "Save audio");
    await card(r.title).getByText("Audio saved next to the recording").waitFor({ timeout: 30_000 });
    const got = probe(await readBack(folder, r.audio));
    const want = probe(path.join(work, r.file));
    check(`${r.title}: only the sound, in its own ${r.codec} coding`, got.streams.length === 1 && got.streams[0].codec_name === r.codec, JSON.stringify(got.streams));
    check(`${r.title}: the whole length`, Math.abs(got.format.duration - want.format.duration) < 0.6, `${got.format.duration} of ${want.format.duration}`);
  }

  // ---- Share ----
  await page.evaluate(() => {
    window.shared = [];
    navigator.canShare = () => true;
    navigator.share = async (d) => { if (!navigator.userActivation.isActive) throw new Error("no click"); window.shared.push(d.files.map((f) => [f.name, f.type, f.size])); };
  });
  await press("MP4 call", "Share");
  await dialog().getByText(/Audio \(/).waitFor({ timeout: 30_000 });
  check("without a transcript only the audio is offered", (await dialog().locator("input[type=checkbox]").count()) === 1);
  await dialog().getByRole("button", { name: "Share", exact: true }).click();
  await page.locator("dialog").waitFor({ state: "detached" });
  const shared = await page.evaluate(() => window.shared);
  check("Share hands over the audio file", shared.length === 1 && shared[0].length === 1 && shared[0][0][0] === "call-a-audio.m4a" && shared[0][0][2] > 1000, JSON.stringify(shared));
  await page.evaluate(() => { navigator.canShare = () => false; });
  await press("WebM call", "Share");
  await dialog().getByRole("button", { name: "Save files" }).click();
  await dialog().getByText("Saved next to the recording.").waitFor({ timeout: 15_000 });
  check("a computer that cannot share saves the files instead", true);
  await dialog().getByRole("button", { name: "Close" }).click();

  // ---- Transcribe ----
  await press("MP4 call", "Transcribe");
  if (!gpu) {
    await page.getByRole("heading", { name: "Transcripts won't work on this computer" }).waitFor({ timeout: 15_000 });
    check("a computer without a graphics chip is told so, before any question or download", modelRequests === 0 && (await dialog().locator("select").count()) === 0);
    await page.getByRole("button", { name: "OK" }).click();
    check("and stays on the recordings", await page.locator("#page-list").isVisible());
  } else {
    for (const f of FILES) {
      const target = path.join(modelsDir, REPO, "resolve/main", f);
      if (existsSync(target)) continue;
      mkdirSync(path.dirname(target), { recursive: true });
      console.log(`fetching ${f}`);
      execFileSync("curl", ["-sSfL", "-o", target, `https://huggingface.co/${REPO}/resolve/main/${f}`]);
    }
    await page.getByRole("heading", { name: "Transcribe on this computer" }).waitFor({ timeout: 15_000 });
    await dialog().getByText(/about 560 MB/).waitFor();
    check("the download and its size are told before anything is fetched", modelRequests === 0);
    check("there is one language picker, starting on English", (await dialog().locator("select").count()) === 1 && (await dialog().locator("select").inputValue()) === "en");
    await dialog().locator("select").selectOption("hinglish");
    await dialog().getByText(/about 600 MB/).waitFor();
    check("the size follows the language", true);
    await page.getByRole("button", { name: "Cancel" }).click();
    check("cancelling downloads nothing", modelRequests === 0);
    await press("MP4 call", "Transcribe");
    await page.getByRole("button", { name: "Download and transcribe" }).click();
    await page.getByRole("button", { name: "Copy text" }).waitFor({ timeout: 480_000 });
    const text = (await page.locator(".transcript-text").innerText()).toLowerCase();
    check("the transcript has the spoken words", /hello everyone/.test(text) && /release/.test(text) && /your own computer/.test(text), text.slice(0, 80).replace(/\s+/g, " "));
    const saved = await page.evaluate(async () => {
      const dir = await (await (await navigator.storage.getDirectory()).getDirectoryHandle("Call Recordings")).getDirectoryHandle("call-a");
      const names = []; for await (const n of dir.keys()) names.push(n); return names.sort().join(",");
    });
    check("the folder holds the video, its sound, the text and the subtitles", saved === "call-a-audio.m4a,call-a.mp4,call-a.srt,transcript.txt", saved);
    const before = modelRequests;
    await page.getByRole("link", { name: "My recordings", exact: true }).click();
    await card("MP4 call").waitFor();
    check("the language row is shown", await page.locator("#language").isVisible());
    await page.evaluate(() => { navigator.canShare = () => true; });
    await press("MP4 call", "Share");
    await dialog().getByText(/Audio \(/).waitFor({ timeout: 30_000 });
    await dialog().getByRole("button", { name: "Share", exact: true }).click();
    const both = (await page.evaluate(() => window.shared)).at(-1);
    check("with a transcript, both are shared", both.length === 2 && both[1][1] === "text/plain", JSON.stringify(both));
    await press("MP4 call", "Open transcript");
    await page.getByRole("button", { name: "Transcribe again" }).click();
    await dialog().getByText("The speech model is ready").waitFor();
    await dialog().getByRole("button", { name: "Transcribe", exact: true }).click();
    await page.locator("progress").waitFor();
    await page.getByRole("button", { name: "Copy text" }).waitFor({ timeout: 120_000 });
    check("a second time only asks for the language and downloads nothing", modelRequests === before && (await page.locator("dialog").count()) === 0);
  }
  // ---- moving between the pages ----
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("heading", { name: "Settings", level: 1 }).waitFor();
  check("settings has a tab back to the recordings", (await page.getByRole("link", { name: "My recordings", exact: true }).count()) === 1);

  // ---- a transcript belongs to its recording ----
  const seed = (...ids) => page.evaluate((list) => chrome.storage.local.set({ transcripts: list.map((id) => ({ recordId: id, title: `Transcript of ${id}`, createdAt: Date.now(), durationSec: 16, language: "en", segments: [{ start: 0, end: 2, text: `Hello from ${id}` }] })) }), ids);
  const transcriptIds = () => page.evaluate(async () => (await chrome.storage.local.get("transcripts")).transcripts.map((t) => t.recordId).sort().join(","));
  await seed("call-a", "call-b", "long-gone");
  await page.getByRole("link", { name: "My recordings", exact: true }).click();
  check("there is no separate transcripts tab", (await page.getByRole("link", { name: "Transcripts" }).count()) === 0);
  await press("MP4 call", "Open transcript");
  await page.getByText("Hello from call-a").waitFor();
  check("a transcript opens from its recording, under the recording's name", await page.getByRole("heading", { name: "MP4 call", level: 1 }).isVisible());
  await page.reload();
  await page.getByText("Hello from call-a").waitFor();
  check("a reload stays on it", !(await page.locator("#page-list").isVisible()));
  await page.getByRole("link", { name: "All recordings" }).click();
  await card("MP4 call").waitFor();
  await page.goBack();
  await page.getByText("Hello from call-a").waitFor();
  check("the browser's Back button works", true);
  await page.getByRole("button", { name: "Delete transcript" }).click();
  await page.getByRole("heading", { name: "Delete this transcript?" }).waitFor();
  await dialog().getByRole("button", { name: "Delete transcript" }).click();
  await card("MP4 call").getByRole("button", { name: "Transcribe", exact: true }).waitFor();
  check("deleting the transcript asks, then goes back to the list", (await transcriptIds()) === "call-b,long-gone");
  await press("Transcript of long-gone", "Open transcript");
  await page.getByText("Hello from long-gone").waitFor();
  check("a transcript whose recording is gone can still be read", (await page.getByRole("button", { name: "Transcribe again" }).count()) === 0);

  // ---- deleting asks first ----
  const ids = () => page.evaluate(async () => (await chrome.storage.local.get("recordings")).recordings.map((r) => r.id).sort().join(","));
  await page.getByRole("link", { name: "My recordings", exact: true }).click();
  await press("WebM call", "Delete recording");
  await page.getByRole("heading", { name: "Delete this recording?" }).waitFor();
  check("deleting asks first, names the recording and says its transcript goes too", /WebM call[\s\S]*and its transcript/.test(await dialog().innerText()));
  await page.keyboard.press("Enter");
  await page.locator("dialog").waitFor({ state: "detached" });
  check("a stray Return keeps the recording", (await ids()) === "call-a,call-b");
  await press("WebM call", "Delete recording");
  await page.keyboard.press("Escape");
  await page.locator("dialog").waitFor({ state: "detached" });
  check("Escape keeps it too", (await ids()) === "call-a,call-b");
  await press("WebM call", "Delete recording");
  await dialog().getByRole("button", { name: "Delete recording" }).click();
  await card("WebM call").waitFor({ state: "detached" });
  check("saying yes deletes it, and only it", (await ids()) === "call-a");
  check("and its transcript with it", (await transcriptIds()) === "long-gone");
  check("no errors in the page console", problems.length === 0, problems.slice(0, 3).join(" | "));
} catch (e) {
  check("the test ran to the end", false, String(e).slice(0, 500));
  if (page) console.log((await page.locator("body").innerText().catch(() => "?")) + "\n--- console ---\n" + problems.join("\n"));
} finally {
  await context.close();
  server.close();
}
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
