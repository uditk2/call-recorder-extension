# Permission justifications

Paste these into the Chrome Web Store dashboard, under **Privacy practices**. Each heading matches a permission in
`manifest.json`, and `npm run validate` fails if one is missing.

**Single purpose:** Record the tab you choose, plus your microphone and any screen or tab you share in the call, into a video file saved on your own computer. The extension can also turn that recording into text, or take its sound out, on the same computer.

## tabCapture

Records the video and sound of the call tab the user chose by clicking the extension icon. This is the extension's core
function. The recording starts only after the user presses Start, and Chrome shows its own recording indicator on the tab.

## offscreen

Keeps the recording running when the popup closes. A popup closes the moment the user clicks elsewhere, so the recording
engine runs in an offscreen document (reason: USER_MEDIA) that has access to the captured tab and the microphone.

## activeTab

Lets the extension read the title and address of the tab the user clicked it on, to recognise the site and to name the
recording (for example "Google Meet"). It is granted only for that tab, only after the user clicks. The only other page the extension touches is Google Meet, through the page scripts described below.

## downloads

Saves the finished recording to the Downloads folder (in a "Call Recordings" subfolder), and lets the user show a saved
recording in its folder or delete the file from the My recordings page. This permission is not used to read files. To
transcribe a recording or take its sound out, the extension asks for the "Call Recordings" folder in Chrome's own folder prompt.

## storage

Keeps the list of recordings (time, length, size, site, tab title, where the file went), their transcripts and the user's
settings (including the chosen language), in Chrome's local extension storage on the user's computer. Nothing is synced or sent anywhere.

## Content security policy: wasm-unsafe-eval

The manifest allows `'wasm-unsafe-eval'` for extension pages. It is needed to run the noise reduction model (RNNoise, compiled
to WebAssembly) inside the audio worklet, and the speech model runtime (ONNX Runtime, compiled to WebAssembly) on
the My recordings page when the user presses Transcribe. It only lets the extension's own bundled WebAssembly files run. It does not allow
`eval` or any remote code. Without it neither can start.

## Host access: page scripts on Google Meet (host permission justification)

Two small content scripts run only on `https://meet.google.com/*` (Google Meet), and nowhere else. They exist for one reason: when the user shares a screen or a tab in the call, the sound of that share is added to the recording. Only the call page itself can see what it shares, so the script runs in the page and notices when the page asks Chrome for a screen share. It then offers a copy of the shared sound to the recorder over a WebRTC connection that stays inside the browser on the same computer. It does nothing unless a recording is running in that tab. It does not read the page's text, forms, accounts, or anyone's messages, and it sends nothing over the network.

## Remote code

No. All code, WebAssembly and fonts are inside the package. The only thing fetched from the network is a speech model (data, not code) from huggingface.co, after the user presses "Download and transcribe". It is about 560 MB, or about 600 MB for Hinglish, which has its own model. Each model is downloaded once and kept in the browser's storage. No audio or text is sent.

## Data usage (dashboard checkboxes)

| Question | Answer |
|---|---|
| Collects personally identifiable information, health, financial, authentication data, personal communications, location, web history, user activity, website content | **Website content and personal communications are handled on the device only** (call audio and video are recorded to a local file, and turned into text on the same computer, at the user's request). Nothing is transmitted. Declare accordingly and state this in the privacy policy. |
| Sold to third parties | No |
| Used or transferred for purposes unrelated to the single purpose | No |
| Used or transferred to determine creditworthiness or for lending | No |

## Notes for the reviewer

How to test, no account needed:

1. Open any web page that plays sound or video in a tab, for example a video page.
2. Click the extension icon. The setup page opens on first install: press **Allow microphone**.
3. Click the icon again on the video tab. Because it is not a known call site, tick the box that says you have told everyone.
4. Press **Start recording**, wait a few seconds, then press **Stop and save**.
5. The file appears in Downloads/Call Recordings. The **My recordings** page, opened from the popup, lists it.

How to test transcripts (beta). This needs a graphics chip that Chrome can use through WebGPU. Without one, a message says so and nothing is downloaded.

1. Record a short tab with clear speech, as above, and open **My recordings** from the popup.
2. Press **Transcribe** on the recording, pick the language and press **Download and transcribe**.
3. If asked, press **Allow access**, and pick the "Call Recordings" folder inside Downloads in Chrome's folder prompt.
4. The speech model downloads once (about 560 MB, or about 600 MB for Hinglish). Keep the page open. The transcript then opens on its own page.
5. The text and subtitle files are saved in the recording's folder.

**Save audio** and **Share** are on the same recording and do not need a graphics chip or the speech model.

On Google Meet, the same steps work, and if you share a tab with sound in the call while recording, that sound is added to the file.
