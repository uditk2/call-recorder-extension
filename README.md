<p align="center"><img src="static/icons/icon-128.png" width="96" height="96" alt="Call Recorder for Google Meet logo"></p>

# Call Recorder for Google Meet

Call Recorder for Google Meet is a free, open source Chrome extension that records Google Meet and any other web call in a browser tab, to a file on your own computer. It captures the call, your microphone and the sound of a screen or tab you share. It can also make a transcript of a recording on your computer (in beta, from version 0.2). No server, no account, nothing uploaded.

- Clear voice, with noise reduction that runs on your computer.
- Small files, and long calls never fill your memory.
- Recording starts only when you press Start.

## What it does

- Records the call tab (the other people's voices and video) and your microphone as one MP4 or WebM file.
- Adds the sound of a screen or tab you share in the call, while it is shared (Google Meet).
- Cleans your voice with noise reduction that runs on your computer.
- Makes a transcript of a recording on your computer, with timestamps (beta). Copy it, or save it as text or subtitles.
- Saves the audio of a recording as its own file, without re-encoding it, and shares the audio or transcript through your computer's share window.
- Saves to `Downloads/Call Recordings`, or to a folder you choose, and lists your recordings on a My recordings page.
- Asks you to confirm that you told everyone on the call before it starts.

## Install

**From the Chrome Web Store:** [Call Recorder for Google Meet](https://chromewebstore.google.com/detail/call-recorder-for-google/bgjkpcdmfinihofnnonidldjlgdcnhei).

**From source:**

```sh
git clone https://github.com/uditk2/call-recorder-extension
cd call-recorder-extension
npm install
npm run build
```

Open `chrome://extensions`, switch on **Developer mode**, choose **Load unpacked** and pick the `dist/` folder.

## Commands

```sh
npm install
npm run check         # unit tests, store build, store validation
npm run build         # the extension, in dist/
npm run build:dev     # dist-dev/, also trusts http://localhost:8790. Load this one while developing
npm run smoke         # loads dist-dev/ into a real Chromium and runs the whole engine with synthetic inputs
npm run package       # store zip in store/package/ (builds, validates, zips)
npm run store:assets  # screenshots, promo tile and privacy-policy.html in store/
```

## FAQ

**Can I record a Google Meet call in Chrome?** Yes. Open the call tab, click the extension, confirm you told everyone, and press Start. On Meet, the sound of a screen or tab you share is recorded too, while it is shared.

**How do I get a transcript?** Open My recordings and press Transcribe on a recording. Pick the language, and the transcript opens from that recording. The text and subtitle files are also saved in its folder. This is in beta, so expect mistakes.

**Which languages can it transcribe?** Arabic, Chinese, Dutch, English, French, German, Hindi, Hinglish, Indonesian, Italian, Japanese, Korean, Portuguese, Russian, Spanish, Turkish and Vietnamese. You pick one for each transcript.

**What do transcripts need?** A graphics chip that Chrome can use (WebGPU), and a speech model that is downloaded once from huggingface.co: about 560 MB, or about 600 MB for Hinglish, which has its own model. On other computers, recording, Save audio and Share still work.

**Does it upload my recordings?** No. There is no server. Transcripts are made on your computer too. Files go to `Downloads/Call Recordings`, or to a folder you choose.

**Does it work for Zoom, Teams or Slack calls?** Yes, the web versions in a Chrome tab. Desktop apps are not recorded. The sound of a shared screen is added on Google Meet for now.

**Is it legal to record a call?** In many places you need everyone's consent. The extension asks you to confirm that you told everyone, but the responsibility is yours.

**Does it record my voice clearly?** Yes. Your microphone is cleaned with RNNoise, a small noise model that runs on your computer, and the audio is encoded at a bitrate that keeps speech clear.
