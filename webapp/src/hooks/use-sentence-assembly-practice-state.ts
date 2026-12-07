import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import { recordPracticeAnswer } from "../lib/practice-stats-storage.ts";
import {
  createSentenceAssemblySession,
  currentSentenceAssemblyExercise,
  prepareNextSentenceAssemblyQuestion,
  sentenceAssemblySessionReducer,
} from "../lib/exercises/sentence-assembly-session.ts";
import type {
  SentenceAssemblyExercise,
  SentenceAssemblyRuntimeQuestion,
} from "../types/sentence-assembly.ts";

/** Keep exercises reference-stable; resetKey can identify the language/part. */
export function useSentenceAssemblyPracticeState(
  exercises: readonly SentenceAssemblyExercise[],
  resetKey?: string
) {
  const initialSession = useMemo(
    () => createSentenceAssemblySession(exercises, resetKey),
    [exercises, resetKey]
  );
  const [storedSession, dispatch] = useReducer(sentenceAssemblySessionReducer, initialSession);
  // Immediately hide old answers on collection changes, without waiting for an effect.
  const session =
    storedSession.sessionId === initialSession.sessionId ? storedSession : initialSession;
  useEffect(() => {
    dispatch({ type: "reset", session: initialSession });
  }, [initialSession]);
  const advancedQuestionRef = useRef<SentenceAssemblyRuntimeQuestion | null>(null);
  const question = session.question;
  const recordedAttemptsRef = useRef(new WeakSet<SentenceAssemblyRuntimeQuestion>());
  useEffect(() => {
    if (!question || !session.result || recordedAttemptsRef.current.has(question)) return;
    // Mark before starting asynchronous storage: effect replay and repeated clicks
    // must not enqueue a second write, even if the first request is still pending.
    recordedAttemptsRef.current.add(question);
    void recordPracticeAnswer(session.result.correct).catch((error) => {
      console.warn("Failed to save practice stats", error);
    });
  }, [question, session.result]);
  const activeQuestionRef = useRef<SentenceAssemblyRuntimeQuestion | null>(null);
  useEffect(() => {
    activeQuestionRef.current = question;
    return () => {
      activeQuestionRef.current = null;
    };
  }, [question]);
  const selectTile = useCallback(
    (tileId: string) => {
      if (question) dispatch({ type: "select", question, tileId });
    },
    [question]
  );
  const returnTile = useCallback(
    (tileId: string) => {
      if (question) dispatch({ type: "return", question, tileId });
    },
    [question]
  );
  const checkAnswer = useCallback(() => {
    if (question) dispatch({ type: "check", question });
  }, [question]);
  const nextQuestion = useCallback(() => {
    if (
      !question ||
      activeQuestionRef.current !== question ||
      !session.result ||
      advancedQuestionRef.current === question
    )
      return;
    advancedQuestionRef.current = question;
    const next = prepareNextSentenceAssemblyQuestion(session);
    if (next) dispatch({ type: "next", question, nextQuestion: next });
  }, [question, session]);

  const selectedIds = new Set(session.selectedTileIds);
  const byId = new Map(question?.tiles.map((tile) => [tile.id, tile]));
  const selectedTiles = session.selectedTileIds.map((id) => byId.get(id)!);
  const exercise = currentSentenceAssemblyExercise(session);
  return {
    question,
    currentIndex: session.currentIndex,
    exerciseCount: session.order.length,
    hasItems: question !== null,
    selectedTileIds: session.selectedTileIds,
    selectedTiles,
    // Keep every bank slot, including selected ones, in its original shuffled position.
    bankSlots:
      question?.tiles.map((tile) => ({ tile, isSelected: selectedIds.has(tile.id) })) ?? [],
    answerText: selectedTiles.map((tile) => tile.text).join(" "),
    hasChecked: session.result !== null,
    isCorrect: session.result?.correct ?? null,
    canCheck: question !== null && session.result === null && selectedTiles.length > 0,
    canNext: question !== null && session.result !== null,
    correctAnswer: session.result ? (exercise?.example ?? null) : null,
    selectTile,
    returnTile,
    checkAnswer,
    nextQuestion,
  };
}
