import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import {
  canAssembleSentence,
  normalizeSentenceAssemblyText,
  tokenizeSentenceAssemblyText,
} from "../lib/exercises/sentence-assembly-text.ts";
import { buildSentenceAssemblyRuntimeQuestion } from "../lib/exercises/build-sentence-assembly-runtime-question.ts";
import { checkSentenceAssemblyAnswer } from "../lib/exercises/check-sentence-assembly-answer.ts";
import type { SentenceAssemblySense } from "../types/sentence-assembly.ts";
import { sentenceAssemblyPackageSchema } from "./sentence-assembly.ts";

const source = new URL("../../content-source/general-english/", import.meta.url);
const subtopicId = "daily_life.morning_evening";
const directory = `subtopics/${subtopicId}/`;
const json = async (path: string): Promise<unknown> =>
  JSON.parse(await readFile(new URL(path, source), "utf8"));
const key = (sense: SentenceAssemblySense) => `${sense.expression}|${sense.sense_key}`;
const contraction =
  /(?:\b\w+n't\b|\b\w+'(?:m|re|ve|ll|d)\b|\b(?:it|he|she|that|there|what|who|where|how)'s\b)/iu;

async function loadParts() {
  return Promise.all(
    [1, 2, 3].map(async (part) =>
      sentenceAssemblyPackageSchema.parse(await json(`${directory}parts/${part}.json`))
    )
  );
}

describe("Morning and evening Sentence Assembly source content", () => {
  it("has the same 16 approved senses per part and globally unique registered IDs", async () => {
    const inventory = (await json(`${directory}vocabulary.json`)) as {
      subtopic_id: string;
      vocabulary: SentenceAssemblySense[];
    };
    const registry = (await json("registry.json")) as {
      approved_senses: (SentenceAssemblySense & { owning_subtopic_id: string })[];
      exercise_ids: string[];
    };
    expect(inventory.subtopic_id).toBe(subtopicId);
    expect(inventory.vocabulary).toHaveLength(16);
    expect(new Set(registry.approved_senses.map(key)).size).toBe(registry.approved_senses.length);
    expect(new Set(registry.exercise_ids).size).toBe(registry.exercise_ids.length);
    const approved = registry.approved_senses
      .filter((sense) => sense.owning_subtopic_id === subtopicId)
      .map(({ expression, sense_key, meaning_ru }) => ({ expression, sense_key, meaning_ru }));
    expect(approved).toEqual(inventory.vocabulary);
    const ids = new Set<string>();
    const examples = new Set<string>();
    for (const [index, pack] of (await loadParts()).entries()) {
      expect(pack.subtopic_id).toBe(subtopicId);
      expect(pack.part).toBe(index + 1);
      expect(
        pack.exercises.map(({ expression, sense_key, meaning_ru }) => ({
          expression,
          sense_key,
          meaning_ru,
        }))
      ).toEqual(inventory.vocabulary);
      for (const exercise of pack.exercises) {
        expect(ids.has(exercise.id)).toBe(false);
        ids.add(exercise.id);
        expect(exercise.id.startsWith(`sentence_assembly.${subtopicId}.`)).toBe(true);
        expect(exercise.id.endsWith(`.p${pack.part}`)).toBe(true);
        expect(registry.exercise_ids.filter((id) => id === exercise.id)).toHaveLength(1);
        const normalized = normalizeSentenceAssemblyText(exercise.example);
        expect(examples.has(normalized), exercise.id).toBe(false);
        examples.add(normalized);
      }
    }
    expect(ids.size).toBe(48);
    for (const other of ["daily_life.habits", "daily_life.routines"]) {
      for (const part of [1, 2, 3]) {
        const pack = sentenceAssemblyPackageSchema.parse(
          await json(`subtopics/${other}/parts/${part}.json`)
        );
        for (const exercise of pack.exercises) {
          expect(ids.has(exercise.id)).toBe(false);
          expect(examples.has(normalizeSentenceAssemblyText(exercise.example))).toBe(false);
        }
      }
    }
  });

  it("checks sentence lengths, distractors, alternatives and actual runtime answers", async () => {
    for (const pack of await loadParts()) {
      for (const exercise of pack.exercises) {
        const words = tokenizeSentenceAssemblyText(exercise.example);
        expect(words.length, exercise.id).toBeGreaterThanOrEqual(6);
        expect(words.length, exercise.id).toBeLessThanOrEqual(14);
        expect(exercise.distractors.length).toBeGreaterThanOrEqual(2);
        expect(exercise.distractors.length).toBeLessThanOrEqual(6);
        const distractors = exercise.distractors.map(normalizeSentenceAssemblyText);
        expect(new Set(distractors).size).toBe(distractors.length);
        for (const distractor of exercise.distractors) {
          expect(distractor).toMatch(/^[a-z]+(?:['-][a-z]+)*$/iu);
          expect(distractor).not.toMatch(contraction);
          expect(tokenizeSentenceAssemblyText(distractor)).toHaveLength(1);
          expect(words, exercise.id).not.toContain(normalizeSentenceAssemblyText(distractor));
        }
        const seen = new Set<string>();
        const { tiles } = buildSentenceAssemblyRuntimeQuestion(exercise);
        for (const answer of [exercise.example, ...exercise.alternative_examples]) {
          expect(answer).not.toMatch(contraction);
          const normalized = normalizeSentenceAssemblyText(answer);
          expect(seen.has(normalized), exercise.id).toBe(false);
          seen.add(normalized);
          expect(canAssembleSentence(answer, [...words, ...distractors]), exercise.id).toBe(true);
          const remaining = [...tiles];
          const selected = tokenizeSentenceAssemblyText(answer).map((token) => {
            const index = remaining.findIndex((tile) => tile.text === token);
            expect(index, `${exercise.id}: ${answer}`).toBeGreaterThanOrEqual(0);
            return remaining.splice(index, 1)[0]!.id;
          });
          expect(checkSentenceAssemblyAnswer(exercise, tiles, selected).correct).toBe(true);
        }
      }
    }
  });

  it("keeps both eight-sense generation batches identical to the merged parts", async () => {
    const batches = await Promise.all(
      [1, 2].map(async (batch) => {
        const result = (await json(`${directory}batches/batch-${batch}.json`)) as {
          packages: unknown[];
        };
        expect(result.packages).toHaveLength(3);
        const packages = result.packages.map((pack) => sentenceAssemblyPackageSchema.parse(pack));
        for (const pack of packages) {
          expect(pack.subtopic_id).toBe(subtopicId);
          expect(pack.exercises).toHaveLength(8);
        }
        return packages;
      })
    );
    for (const pack of await loadParts()) {
      expect(
        batches.flatMap((batch) =>
          batch.filter((entry) => entry.part === pack.part).flatMap((entry) => entry.exercises)
        )
      ).toEqual(pack.exercises);
    }
  });
});
