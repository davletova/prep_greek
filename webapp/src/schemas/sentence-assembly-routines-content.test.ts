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
const subtopic = "subtopics/daily_life.routines/";
const json = async (path: string): Promise<unknown> =>
  JSON.parse(await readFile(new URL(path, source), "utf8"));
const key = (sense: SentenceAssemblySense) => `${sense.expression}|${sense.sense_key}`;
const contraction =
  /(?:\b\w+n't\b|\b\w+'(?:m|re|ve|ll|d)\b|\b(?:it|he|she|that|there|what|who|where|how)'s\b)/iu;

describe("Routines Sentence Assembly content", () => {
  it("covers all approved senses in each part and validates every runtime answer", async () => {
    const inventory = (await json(`${subtopic}vocabulary.json`)) as {
      vocabulary: SentenceAssemblySense[];
    };
    const registry = (await json("registry.json")) as {
      approved_senses: (SentenceAssemblySense & { owning_subtopic_id: string })[];
      exercise_ids: string[];
    };
    expect(inventory.vocabulary).toHaveLength(14);
    expect(new Set(registry.exercise_ids).size).toBe(registry.exercise_ids.length);
    const approved = new Map(registry.approved_senses.map((sense) => [key(sense), sense]));
    const ids = new Set<string>();
    const examples = new Set<string>();
    const expected = inventory.vocabulary.map(key).sort();
    const packages = [];
    for (const part of [1, 2, 3]) {
      const pack = sentenceAssemblyPackageSchema.parse(await json(`${subtopic}parts/${part}.json`));
      packages.push(pack);
      expect(pack.subtopic_id).toBe("daily_life.routines");
      expect(pack.part).toBe(part);
      expect(pack.exercises.map(key).sort()).toEqual(expected);
      for (const exercise of pack.exercises) {
        expect(ids.has(exercise.id)).toBe(false);
        ids.add(exercise.id);
        expect(exercise.id.startsWith("sentence_assembly.daily_life.routines.")).toBe(true);
        expect(exercise.id.endsWith(`.p${part}`)).toBe(true);
        expect(registry.exercise_ids.filter((id) => id === exercise.id)).toHaveLength(1);
        const sense = approved.get(key(exercise));
        expect(sense?.owning_subtopic_id).toBe(pack.subtopic_id);
        expect(sense?.meaning_ru).toBe(exercise.meaning_ru);
        expect(inventory.vocabulary.find((entry) => key(entry) === key(exercise))?.meaning_ru).toBe(
          exercise.meaning_ru
        );
        const words = tokenizeSentenceAssemblyText(exercise.example);
        expect(words.length).toBeGreaterThanOrEqual(6);
        expect(words.length).toBeLessThanOrEqual(14);
        expect(exercise.example).not.toMatch(contraction);
        const canonical = normalizeSentenceAssemblyText(exercise.example);
        expect(examples.has(canonical)).toBe(false);
        examples.add(canonical);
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
        const variants = new Set<string>();
        const { tiles } = buildSentenceAssemblyRuntimeQuestion(exercise);
        for (const answer of [exercise.example, ...exercise.alternative_examples]) {
          const normalized = normalizeSentenceAssemblyText(answer);
          expect(variants.has(normalized), exercise.id).toBe(false);
          variants.add(normalized);
          expect(answer).not.toMatch(contraction);
          expect(canAssembleSentence(answer, [...words, ...distractors]), exercise.id).toBe(true);
          const available = [...tiles];
          const selected = tokenizeSentenceAssemblyText(answer).map((token) => {
            const index = available.findIndex((tile) => tile.text === token);
            expect(index, `${exercise.id}: ${answer}`).toBeGreaterThanOrEqual(0);
            return available.splice(index, 1)[0]!.id;
          });
          expect(checkSentenceAssemblyAnswer(exercise, tiles, selected).correct).toBe(true);
        }
      }
    }
    expect(ids.size).toBe(42);
    for (const part of [1, 2, 3]) {
      const existing = sentenceAssemblyPackageSchema.parse(
        await json(`subtopics/daily_life.habits/parts/${part}.json`)
      );
      for (const exercise of existing.exercises) expect(ids.has(exercise.id)).toBe(false);
    }
    const batches = await Promise.all(
      [1, 2].map(async (batch) => {
        const result = (await json(`${subtopic}batches/batch-${batch}.json`)) as {
          packages: unknown[];
        };
        return result.packages.map((pack) => sentenceAssemblyPackageSchema.parse(pack));
      })
    );
    for (const pack of packages) {
      const combined = batches.flatMap((batch) =>
        batch.filter((entry) => entry.part === pack.part).flatMap((entry) => entry.exercises)
      );
      expect(combined).toEqual(pack.exercises);
    }
  });
});
