import { normalizeSentenceAssemblyText } from "./sentence-assembly-text.ts";
import type { ExerciseCheckResult } from "../../types/exercises.ts";
import type {
  SentenceAssemblyExercise,
  SentenceAssemblyTile,
} from "../../types/sentence-assembly.ts";

/** tiles is the original bank for this question, not just the unused tiles. */
export function checkSentenceAssemblyAnswer(
  exercise: SentenceAssemblyExercise,
  tiles: readonly SentenceAssemblyTile[],
  selectedTileIds: readonly string[]
): ExerciseCheckResult {
  if (selectedTileIds.length === 0) return { correct: false };
  const bank = new Map(tiles.map((tile) => [tile.id, tile.text]));
  if (bank.size !== tiles.length) return { correct: false };

  const used = new Set<string>();
  const words: string[] = [];
  for (const id of selectedTileIds) {
    const text = bank.get(id);
    if (text === undefined || used.has(id)) return { correct: false };
    used.add(id);
    words.push(text);
  }
  const answer = normalizeSentenceAssemblyText(words.join(" "));
  if (answer.length === 0) return { correct: false };
  return {
    correct: [exercise.example, ...exercise.alternative_examples].some(
      (expected) => normalizeSentenceAssemblyText(expected) === answer
    ),
  };
}
