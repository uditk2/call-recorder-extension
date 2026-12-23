import { audioFileName } from "../domain/audioFile.js";

/** The sound of a saved recording, as a file of its own. */
export class RecordingAudio {
  d;
  /** @param {{ access: import("../transcription/recordingsAccess.js").RecordingsAccess, extract: (recording: Blob) => Promise<{ blob: Blob; extension: string }> }} deps */
  constructor(deps) {
    this.d = deps;
  }

  /** @returns {Promise<File>} Made from the recording each time, which takes a moment, so nothing has to be kept in step with it. */
  async make(root, record) {
    const recording = await this.d.access.readFile(root, record);
    const { blob, extension } = await this.d.extract(recording);
    return new File([blob], audioFileName(recording.name, extension), { type: blob.type });
  }

  /** Saves the sound next to the recording. @returns {Promise<File>} */
  async save(root, record) {
    const file = await this.make(root, record);
    await this.d.access.writeNextTo(root, record, file.name, file);
    return file;
  }
}

/** The extractor is a file of its own, read the first time it is needed. */
export async function extractAudioLazily(recording) {
  const { extractAudio } = await import(chrome.runtime.getURL("audio/extractor.js"));
  return extractAudio(recording);
}
