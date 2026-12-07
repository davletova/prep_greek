import { StrictMode } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import pilot from "../../content-source/general-english/subtopics/daily_life.habits/parts/1.json";
import { sentenceAssemblyPackageSchema } from "../schemas/sentence-assembly.ts";
import * as runtime from "../lib/exercises/build-sentence-assembly-runtime-question.ts";
import { recordPracticeAnswer } from "../lib/practice-stats-storage.ts";
import { createEmptyPracticeStats } from "../lib/practice-stats.ts";
import * as randomHelpers from "../lib/random.ts";
import { tokenizeSentenceAssemblyText } from "../lib/exercises/sentence-assembly-text.ts";
import type { SentenceAssemblyExercise } from "../types/sentence-assembly.ts";
import { useSentenceAssemblyPracticeState } from "./use-sentence-assembly-practice-state.ts";

vi.mock("../lib/practice-stats-storage.ts", () => ({ recordPracticeAnswer: vi.fn() }));

const exercises = sentenceAssemblyPackageSchema.parse(pilot).exercises;
type PracticeState = ReturnType<typeof useSentenceAssemblyPracticeState>;
const mounted: ReactTestRenderer[] = [];

function mount(
  items: readonly SentenceAssemblyExercise[] = exercises,
  key = "en:habits:1",
  strict = false
) {
  let current!: PracticeState;
  function Probe({
    items,
    resetKey,
  }: {
    items: readonly SentenceAssemblyExercise[];
    resetKey: string;
  }) {
    current = useSentenceAssemblyPracticeState(items, resetKey);
    return null;
  }
  let renderer!: ReactTestRenderer;
  const view = (values: readonly SentenceAssemblyExercise[], resetKey: string) =>
    strict ? (
      <StrictMode>
        <Probe items={values} resetKey={resetKey} />
      </StrictMode>
    ) : (
      <Probe items={values} resetKey={resetKey} />
    );
  act(() => {
    renderer = create(view(items, key));
  });
  mounted.push(renderer);
  return {
    get state() {
      return current;
    },
    update(values: readonly SentenceAssemblyExercise[], resetKey = key) {
      act(() => {
        renderer.update(view(values, resetKey));
      });
    },
  };
}

function fillCanonical(session: ReturnType<typeof mount>) {
  const state = session.state;
  const exercise = exercises.find((item) => item.id === state.question?.id);
  if (!exercise || !state.question) throw new Error("Question is missing");
  const unused = [...state.question.tiles];
  const ids = tokenizeSentenceAssemblyText(exercise.example).map((text) => {
    const index = unused.findIndex((tile) => tile.text === text);
    if (index < 0) throw new Error(`Missing tile ${text}`);
    return unused.splice(index, 1)[0]!.id;
  });
  act(() => {
    for (const id of ids) state.selectTile(id);
  });
  return ids;
}

beforeEach(() => {
  vi.mocked(recordPracticeAnswer).mockReset().mockResolvedValue(createEmptyPracticeStats());
});

afterEach(() => {
  act(() => {
    for (const renderer of mounted.splice(0)) renderer.unmount();
  });
  vi.restoreAllMocks();
});

describe("Sentence Assembly practice state", () => {
  it("initializes once and keeps the bank stable through edits, checks and parent rerenders", () => {
    const builder = vi.spyOn(runtime, "buildSentenceAssemblyRuntimeQuestion");
    const random = vi.spyOn(Math, "random");
    const session = mount();
    const original = session.state.question;
    const calls = random.mock.calls.length;
    const tile = original!.tiles[0]!;
    act(() => {
      session.state.selectTile(tile.id);
    });
    expect(session.state.bankSlots.find((slot) => slot.tile.id === tile.id)?.isSelected).toBe(true);
    act(() => {
      session.state.returnTile(tile.id);
    });
    expect(session.state.bankSlots.every((slot) => !slot.isSelected)).toBe(true);
    fillCanonical(session);
    act(() => {
      session.state.checkAnswer();
    });
    session.update(exercises);
    expect(session.state.question).toBe(original);
    expect(builder).toHaveBeenCalledTimes(1);
    expect(random).toHaveBeenCalledTimes(calls);
    expect(session.state.isCorrect).toBe(true);
  });

  it("appends selected tiles, returns them to their original bank slots and supports repeats", () => {
    const session = mount([exercises.find((item) => item.expression === "get into the habit of")!]);
    const slots = session.state.bankSlots.map((slot) => slot.tile.id);
    const [first, second] = session.state.question!.tiles;
    act(() => {
      session.state.selectTile(first!.id);
      session.state.selectTile(second!.id);
      session.state.selectTile(first!.id);
      session.state.selectTile("missing");
    });
    expect(session.state.selectedTileIds).toEqual([first!.id, second!.id]);
    expect(session.state.answerText).toBe(`${first!.text} ${second!.text}`);
    act(() => {
      session.state.returnTile(first!.id);
      session.state.returnTile("missing");
    });
    expect(session.state.selectedTileIds).toEqual([second!.id]);
    expect(session.state.bankSlots.map((slot) => slot.tile.id)).toEqual(slots);
    act(() => {
      session.state.selectTile(first!.id);
    });
    expect(session.state.selectedTileIds).toEqual([second!.id, first!.id]);

    const repeatedExercise = {
      ...exercises[0]!,
      id: "repeats",
      example: "I try to stick to a routine.",
      distractors: ["on", "sticks"],
    };
    session.update([repeatedExercise]);
    const repeated = session.state.question!.tiles.filter((tile) => tile.text === "to");
    expect(repeated).toHaveLength(2);
    act(() => {
      for (const tile of repeated) session.state.selectTile(tile.id);
    });
    expect(session.state.answerText).toBe("to to");
    expect(new Set(session.state.selectedTileIds).size).toBe(2);
  });

  it("accepts a listed alternative through the same check action", () => {
    const exercise = exercises.find((item) => item.expression === "stick to a routine")!;
    const session = mount([exercise]);
    const available = [...session.state.question!.tiles];
    const ids = tokenizeSentenceAssemblyText(exercise.alternative_examples[0]!).map((text) => {
      const index = available.findIndex((tile) => tile.text === text);
      if (index < 0) throw new Error(`Missing tile ${text}`);
      return available.splice(index, 1)[0]!.id;
    });
    act(() => {
      for (const id of ids) session.state.selectTile(id);
    });
    act(() => {
      session.state.checkAnswer();
    });
    expect(session.state.hasChecked).toBe(true);
    expect(session.state.isCorrect).toBe(true);
    expect(session.state.correctAnswer).toBe(exercise.example);
    expect(recordPracticeAnswer).toHaveBeenCalledExactlyOnceWith(true);
  });

  it("does not check an empty answer or advance before checking", () => {
    const session = mount();
    const original = session.state.question;
    expect(session.state.canCheck).toBe(false);
    expect(session.state.correctAnswer).toBeNull();
    act(() => {
      session.state.checkAnswer();
      session.state.nextQuestion();
    });
    expect(session.state.hasChecked).toBe(false);
    expect(session.state.isCorrect).toBeNull();
    expect(session.state.question).toBe(original);
    expect(session.state.currentIndex).toBe(0);
    expect(recordPracticeAnswer).not.toHaveBeenCalled();
  });

  it("checks incomplete answers and locks editing and repeat checks after an error", () => {
    const session = mount();
    const question = session.state.question!;
    const [first, second] = question.tiles;
    act(() => {
      session.state.selectTile(first!.id);
    });
    expect(session.state.canCheck).toBe(true);
    act(() => {
      session.state.checkAnswer();
      session.state.checkAnswer();
    });
    expect(session.state.isCorrect).toBe(false);
    expect(session.state.correctAnswer).toBe(
      exercises.find((item) => item.id === question.id)!.example
    );
    expect(session.state.canCheck).toBe(false);
    expect(session.state.canNext).toBe(true);
    act(() => {
      session.state.returnTile(first!.id);
      session.state.selectTile(second!.id);
    });
    expect(session.state.selectedTileIds).toEqual([first!.id]);
    expect(recordPracticeAnswer).toHaveBeenCalledExactlyOnceWith(false);
  });

  it("advances once on a double click, clears feedback and ignores handlers from the old attempt", () => {
    const builder = vi.spyOn(runtime, "buildSentenceAssemblyRuntimeQuestion");
    const session = mount();
    fillCanonical(session);
    act(() => {
      session.state.checkAnswer();
    });
    const old = session.state;
    const oldTile = old.question!.tiles[0]!.id;
    const count = builder.mock.calls.length;
    act(() => {
      old.nextQuestion();
      old.nextQuestion();
    });
    expect(builder).toHaveBeenCalledTimes(count + 1);
    expect(session.state.currentIndex).toBe(1);
    expect(session.state.question).not.toBe(old.question);
    expect(session.state.selectedTileIds).toEqual([]);
    expect(session.state.correctAnswer).toBeNull();
    expect(session.state.hasChecked).toBe(false);
    act(() => {
      old.selectTile(oldTile);
      old.checkAnswer();
      old.nextQuestion();
    });
    expect(session.state.selectedTileIds).toEqual([]);
    expect(session.state.currentIndex).toBe(1);
    expect(builder).toHaveBeenCalledTimes(count + 1);
  });

  it("visits every exercise before cycling, and reopens a one-item session as a fresh attempt", () => {
    const session = mount();
    const ids: string[] = [];
    for (let index = 0; index < exercises.length; index++) {
      ids.push(session.state.question!.id);
      fillCanonical(session);
      act(() => {
        session.state.checkAnswer();
      });
      act(() => {
        session.state.nextQuestion();
      });
    }
    expect(new Set(ids).size).toBe(exercises.length);
    expect(session.state.currentIndex).toBe(0);
    expect(session.state.question!.id).toBe(ids[0]);
    const only = [exercises[0]!];
    session.update(only);
    const oldQuestion = session.state.question;
    fillCanonical(session);
    act(() => {
      session.state.checkAnswer();
    });
    act(() => {
      session.state.nextQuestion();
    });
    expect(session.state.question?.id).toBe(oldQuestion?.id);
    expect(session.state.question).not.toBe(oldQuestion);
    expect(session.state.hasChecked).toBe(false);
    expect(session.state.answerText).toBe("");
  });

  it("resets immediately when the part key or exercise collection changes, even with reused exercise IDs", () => {
    const builder = vi.spyOn(runtime, "buildSentenceAssemblyRuntimeQuestion");
    const session = mount();
    fillCanonical(session);
    act(() => {
      session.state.checkAnswer();
    });
    const old = session.state;
    session.update(exercises, "el:other-part");
    expect(session.state.question).not.toBe(old.question);
    expect(session.state.currentIndex).toBe(0);
    expect(session.state.correctAnswer).toBeNull();
    expect(session.state.selectedTiles).toEqual([]);
    session.update([{ ...exercises[0]!, example_ru: "Обновлённое задание" }]);
    expect(session.state.question?.prompt).toBe("Обновлённое задание");
    const builds = builder.mock.calls.length;
    act(() => {
      old.selectTile(old.question!.tiles[0]!.id);
      old.nextQuestion();
    });
    expect(session.state.selectedTiles).toEqual([]);
    expect(builder).toHaveBeenCalledTimes(builds);
  });

  it("creates independent exercise orders for different parts using the shared session shuffler", () => {
    const shuffler = vi
      .spyOn(randomHelpers, "createShuffledIndices")
      .mockReturnValueOnce([0, 1, 2, 3, 4])
      .mockReturnValueOnce([4, 3, 2, 1, 0]);
    const first = mount(exercises, "en:part:1");
    const second = mount(exercises, "en:part:2");
    expect(shuffler).toHaveBeenCalledTimes(2);
    expect(first.state.question?.id).toBe(exercises[0]!.id);
    expect(second.state.question?.id).toBe(exercises[4]!.id);
    fillCanonical(first);
    act(() => {
      first.state.checkAnswer();
    });
    expect(second.state.hasChecked).toBe(false);
    expect(second.state.answerText).toBe("");
    expect(recordPracticeAnswer).toHaveBeenCalledExactlyOnceWith(true);
  });

  it("writes once while saving is pending and counts a later attempt at the same exercise separately", async () => {
    let finish!: (value: ReturnType<typeof createEmptyPracticeStats>) => void;
    vi.mocked(recordPracticeAnswer).mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      })
    );
    const only = [exercises[0]!];
    const session = mount(only, "en:part:1", true);
    fillCanonical(session);
    const check = session.state.checkAnswer;
    act(() => {
      check();
      check();
    });
    session.update(only);
    act(() => {
      check();
    });
    expect(recordPracticeAnswer).toHaveBeenCalledExactlyOnceWith(true);
    act(() => {
      session.state.nextQuestion();
    });
    fillCanonical(session);
    act(() => {
      session.state.checkAnswer();
    });
    expect(recordPracticeAnswer).toHaveBeenCalledTimes(2);
    expect(vi.mocked(recordPracticeAnswer).mock.calls).toEqual([[true], [true]]);
    await act(async () => {
      finish(createEmptyPracticeStats());
    });
    expect(session.state.hasChecked).toBe(true);
    expect(recordPracticeAnswer).toHaveBeenCalledTimes(2);
  });

  it("does not block the next question or retry a possibly applied write when storage rejects", async () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.mocked(recordPracticeAnswer).mockRejectedValueOnce(new Error("Cloud unavailable"));
    const session = mount();
    const tile = session.state.question!.tiles[0]!;
    act(() => {
      session.state.selectTile(tile.id);
    });
    const check = session.state.checkAnswer;
    await act(async () => {
      check();
      check();
    });
    expect(session.state.canNext).toBe(true);
    expect(recordPracticeAnswer).toHaveBeenCalledExactlyOnceWith(false);
    expect(warning).toHaveBeenCalledWith("Failed to save practice stats", expect.any(Error));
    act(() => {
      check();
      session.state.nextQuestion();
    });
    expect(session.state.hasChecked).toBe(false);
    expect(recordPracticeAnswer).toHaveBeenCalledTimes(1);
  });

  it("resets language/part state without losing a pending result or counting abandoned answers", async () => {
    let finish!: (value: ReturnType<typeof createEmptyPracticeStats>) => void;
    vi.mocked(recordPracticeAnswer).mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      })
    );
    const session = mount(exercises, "en:part:1");
    fillCanonical(session);
    act(() => {
      session.state.checkAnswer();
    });
    const old = session.state;
    session.update(exercises, "el:part:1");
    expect(session.state.hasChecked).toBe(false);
    expect(session.state.answerText).toBe("");
    act(() => {
      session.state.selectTile(session.state.question!.tiles[0]!.id);
    });
    session.update(exercises, "en:part:2");
    act(() => {
      old.checkAnswer();
    });
    await act(async () => {
      finish(createEmptyPracticeStats());
    });
    expect(session.state.correctAnswer).toBeNull();
    expect(session.state.answerText).toBe("");
    expect(recordPracticeAnswer).toHaveBeenCalledExactlyOnceWith(true);
  });

  it("handles empty/loading content and StrictMode rerenders without stale selections", () => {
    const session = mount([], "empty", true);
    expect(session.state.hasItems).toBe(false);
    expect(session.state.question).toBeNull();
    expect(session.state.bankSlots).toEqual([]);
    act(() => {
      session.state.selectTile("missing");
      session.state.returnTile("missing");
      session.state.checkAnswer();
      session.state.nextQuestion();
    });
    session.update(exercises);
    const question = session.state.question!;
    act(() => {
      session.state.selectTile(question.tiles[0]!.id);
    });
    session.update(exercises);
    expect(session.state.question).toBe(question);
    expect(session.state.selectedTiles).toHaveLength(1);
    session.update([]);
    expect(session.state.question).toBeNull();
    expect(session.state.selectedTileIds).toEqual([]);
    expect(session.state.correctAnswer).toBeNull();
  });
});
