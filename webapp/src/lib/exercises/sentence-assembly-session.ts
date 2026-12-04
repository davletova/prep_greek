import { createShuffledIndices } from "../random.ts";
import { buildSentenceAssemblyRuntimeQuestion } from "./build-sentence-assembly-runtime-question.ts";
import { checkSentenceAssemblyAnswer } from "./check-sentence-assembly-answer.ts";
import type { ExerciseCheckResult } from "../../types/exercises.ts";
import type {
  SentenceAssemblyExercise,
  SentenceAssemblyRuntimeQuestion,
} from "../../types/sentence-assembly.ts";

export interface SentenceAssemblySession {
  sessionId: symbol;
  exercises: readonly SentenceAssemblyExercise[];
  order: readonly number[];
  currentIndex: number;
  question: SentenceAssemblyRuntimeQuestion | null;
  selectedTileIds: readonly string[];
  result: ExerciseCheckResult | null;
}

type AttemptAction = { question: SentenceAssemblyRuntimeQuestion } & (
  | { type: "select"; tileId: string }
  | { type: "return"; tileId: string }
  | { type: "check" }
  | { type: "next"; nextQuestion: SentenceAssemblyRuntimeQuestion }
);
export type SentenceAssemblySessionAction =
  | AttemptAction
  | { type: "reset"; session: SentenceAssemblySession };

export function currentSentenceAssemblyExercise(
  session: SentenceAssemblySession
): SentenceAssemblyExercise | null {
  const index = session.order[session.currentIndex];
  return index === undefined ? null : (session.exercises[index] ?? null);
}

/** Preparation may shuffle; the reducer itself never invokes random code. */
export function createSentenceAssemblySession(
  exercises: readonly SentenceAssemblyExercise[],
  resetKey?: string
): SentenceAssemblySession {
  const order = createShuffledIndices(exercises.length);
  const first = order[0];
  const exercise = first === undefined ? null : exercises[first];
  return {
    sessionId: Symbol(resetKey ?? "sentence-assembly-session"),
    exercises,
    order,
    currentIndex: 0,
    question: exercise ? buildSentenceAssemblyRuntimeQuestion(exercise) : null,
    selectedTileIds: [],
    result: null,
  };
}

/** Called once by the guarded next handler, not during rendering or reduction. */
export function prepareNextSentenceAssemblyQuestion(
  session: SentenceAssemblySession
): SentenceAssemblyRuntimeQuestion | null {
  if (!session.result || session.order.length === 0) return null;
  const nextIndex = session.order[(session.currentIndex + 1) % session.order.length];
  const exercise = nextIndex === undefined ? null : session.exercises[nextIndex];
  return exercise ? buildSentenceAssemblyRuntimeQuestion(exercise) : null;
}

export function sentenceAssemblySessionReducer(
  session: SentenceAssemblySession,
  action: SentenceAssemblySessionAction
): SentenceAssemblySession {
  if (action.type === "reset")
    return session.sessionId === action.session.sessionId ? session : action.session;
  // Reference identity also distinguishes repeated attempts at the same exercise.
  if (session.question !== action.question) return session;
  const exercise = currentSentenceAssemblyExercise(session);
  if (!exercise) return session;

  if (action.type === "next") {
    if (!session.result || session.order.length === 0 || action.nextQuestion === session.question)
      return session;
    const currentIndex = (session.currentIndex + 1) % session.order.length;
    const expectedExerciseIndex = session.order[currentIndex];
    if (
      expectedExerciseIndex === undefined ||
      action.nextQuestion.id !== session.exercises[expectedExerciseIndex]?.id
    )
      return session;
    return {
      ...session,
      currentIndex,
      question: action.nextQuestion,
      selectedTileIds: [],
      result: null,
    };
  }
  if (session.result) return session;
  if (action.type === "select") {
    if (
      session.selectedTileIds.includes(action.tileId) ||
      !session.question.tiles.some((tile) => tile.id === action.tileId)
    )
      return session;
    return { ...session, selectedTileIds: [...session.selectedTileIds, action.tileId] };
  }
  if (action.type === "return") {
    if (!session.selectedTileIds.includes(action.tileId)) return session;
    return {
      ...session,
      selectedTileIds: session.selectedTileIds.filter((id) => id !== action.tileId),
    };
  }
  if (session.selectedTileIds.length === 0) return session;
  return {
    ...session,
    result: checkSentenceAssemblyAnswer(exercise, session.question.tiles, session.selectedTileIds),
  };
}
