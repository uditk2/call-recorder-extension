import { describe, expect, it } from "vitest";
import { RecordingAudio } from "../src/audio/recordingAudio.js";
import { audioFileName, audioFormatFor } from "../src/domain/audioFile.js";
import { explainEngineError } from "../src/transcription/engineErrors.js";

describe("audio files", () => {
  it("keep a name of their own, so a .webm video is never overwritten by its own sound", () => {
    expect(audioFileName("call-x.mp4", "m4a")).toBe("call-x-audio.m4a");
    expect(audioFileName("call-x.webm", "webm")).toBe("call-x-audio.webm");
  });
  it("are .m4a for AAC and .webm for Opus", () => {
    expect(audioFormatFor("aac").extension).toBe("m4a");
    expect(audioFormatFor("opus").extension).toBe("webm");
  });
});

describe("RecordingAudio", () => {
  const setup = (extract = async () => ({ blob: new Blob(["sound"], { type: "audio/mp4" }), extension: "m4a" })) => {
    const written = [];
    const access = {
      readFile: async () => new File(["video"], "call-x.mp4"),
      writeNextTo: async (_root, _record, name, content) => void written.push([name, content.size]),
    };
    return { audio: new RecordingAudio({ access, extract }), written };
  };
  it("saves the sound next to the recording", async () => {
    const { audio, written } = setup();
    const file = await audio.save("root", {});
    expect(file.name).toBe("call-x-audio.m4a");
    expect(file.type).toBe("audio/mp4");
    expect(written).toEqual([["call-x-audio.m4a", 5]]);
  });
  it("makes it for sharing without writing anything, and writes nothing when it fails", async () => {
    const ok = setup();
    await ok.audio.make("root", {});
    expect(ok.written).toEqual([]);
    const bad = setup(async () => {
      throw new Error("no sound");
    });
    await expect(bad.audio.save("root", {})).rejects.toThrow("no sound");
    expect(bad.written).toEqual([]);
  });
});

describe("explainEngineError", () => {
  it("tells a failed download from a graphics chip that cannot run the model", () => {
    expect(explainEngineError(new Error("Failed to fetch"), { downloaded: false }).code).toBe("download-failed");
    expect(explainEngineError(new Error("Out of memory"), { downloaded: true }).code).toBe("model-failed");
  });
});
