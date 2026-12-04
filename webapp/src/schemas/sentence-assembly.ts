import { z } from "zod";
import {
  canAssembleSentence,
  normalizeSentenceAssemblyText,
  tokenizeSentenceAssemblyText,
} from "../lib/exercises/sentence-assembly-text.ts";
import type {
  SentenceAssemblyExercise,
  SentenceAssemblyPackage,
} from "../types/sentence-assembly.ts";

const nonemptyString = z.string().refine((value) => value.trim().length > 0, "Must not be blank");
const wordTile = nonemptyString.regex(
  /^[\p{L}\p{N}]+(?:['\u2018\u2019\u02bc\-\u2010\u2011][\p{L}\p{N}]+)*$/u,
  "Must be a single word, with only internal apostrophes or hyphens"
);

/** Linguistic quality, contractions policy and global registry checks are editorial checks. */
export const sentenceAssemblyExerciseSchema: z.ZodType<SentenceAssemblyExercise> = z
  .strictObject({
    id: nonemptyString,
    expression: nonemptyString,
    sense_key: nonemptyString,
    meaning_ru: nonemptyString,
    example: nonemptyString,
    example_ru: nonemptyString,
    alternative_examples: z.array(nonemptyString),
    distractors: z.array(wordTile).min(2).max(6),
  })
  .superRefine((exercise, context) => {
    const words = tokenizeSentenceAssemblyText(exercise.example);
    if (words.length < 6 || words.length > 14) {
      context.addIssue({ code: "custom", path: ["example"], message: "Expected 6–14 word tokens" });
    }
    const distractors = exercise.distractors.map(normalizeSentenceAssemblyText);
    if (new Set(distractors).size !== distractors.length) {
      context.addIssue({ code: "custom", path: ["distractors"], message: "Duplicate distractors" });
    }
    const tiles = [...words, ...exercise.distractors];
    const variants = new Set([normalizeSentenceAssemblyText(exercise.example)]);
    exercise.alternative_examples.forEach((alternative, index) => {
      const normalized = normalizeSentenceAssemblyText(alternative);
      if (variants.has(normalized)) {
        context.addIssue({
          code: "custom",
          path: ["alternative_examples", index],
          message: "Duplicate answer after normalization",
        });
      }
      variants.add(normalized);
      if (!canAssembleSentence(alternative, tiles)) {
        context.addIssue({
          code: "custom",
          path: ["alternative_examples", index],
          message: "Answer cannot be assembled from the available tiles",
        });
      }
    });
  });

export const sentenceAssemblyPackageSchema: z.ZodType<SentenceAssemblyPackage> = z
  .strictObject({
    subtopic_id: nonemptyString,
    part: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    exercises: z.array(sentenceAssemblyExerciseSchema).min(1),
  })
  .superRefine((pack, context) => {
    const ids = new Set<string>();
    const senses = new Set<string>();
    pack.exercises.forEach((exercise, index) => {
      if (ids.has(exercise.id)) {
        context.addIssue({
          code: "custom",
          path: ["exercises", index, "id"],
          message: "Duplicate exercise ID in package",
        });
      }
      ids.add(exercise.id);
      const sense = JSON.stringify([
        normalizeSentenceAssemblyText(exercise.expression),
        exercise.sense_key,
      ]);
      if (senses.has(sense)) {
        context.addIssue({
          code: "custom",
          path: ["exercises", index],
          message: "Duplicate vocabulary sense in part",
        });
      }
      senses.add(sense);
    });
  });
