# Call Recorder for Google Meet privacy policy

Last updated: 23 December 2026 (release 0.2 draft)

Call Recorder for Google Meet is a Chrome extension that records a browser tab and your microphone to a file on your own computer.
This policy says what it handles and where that data goes. The short version: **it stays on your computer.**

## Who is responsible

Udit Khandelwal. Contact: https://github.com/uditk2/call-recorder-extension/issues

## What the extension handles

- **The recording itself.** When you press Start, the extension captures the video and sound of the tab you chose and the sound from your microphone. If you share a screen or a tab in the call, the sound of what you share is recorded too, and only while you share it. This can include other people's voices and anything shown in the call.
- **Details about each recording.** The time, length, file size, the name of the site (for example "Google Meet"), the tab's title and the file name.
- **Your settings.** Whether setup is done, the language you chose for transcripts, and the name of the output folder if you chose one.
- **Audio.** If you press Save audio, the sound of that recording is saved as a file next to it. If you press Share, the audio and the transcript you tick are handed to your computer's own share window, and go only to the app or person you choose there.
- **Transcripts.** If you press Transcribe, the text of that recording, made on your computer, is kept in Chrome's local extension storage until you delete it. It is also saved as transcript.txt, and as subtitles named after the video, in the recording's own folder.

## Where it goes

Nowhere outside your computer. The extension has no server and contains no analytics, advertising or tracking. It makes one kind of network request: the first time you make a transcript, it tells you the size of the speech model for your language (about 560 to 600 MB), and downloads it from huggingface.co once you agree. The model is kept on your computer. Hinglish uses a model of its own, so choosing it can mean a second download. That request is a normal download, so Hugging Face sees your IP address and which model you asked for. No recording, no sound and no text is ever sent. After the download, transcribing works offline. The recording is written to your browser's private storage while it runs, then saved to your Downloads folder (in a "Call Recordings" folder, with a folder for each recording) or to a folder you chose. The details and settings are kept in Chrome's local extension storage.

We do not collect, see, sell or share any of it. Transcripts are made by the model on your computer, not by a service.

## How long it is kept

Until you delete it. You can remove a recording from the My recordings page, delete its file, or delete the file yourself. When a recording is deleted or removed there, the transcript kept with it is deleted too. Uninstalling the extension removes the library, transcripts, downloaded models and settings. Files you saved stay where you saved them until you delete them.

## What each permission is for

- **Tab capture and offscreen document:** to record the tab you chose and keep recording when the popup closes.
- **Active tab:** to read the title and address of the tab you clicked the extension on, and only that tab.
- **Downloads:** to save the recording to your Downloads folder and to show or delete it from My recordings.
- **Folder access (asked once, only if you use transcripts, Save audio or Share):** Chrome does not let an extension read your Downloads folder by itself. On the setup page, or the first time you press Transcribe, Save audio or Share, Chrome asks you to allow the "Call Recordings" folder. The extension then reads only the recording you pressed a button on, and saves its transcript or audio in that recording's folder. You can remove the access in Chrome's site settings for the extension.
- **Storage:** to keep the library, transcripts and settings on your computer.
- **Page scripts on Google Meet pages only:** when you share a screen or a tab in the call, a small script notices the share and passes its sound to the recorder inside your browser, and only while a recording is running. It does not read the page's text, forms, accounts or messages, and it sends nothing over the network.

## Recording other people

In many places you need everyone's consent to record a call. On Google Meet and other sites the extension asks you to confirm that you have told everyone before it starts. You are responsible for following the law that applies to you.

## Children

The extension is not directed at children and does not knowingly collect anything from them.

## Changes

If this policy changes, the date above changes, and the new version is published at the same address.
