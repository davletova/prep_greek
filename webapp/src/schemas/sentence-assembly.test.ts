import { describe, expect, it } from "vitest";
import {
  sentenceAssemblyExerciseSchema,
  sentenceAssemblyPackageSchema,
} from "./sentence-assembly.ts";
import type { SentenceAssemblyExercise } from "../types/sentence-assembly.ts";

const exercise: SentenceAssemblyExercise = {
  id: "assembly.test.p1",
  expression: "stick to a routine",
  sense_key: "maintain_regular_pattern",
  meaning_ru: "придерживаться привычного распорядка",
  example: "Every day, I try to stick to a routine.",
  example_ru: "Каждый день я стараюсь придерживаться привычного распорядка.",
  alternative_examples: ["I try to stick to a routine every day."],
  distractors: ["on", "sticks"],
};
const pack = { subtopic_id: "daily_life.habits", part: 1, exercises: [exercise] };

describe("Sentence Assembly schemas", () => {
  it("preserves exactly the eight source fields and accepts a partial package", () => {
    expect(sentenceAssemblyExerciseSchema.parse(exercise)).toEqual(exercise);
    expect(sentenceAssemblyPackageSchema.parse(pack)).toEqual(pack);
  });

  it.each(["type", "part", "level", "prompt"])("rejects an extra exercise field: %s", (field) => {
    expect(
      sentenceAssemblyExerciseSchema.safeParse({ ...exercise, [field]: "extra" }).success
    ).toBe(false);
  });

  it.each(Object.keys(exercise))("rejects a missing required field: %s", (field) => {
    const incomplete: Record<string, unknown> = { ...exercise };
    delete incomplete[field];
    expect(sentenceAssemblyExerciseSchema.safeParse(incomplete).success).toBe(false);
  });

  it.each(["id", "expression", "sense_key", "meaning_ru", "example_ru"])(
    "rejects blank %s",
    (field) => {
      expect(
        sentenceAssemblyExerciseSchema.safeParse({ ...exercise, [field]: " \n " }).success
      ).toBe(false);
    }
  );

  it("rejects short, long and punctuation-only canonical answers", () => {
    for (const example of ["I walk home.", "word ".repeat(15), "... !!!"]) {
      expect(sentenceAssemblyExerciseSchema.safeParse({ ...exercise, example }).success).toBe(
        false
      );
    }
  });

  it("requires 2–6 distractors, each a single word", () => {
    for (const distractors of [
      [],
      ["on"],
      ["a", "b", "c", "d", "e", "f", "g"],
      ["on", "two words"],
      ["on", "!"],
      ["on", "sticks."],
    ]) {
      expect(sentenceAssemblyExerciseSchema.safeParse({ ...exercise, distractors }).success).toBe(
        false
      );
    }
  });

  it("rejects distractor duplicates after normalization", () => {
    expect(
      sentenceAssemblyExerciseSchema.safeParse({ ...exercise, distractors: ["On", "on"] }).success
    ).toBe(false);
  });

  it("allows an extra correct-word occurrence as a deliberate repetition distractor", () => {
    expect(
      sentenceAssemblyExerciseSchema.safeParse({ ...exercise, distractors: ["to", "sticks"] })
        .success
    ).toBe(true);
  });

  it("allows no alternatives but rejects blank or duplicate alternatives", () => {
    expect(
      sentenceAssemblyExerciseSchema.safeParse({ ...exercise, alternative_examples: [] }).success
    ).toBe(true);
    for (const alternative_examples of [
      [" "],
      [exercise.example.toUpperCase()],
      [exercise.alternative_examples[0], "I try to stick to a routine every day!"],
    ]) {
      expect(
        sentenceAssemblyExerciseSchema.safeParse({ ...exercise, alternative_examples }).success
      ).toBe(false);
    }
  });

  it("rejects alternatives with unavailable words or excessive repeated words", () => {
    for (const alternative of [
      "I try to stick to a routine each day.",
      "I try to stick to to a routine every day.",
    ]) {
      expect(
        sentenceAssemblyExerciseSchema.safeParse({
          ...exercise,
          alternative_examples: [alternative],
        }).success
      ).toBe(false);
    }
  });

  it("accepts a constructible alternative using a distractor", () => {
    const variant = {
      ...exercise,
      example: "I check that drawer out of habit.",
      distractors: ["still", "checking"],
      alternative_examples: ["I still check that drawer out of habit."],
    };
    expect(sentenceAssemblyExerciseSchema.safeParse(variant).success).toBe(true);
  });

  it("supports word-internal typographic apostrophes and hyphens", () => {
    expect(
      sentenceAssemblyExerciseSchema.safeParse({
        ...exercise,
        distractors: ["someone’s", "self‑discipline"],
      }).success
    ).toBe(true);
  });

  it("rejects invalid part numbers, blank subtopics, empty packages and extra package fields", () => {
    for (const invalid of [
      { ...pack, part: 0 },
      { ...pack, part: 4 },
      { ...pack, part: "1" },
      { ...pack, subtopic_id: " " },
      { ...pack, exercises: [] },
      { ...pack, title: "extra" },
    ]) {
      expect(sentenceAssemblyPackageSchema.safeParse(invalid).success).toBe(false);
    }
  });

  it("rejects duplicate IDs and duplicate senses within a part", () => {
    expect(
      sentenceAssemblyPackageSchema.safeParse({
        ...pack,
        exercises: [exercise, { ...exercise, expression: "another", sense_key: "other" }],
      }).success
    ).toBe(false);
    expect(
      sentenceAssemblyPackageSchema.safeParse({
        ...pack,
        exercises: [exercise, { ...exercise, id: "another-id" }],
      }).success
    ).toBe(false);
  });
});
