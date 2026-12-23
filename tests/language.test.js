import { describe, expect, it } from "vitest";
import { LANGUAGES, PAIRS, cleanLanguages, decodingFor, languagesLabel, partnersOf } from "../src/domain/transcription/language.js";
import { TRANSCRIPTION_MODELS, bestModelId, isTrainedOn } from "../src/domain/transcription/models.js";

describe("cleanLanguages", () => {
  it("keeps one language or a pair we support, and falls back to something that works for anything else", () => {
    expect(cleanLanguages(["hi", "en"])).toEqual(["hi", "en"]);
    expect(cleanLanguages(["en", "hi"])).toEqual(["en", "hi"]);
    expect(cleanLanguages(["hi", ""])).toEqual(["hi"]);
    expect(cleanLanguages(["hi", "hi"])).toEqual(["hi"]);
    expect(cleanLanguages(["es", "en"])).toEqual(["es"]); // not a pair the models can write
    for (const bad of [null, undefined, [], ["xx"], "hi"]) expect(cleanLanguages(bad)).toEqual(["en"]);
  });
  it("has a readable label", () => expect(languagesLabel(["hi", "en"])).toBe("Hindi + English"));
});

describe("partnersOf", () => {
  it("offers a second language only where the mix works", () => {
    expect(partnersOf("hi").map((l) => l.code)).toEqual(["en"]);
    expect(partnersOf("en").map((l) => l.code)).toEqual(["hi"]);
    expect(partnersOf("es")).toEqual([]);
  });
});

describe("decodingFor", () => {
  it("names a single language and shows no example", () => {
    expect(decodingFor(["es"])).toEqual({ language: "es" });
    expect(decodingFor(["hi"])).toEqual({ language: "hi" });
  });
  it("asks a model trained on the pair differently from an ordinary one, in either order", () => {
    expect(decodingFor(["hi", "en"], true)).toEqual({ language: "en" });
    expect(decodingFor(["en", "hi"], false).hint).toBeTruthy();
    expect(decodingFor(["en", "hi"], false)).toEqual(decodingFor(["hi", "en"], false));
  });
  it("keeps every example short and in English letters, because Hindi letters turn plain English into gibberish", () => {
    for (const p of PAIRS) {
      expect(p.general.hint.length).toBeLessThan(90);
      expect(p.general.hint).toMatch(/^[\x20-\x7e]+$/);
    }
  });
});

describe("bestModelId", () => {
  it("gives each choice one model, and a computer without a graphics chip the small one", () => {
    expect(bestModelId({ gpu: true, languages: ["en"] })).toBe("turbo");
    expect(bestModelId({ gpu: true, languages: ["en", "hi"] })).toBe("hinglish");
    expect(bestModelId({ gpu: true, languages: ["hi"] })).toBe("turbo");
    expect(bestModelId({ gpu: true })).toBe("turbo");
    expect(bestModelId({ gpu: false, languages: ["hi", "en"] })).toBe("base");
  });
  it("every pair has a trained model", () => {
    for (const p of PAIRS) expect(TRANSCRIPTION_MODELS.some((m) => isTrainedOn(m, p.codes))).toBe(true);
    expect(new Set(LANGUAGES.map((l) => l.code)).size).toBe(LANGUAGES.length);
  });
});
