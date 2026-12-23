// Takes the sound out of a recording. The encoded sound is copied as it is, so it is quick and nothing is lost.
// Built as its own file (dist/audio/extractor.js) and loaded only when someone presses Save audio or Share.
import { BlobSource, BufferTarget, Conversion, Input, MP4, Mp4OutputFormat, Output, WEBM, WebMOutputFormat } from "mediabunny";
import { AppError } from "../domain/errors.js";
import { audioFormatFor } from "../domain/audioFile.js";

/**
 * @param {Blob} recording
 * @returns {Promise<{ blob: Blob; extension: string }>}
 */
export async function extractAudio(recording) {
  const input = new Input({ source: new BlobSource(recording), formats: [MP4, WEBM] });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) throw new AppError("decode-failed", "This recording has no sound in it.");
    const { extension, mimeType } = audioFormatFor(track.codec);
    const output = new Output({ format: extension === "m4a" ? new Mp4OutputFormat() : new WebMOutputFormat(), target: new BufferTarget() });
    const conversion = await Conversion.init({ input, output, video: { discard: true }, copy: { mode: "forced", shiftTolerance: Infinity }, showWarnings: false });
    if (!conversion.isValid) throw new AppError("decode-failed", "The sound of this recording could not be read.");
    await conversion.execute();
    return { blob: new Blob([output.target.buffer], { type: mimeType }), extension };
  } finally {
    input.dispose?.();
  }
}
