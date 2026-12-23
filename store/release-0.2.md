# Release 0.2: transcripts (draft, not published)

0.1.0 is live. Do not change the store listing until the transcription branch is merged and the 0.2 package is ready to submit. The listing text, short summary and permission texts go in together with that package.

## Release notes

- Transcripts (beta). Press Transcribe on a saved recording to get its text with timestamps. The transcript opens from that recording. Copy it, or save it as text or subtitles (.srt).
- Transcripts are made on your computer. The audio is never uploaded. A speech model is downloaded once from huggingface.co: about 560 MB, or about 600 MB for Hinglish, which has its own model.
- Transcripts need a graphics chip that Chrome can use (WebGPU). They contain mistakes, so check anything important against the recording.
- Save audio takes the sound out of a recording without re-encoding it.
- Share sends the audio and the transcript through your computer's share window, or saves the files where sharing is not available.
- Each new recording gets a folder of its own.

## What changes in the store

- **New package:** `npm run package` on the branch. About 28 MB unzipped, because it carries the ONNX Runtime WebAssembly file. The Whisper models are not in the package.
- **Listing text:** the description in `store/listing.md` and the short summary (`description` in `static/manifest.json`) now include transcripts.
- **Permissions:** none added. `tabCapture`, `offscreen`, `activeTab`, `downloads`, `storage` stay as they are. Host access stays on `meet.google.com`.
- **Manifest:** no new keys. Do not add `cross_origin_embedder_policy` or `cross_origin_opener_policy`: they stop tab capture from starting. The build check blocks them.
- **Remote code:** still No. The model files are data (weights), not code. All code and WebAssembly are in the package.
- **Network:** new. On the first Transcribe the My recordings page downloads a speech model from huggingface.co, once: about 560 MB, or about 600 MB for Hinglish. Hinglish has its own model, so someone who uses it and another language downloads both. The listing and `store/privacy-policy.md` say that a model is downloaded.
- **Folder access:** new, but it is not a manifest permission. An optional third step on the setup page, or the first Transcribe, Save audio or Share, asks the person to allow the "Call Recordings" folder in Chrome's own folder prompt. The reviewer notes mention it. The setup screenshot in the listing should show the new step.
- **Who gets transcripts:** computers with a graphics chip that Chrome can use through WebGPU. Others see a message saying so before anything is downloaded. Recording, Save audio and Share work everywhere.
- **Layout:** new recordings are saved in a folder of their own (`Call Recordings/call-.../call-....mp4`), and the transcript is saved beside the video as transcript.txt, with subtitles named after the video (call-....srt) so VLC and similar players load them. Older recordings stay where they are, and the transcript of one that has no folder of its own is named after the video (call-...-transcript.txt).
- **Data usage:** unchanged. Nothing about the user is sent. A model download reveals the IP address to Hugging Face, like any download.

## Single purpose (still true)

Record the tab you choose, plus your microphone and any screen or tab you share in the call, into a video file saved on your own computer. The extension can also turn that recording into text, or take its sound out, on the same computer. Both work only on recordings the extension made, so they are part of the same purpose. `store/permissions.md` has the text to paste.

## Reviewer notes, added

The full steps are in `store/permissions.md`, under "Notes for the reviewer". In short:

Transcripts are in beta and need a graphics chip that Chrome can use through WebGPU. Without one, a message says so and nothing is downloaded. Record a short tab with clear speech, open My recordings from the extension popup and press Transcribe on the recording. Pick the language and press "Download and transcribe". Chrome then asks to allow the "Call Recordings" folder in Downloads (pick that folder), and the speech model downloads once from huggingface.co. The model runs in the page. No audio or text is sent anywhere.

## Before release

- Merge the transcription branch into `main`. The earlier condition, 0.1.0 approved and live, is met.
- Run `npm run check`, `npm run smoke` and `npm run smoke:transcribe`.
- Run `npm run store:assets` so `docs/privacy.html` carries the new policy.
- Take a new My recordings screenshot that shows a recording with its transcript open.
- Paste the description from `store/listing.md` and the texts from `store/permissions.md` when the 0.2 package is uploaded, not before.
