/** AAC sound goes into an .m4a, which every player opens. Opus goes into a .webm, because few players open Opus in an .m4a. */
export function audioFormatFor(codec) {
  return codec === "aac" ? { extension: "m4a", mimeType: "audio/mp4" } : { extension: "webm", mimeType: "audio/webm" };
}

/** call-x.mp4 gives call-x-audio.m4a. The "-audio" keeps it apart from the video, which can be a .webm too. */
export function audioFileName(recordingFileName, extension) {
  return `${recordingFileName.replace(/\.[^.]+$/, "")}-audio.${extension}`;
}
