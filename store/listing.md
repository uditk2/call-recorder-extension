# Chrome Web Store listing

Copy each block into the matching field of the dashboard.

This text is for release 0.2, which adds transcripts. Paste it only together with the 0.2 package, not while 0.1.0 is the live version.

## Name (75 characters at most)

Comes from the package (`manifest.json`), so the dashboard shows it locked:

Call Recorder for Google Meet

## Summary (132 characters at most)

Also comes from the package (`description` in `manifest.json`), locked in the dashboard:

Record Google Meet and browser calls with audio. Make transcripts on your computer (beta). Free, no account, no uploads.

## Category

Productivity, then Communication (if the dashboard shows only one list, pick Communication)

## Language

English

## Description

Call Recorder for Google Meet is a free call recorder that also works with other video calls in a Chrome tab. It records the call, your microphone and the sound of any screen or tab you share, into one MP4 or WebM file on your own computer.

No account. No recording limit. No bot in the call. Nothing is uploaded: there is no server, no analytics and no sign-in. It is open source (AGPL-3.0). Recordings go to your Downloads folder, or to a folder you choose.

New: transcripts (beta). Press Transcribe on a saved recording to get its text with timestamps. It is made on your computer, and the audio is never uploaded.

What you get
• One file with the video of the tab, the other people's voices and yours.
• Your voice is cleaned with a small noise reduction model that runs on your computer.
• Small files: video is capped at 720p and 15 frames per second, the encoder is chosen to be light on your processor, and speech gets enough bits to stay clear.
• Live level meters show that your voice and the call are being heard, and a warning appears if a recording came out silent.
• Recording keeps going when you close the popup, and a long call never fills your memory, because the file is written to disk as it records.
• The My recordings page lists your recordings with the time, length, size and the tab title, so you can find the meeting later.
• If the browser closes in the middle of a call, the recording is kept and you can save it from My recordings.
• Save audio takes the sound out of a recording, as its own file, without re-encoding it.
• Share sends the audio, the transcript or both through your computer's own share window. Where Chrome cannot share files, they are saved next to the recording instead.

Transcripts (beta)
• Open My recordings and press Transcribe on a recording. The transcript opens from that recording, on its own page.
• Copy the text, or save it as text or as subtitles (.srt). Both files are also saved in the recording's folder.
• Pick the language of the call: Arabic, Chinese, Dutch, English, French, German, Hindi, Hinglish, Indonesian, Italian, Japanese, Korean, Portuguese, Russian, Spanish, Turkish or Vietnamese. If you picked the wrong one, press Transcribe again and choose another.
• Before the first transcript, a speech model is downloaded from huggingface.co and kept on your computer. It is about 560 MB. Hinglish uses its own model, about 600 MB. You see the size before the download starts.
• Your computer needs a graphics chip that Chrome can use (WebGPU). Without one, recording, Save audio and Share still work.
• Keep the page open while it works. A long call can take a while.
• Transcripts contain mistakes. Check anything important against the recording.
• If you delete a recording in My recordings, the transcript kept with it is deleted too. Text, subtitle and audio files in its folder stay until you delete them.

Works with web calls in Chrome
• Screen and tab sharing: when you share a screen or a tab in the call on Google Meet, the sound of what you share is recorded too, while you share it.
• Google Meet and any other call in a browser tab: the extension asks you to confirm you have told everyone before it starts.

Please record responsibly. In many places you need everyone's consent to record a call. Call Recorder for Google Meet makes that visible, but the responsibility is yours.

Call Recorder is not affiliated with, or endorsed by, Google or any call service named above.

Privacy: the call tab and microphone are recorded only after you press Start, and only to a file on your computer. Transcripts are made on your computer too. The only thing the extension downloads is the speech model, after you agree to it. Read the full policy at the privacy policy link on this page.

## Links

- Support URL: https://github.com/uditk2/call-recorder-extension/issues
- Homepage URL: https://uditk2.github.io/call-recorder-extension/
- Privacy policy URL: https://uditk2.github.io/call-recorder-extension/privacy.html

The two github.io addresses work once the repository is public and GitHub Pages is on (Settings, Pages, Deploy from branch, `main`, `/docs`).

## Search words (for the listing and the repository)

Google Meet recorder, call recorder, meeting recorder, record video calls, record WebRTC calls, screen share audio, noise reduction, record microphone and tab, call transcript, offline, no upload, Chrome extension.

## Graphics

| Asset | File | Size |
|---|---|---|
| Icon | in the package (icons/icon-128.png) | 128 x 128 |
| Screenshots (1 to 5) | store/screenshots/ | 1280 x 800 |
| Small promo tile | store/promo/small-tile-440x280.png | 440 x 280 |
