import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  canAssembleSentence,
  normalizeSentenceAssemblyText,
  tokenizeSentenceAssemblyText,
} from "../lib/exercises/sentence-assembly-text.ts";

import { sentenceAssemblyPackageSchema } from "./sentence-assembly.ts";
import { buildSentenceAssemblyRuntimeQuestion } from "../lib/exercises/build-sentence-assembly-runtime-question.ts";
import { checkSentenceAssemblyAnswer } from "../lib/exercises/check-sentence-assembly-answer.ts";
import type { SentenceAssemblySense as Sense } from "../types/sentence-assembly.ts";

const source = new URL("../../content-source/general-english/", import.meta.url);
async function json<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(fileURLToPath(new URL(path, source)), "utf8")) as T;
}
const identity = (sense: Sense) => `${sense.expression}|${sense.sense_key}`;
const senseFields = ({ expression, sense_key, meaning_ru }: Sense) => ({
  expression,
  sense_key,
  meaning_ru,
});

// Possessives may contain apostrophes; common contractions may not.
const contraction =
  /(?:\b\w+n't\b|\b\w+'(?:m|re|ve|ll|d)\b|\b(?:it|he|she|that|there|what|who|where|how)'s\b)/iu;

describe("Sentence Assembly pilot content", () => {
  it("has exact schemas, approved senses, valid lengths and constructible alternatives", async () => {
    const registry = await json<{
      approved_senses: (Sense & { owning_subtopic_id: string })[];
      exercise_ids: string[];
    }>("registry.json");
    const inventory = await json<{ vocabulary: Sense[] }>(
      "subtopics/daily_life.habits/vocabulary.json"
    );
    const seenIds = new Set<string>();
    const seenExamples = new Set<string>();
    const partIdentities: string[][] = [];
    const examplesBySense = new Map<string, Set<string>>();
    const approved = new Map(registry.approved_senses.map((sense) => [identity(sense), sense]));
    const pilot = [
      "habit",
      "get into the habit of",
      "stick to a routine",
      "break a habit",
      "out of habit",
    ];
    const expectedIdentities = inventory.vocabulary
      .filter((sense) => pilot.includes(sense.expression))
      .map(identity)
      .sort();
    expect(expectedIdentities).toHaveLength(5);

    for (const part of [1, 2, 3]) {
      const pack = sentenceAssemblyPackageSchema.parse(
        await json<unknown>(`subtopics/daily_life.habits/parts/${part}.json`)
      );
      expect(Object.keys(pack).sort()).toEqual(["exercises", "part", "subtopic_id"]);
      expect(pack.subtopic_id).toBe("daily_life.habits");
      expect(pack.part).toBe(part);
      expect(pack.exercises).toHaveLength(5);
      partIdentities.push(pack.exercises.map(identity).sort());
      for (const exercise of pack.exercises) {
        expect(Object.keys(exercise).sort()).toEqual([
          "alternative_examples",
          "distractors",
          "example",
          "example_ru",
          "expression",
          "id",
          "meaning_ru",
          "sense_key",
        ]);
        for (const field of [
          exercise.id,
          exercise.expression,
          exercise.sense_key,
          exercise.meaning_ru,
          exercise.example,
          exercise.example_ru,
        ]) {
          expect(typeof field).toBe("string");
          expect(field.trim().length).toBeGreaterThan(0);
        }
        expect(seenIds.has(exercise.id)).toBe(false);
        expect(exercise.id.startsWith(`sentence_assembly.${pack.subtopic_id}.`)).toBe(true);
        expect(exercise.id.endsWith(`.p${part}`)).toBe(true);
        seenIds.add(exercise.id);
        const registered = approved.get(identity(exercise));
        expect(registered?.owning_subtopic_id).toBe(pack.subtopic_id);
        expect(senseFields(exercise)).toEqual(registered && senseFields(registered));
        expect(registry.exercise_ids.filter((id) => id === exercise.id)).toHaveLength(1);
        const words = tokenizeSentenceAssemblyText(exercise.example);
        expect(words.length).toBeGreaterThanOrEqual(6);
        expect(words.length).toBeLessThanOrEqual(14);
        expect(exercise.example).not.toMatch(contraction);
        expect(exercise.distractors.length).toBeGreaterThanOrEqual(2);
        expect(exercise.distractors.length).toBeLessThanOrEqual(6);
        const distractors = exercise.distractors.map(normalizeSentenceAssemblyText);
        expect(new Set(distractors).size).toBe(distractors.length);
        for (const distractor of exercise.distractors) {
          expect(distractor).toMatch(/^[a-z]+(?:['-][a-z]+)*$/iu);
          expect(distractor).not.toMatch(contraction);
          expect(tokenizeSentenceAssemblyText(distractor)).toHaveLength(1);
          expect(words).not.toContain(normalizeSentenceAssemblyText(distractor));
        }
        const canonical = normalizeSentenceAssemblyText(exercise.example);
        expect(seenExamples.has(canonical)).toBe(false);
        seenExamples.add(canonical);
        const variants = new Set([canonical]);
        const tiles = [...words, ...distractors];
        for (const alternative of exercise.alternative_examples) {
          expect(typeof alternative).toBe("string");
          expect(alternative.trim().length).toBeGreaterThan(0);
          expect(alternative).not.toMatch(contraction);
          const normalized = normalizeSentenceAssemblyText(alternative);
          expect(variants.has(normalized), exercise.id).toBe(false);
          variants.add(normalized);
          expect(canAssembleSentence(alternative, tiles), `${exercise.id}: ${alternative}`).toBe(
            true
          );
        }
        const examples = examplesBySense.get(identity(exercise)) ?? new Set<string>();
        examples.add(canonical);
        examplesBySense.set(identity(exercise), examples);
      }
    }
    for (const identities of partIdentities) expect(identities).toEqual(expectedIdentities);
    expect(seenIds.size).toBe(15);
    for (const examples of examplesBySense.values()) expect(examples.size).toBe(3);
    expect(inventory.vocabulary).toHaveLength(18);
    expect(new Set(registry.exercise_ids).size).toBe(registry.exercise_ids.length);
  });

  it("accepts all pilot answers through the runtime tile-ID checker", async () => {
    for (const part of [1, 2, 3]) {
      const pack = sentenceAssemblyPackageSchema.parse(
        await json<unknown>(`subtopics/daily_life.habits/parts/${part}.json`)
      );
      for (const exercise of pack.exercises) {
        const { tiles } = buildSentenceAssemblyRuntimeQuestion(exercise);
        for (const answer of [exercise.example, ...exercise.alternative_examples]) {
          const available = [...tiles];
          const selectedIds = tokenizeSentenceAssemblyText(answer).map((text) => {
            const index = available.findIndex((tile) => tile.text === text);
            expect(index, `${exercise.id}: ${text}`).toBeGreaterThanOrEqual(0);
            return available.splice(index, 1)[0]!.id;
          });
          expect(
            checkSentenceAssemblyAnswer(exercise, tiles, selectedIds).correct,
            exercise.id
          ).toBe(true);
        }
      }
    }
  });

  it("does not reuse a duplicate word tile beyond its available count", () => {
    expect(canAssembleSentence("to stick to a routine", ["to", "stick", "a", "routine"])).toBe(
      false
    );
    expect(
      canAssembleSentence("to stick to a routine", ["to", "stick", "to", "a", "routine"])
    ).toBe(true);
  });
});
