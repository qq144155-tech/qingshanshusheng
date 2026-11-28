import { describe, it, expect } from "vitest";
import { countWords, readMinutes } from "../lib/novel-data";

describe("word count", () => {
  it("counts Chinese characters and ignores punctuation", () => {
    expect(countWords("林轩，拔剑！")).toBe(4);
  });
  it("reading time rounds up at 400 per minute", () => {
    expect(readMinutes(401)).toBe(2);
    expect(readMinutes(0)).toBe(1);
  });
});
