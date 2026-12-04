import { describe, expect, it } from "vitest";
import {
  normalizeSentenceAssemblyText,
  tokenizeSentenceAssemblyText,
} from "./sentence-assembly-text.ts";

describe("Sentence Assembly text normalization", () => {
  it("ignores case, whitespace and sentence punctuation without merging words", () => {
    expect(normalizeSentenceAssemblyText("  OUT of habit,\nI check that drawer! ")).toBe(
      "out of habit i check that drawer"
    );
    expect(tokenizeSentenceAssemblyText("one,two—three")).toEqual(["one", "two", "three"]);
  });

  it("preserves internal apostrophes and hyphens and normalizes typographic variants", () => {
    expect(tokenizeSentenceAssemblyText("‘Someone’s’ self‑discipline is well‐known.")).toEqual([
      "someone's",
      "self-discipline",
      "is",
      "well-known",
    ]);
    expect(normalizeSentenceAssemblyText("someone's")).not.toBe(
      normalizeSentenceAssemblyText("someones")
    );
    expect(normalizeSentenceAssemblyText("well-known")).not.toBe(
      normalizeSentenceAssemblyText("well known")
    );
  });

  it("keeps repeated words as independent occurrences", () => {
    expect(tokenizeSentenceAssemblyText("I try to stick to a routine.")).toEqual([
      "i",
      "try",
      "to",
      "stick",
      "to",
      "a",
      "routine",
    ]);
  });
});
