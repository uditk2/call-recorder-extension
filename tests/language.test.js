import { describe, expect, it } from "vitest";
import { LANGUAGES, decodingFor, languageFor } from "../src/domain/transcription/language.js";
import { TRANSCRIPTION_MODELS, modelForLanguage } from "../src/domain/transcription/models.js";

describe("languages", () => {
  it("are listed once each, in alphabetical order, so none is put first", () => {
    const names = LANGUAGES.map((l) => l.name);
    expect(names).toEqual([...names].sort());
    expect(new Set(LANGUAGES.map((l) => l.code)).size).toBe(LANGUAGES.length);
    expect(names).toEqual(expect.arrayContaining(["English", "Hindi", "Hinglish"]));
  });
  it("fall back to English for a choice we do not know", () => {
    for (const bad of [null, undefined, "", "xx", ["hi", "en"]]) expect(languageFor(bad).code).toBe("en");
  });
  it("each need exactly one model", () => {
    for (const l of LANGUAGES) expect(TRANSCRIPTION_MODELS).toContain(modelForLanguage(l.code));
    expect(modelForLanguage("en").id).toBe("turbo");
    expect(modelForLanguage("hi").id).toBe("turbo");
    expect(modelForLanguage("hinglish").id).toBe("hinglish");
    expect(modelForLanguage(undefined).id).toBe("turbo");
  });
  it("tell the engine a code Whisper knows", () => {
    expect(decodingFor("es")).toEqual({ language: "es" });
    expect(decodingFor("hi")).toEqual({ language: "hi" });
    expect(decodingFor("hinglish")).toEqual({ language: "en" });
  });
});
