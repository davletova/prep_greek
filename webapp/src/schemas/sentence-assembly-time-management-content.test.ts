import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { sentenceAssemblyPackageSchema } from "./sentence-assembly.ts";
import {
  canAssembleSentence,
  normalizeSentenceAssemblyText,
  tokenizeSentenceAssemblyText,
} from "../lib/exercises/sentence-assembly-text.ts";
import { buildSentenceAssemblyRuntimeQuestion } from "../lib/exercises/build-sentence-assembly-runtime-question.ts";
import { checkSentenceAssemblyAnswer } from "../lib/exercises/check-sentence-assembly-answer.ts";
import type { SentenceAssemblySense } from "../types/sentence-assembly.ts";

const source = new URL("../../content-source/general-english/", import.meta.url);
const subtopic = "daily_life.time_management";
const directory = `subtopics/${subtopic}/`;
const json = async (path: string): Promise<unknown> =>
  JSON.parse(await readFile(new URL(path, source), "utf8"));
const key = (sense: SentenceAssemblySense) => `${sense.expression}|${sense.sense_key}`;
const senseFields = ({ expression, sense_key, meaning_ru }: SentenceAssemblySense) => ({
  expression,
  sense_key,
  meaning_ru,
});
const contraction =
  /(?:\b\w+n't\b|\b\w+'(?:m|re|ve|ll|d)\b|\b(?:it|he|she|that|there|what|who|where|how)'s\b)/iu;
const parts = async () =>
  Promise.all(
    [1, 2, 3].map(async (part) =>
      sentenceAssemblyPackageSchema.parse(await json(`${directory}parts/${part}.json`))
    )
  );

describe("Time management Sentence Assembly source content", () => {
  it("preserves the approved inventory, unique global IDs and three distinct examples per sense", async () => {
    const inventory = (await json(`${directory}vocabulary.json`)) as {
      subtopic_id: string;
      vocabulary: SentenceAssemblySense[];
    };
    const registry = (await json("registry.json")) as {
      approved_senses: (SentenceAssemblySense & { owning_subtopic_id: string })[];
      exercise_ids: string[];
    };
    expect(inventory.subtopic_id).toBe(subtopic);
    expect(inventory.vocabulary).toHaveLength(18);
    expect(
      registry.approved_senses
        .filter((sense) => sense.owning_subtopic_id === subtopic)
        .map(senseFields)
    ).toEqual(inventory.vocabulary);
    expect(new Set(registry.approved_senses.map(key)).size).toBe(registry.approved_senses.length);
    expect(new Set(registry.exercise_ids).size).toBe(registry.exercise_ids.length);
    const ids = new Set<string>();
    const examples = new Set<string>();
    for (const [index, pack] of (await parts()).entries()) {
      expect(pack.subtopic_id).toBe(subtopic);
      expect(pack.part).toBe(index + 1);
      expect(pack.exercises.map(senseFields)).toEqual(inventory.vocabulary);
      for (const exercise of pack.exercises) {
        expect(ids.has(exercise.id)).toBe(false);
        ids.add(exercise.id);
        expect(exercise.id.startsWith(`sentence_assembly.${subtopic}.`)).toBe(true);
        expect(exercise.id.endsWith(`.p${pack.part}`)).toBe(true);
        expect(registry.exercise_ids.filter((id) => id === exercise.id)).toHaveLength(1);
        const normalized = normalizeSentenceAssemblyText(exercise.example);
        expect(examples.has(normalized), exercise.id).toBe(false);
        examples.add(normalized);
      }
    }
    expect(ids.size).toBe(54);
    for (const other of [
      "daily_life.habits",
      "daily_life.routines",
      "daily_life.morning_evening",
    ]) {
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

  it("validates lengths, distractors, available tiles and every actual runtime answer", async () => {
    for (const pack of await parts()) {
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
        const variants = new Set<string>();
        const { tiles } = buildSentenceAssemblyRuntimeQuestion(exercise);
        for (const answer of [exercise.example, ...exercise.alternative_examples]) {
          expect(answer).not.toMatch(contraction);
          const normalized = normalizeSentenceAssemblyText(answer);
          expect(variants.has(normalized), exercise.id).toBe(false);
          variants.add(normalized);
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

  it("keeps three six-sense batches identical to the merged parts", async () => {
    const batches = await Promise.all(
      [1, 2, 3].map(async (batch) => {
        const result = (await json(`${directory}batches/batch-${batch}.json`)) as {
          packages: unknown[];
        };
        expect(result.packages).toHaveLength(3);
        const packages = result.packages.map((pack) => sentenceAssemblyPackageSchema.parse(pack));
        expect(packages.map((pack) => pack.part)).toEqual([1, 2, 3]);
        for (const pack of packages) {
          expect(pack.subtopic_id).toBe(subtopic);
          expect(pack.exercises).toHaveLength(6);
        }
        return packages;
      })
    );
    for (const pack of await parts()) {
      expect(
        batches.flatMap((batch) =>
          batch.filter((entry) => entry.part === pack.part).flatMap((entry) => entry.exercises)
        )
      ).toEqual(pack.exercises);
    }
  });
});
