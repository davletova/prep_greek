import { shuffleArray } from "../random.ts";
import { tokenizeSentenceAssemblyText } from "./sentence-assembly-text.ts";
import type {
  SentenceAssemblyExercise,
  SentenceAssemblyRuntimeQuestion,
} from "../../types/sentence-assembly.ts";

/** Call once per question/session, using a schema-validated exercise. */
export function buildSentenceAssemblyRuntimeQuestion(
  exercise: SentenceAssemblyExercise
): SentenceAssemblyRuntimeQuestion {
  const words = [
    ...tokenizeSentenceAssemblyText(exercise.example),
    ...exercise.distractors.flatMap(tokenizeSentenceAssemblyText),
  ];
  const tiles = words.map((text, index) => ({
    id: `${exercise.id}:tile:${index}`,
    text,
  }));

  return {
    id: exercise.id,
    prompt: exercise.example_ru,
    tiles: shuffleArray(tiles),
  };
}
