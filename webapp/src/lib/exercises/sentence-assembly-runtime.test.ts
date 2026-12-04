import { afterEach, describe, expect, it, vi } from "vitest";
import { buildSentenceAssemblyRuntimeQuestion } from "./build-sentence-assembly-runtime-question.ts";
import { checkSentenceAssemblyAnswer } from "./check-sentence-assembly-answer.ts";
import { tokenizeSentenceAssemblyText } from "./sentence-assembly-text.ts";
import type {
  SentenceAssemblyExercise,
  SentenceAssemblyTile,
} from "../../types/sentence-assembly.ts";

const exercise: SentenceAssemblyExercise = {
  id: "assembly.test.p1",
  expression: "stick to a routine",
  sense_key: "maintain_regular_pattern",
  meaning_ru: "придерживаться привычного распорядка",
  example: "Every day, I try to stick to a routine.",
  example_ru: "Каждый день я стараюсь придерживаться привычного распорядка.",
  alternative_examples: ["I try to stick to a routine every day."],
  distractors: ["on", "sticks"],
};

function select(tiles: readonly SentenceAssemblyTile[], answer: string): string[] {
  const unused = [...tiles];
  return tokenizeSentenceAssemblyText(answer).map((text) => {
    const index = unused.findIndex((tile) => tile.text === text);
    const tile = unused.splice(index, 1)[0];
    if (index < 0 || !tile) throw new Error(`Missing tile: ${text}`);
    return tile.id;
  });
}

afterEach(() => vi.restoreAllMocks());

describe("Sentence Assembly runtime question", () => {
  it("creates a shuffled bank without mutating content or leaking answers", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const before = structuredClone(exercise);
    const question = buildSentenceAssemblyRuntimeQuestion(exercise);
    const words = [...tokenizeSentenceAssemblyText(exercise.example), ...exercise.distractors];
    expect(question).toEqual({
      id: exercise.id,
      prompt: exercise.example_ru,
      tiles: expect.any(Array),
    });
    expect(question.tiles.map((tile) => tile.text).sort()).toEqual([...words].sort());
    expect(question.tiles.map((tile) => tile.text)).not.toEqual(words);
    expect(new Set(question.tiles.map((tile) => tile.id)).size).toBe(words.length);
    for (const tile of question.tiles) expect(Object.keys(tile).sort()).toEqual(["id", "text"]);
    expect(exercise).toEqual(before);
  });

  it("keeps repeated words distinct and tile identities stable across builds", () => {
    const first = buildSentenceAssemblyRuntimeQuestion(exercise);
    const second = buildSentenceAssemblyRuntimeQuestion(exercise);
    expect(first.tiles.filter((tile) => tile.text === "to")).toHaveLength(2);
    const sort = (tiles: SentenceAssemblyTile[]) =>
      [...tiles].sort((a, b) => a.id.localeCompare(b.id));
    expect(sort(first.tiles)).toEqual(sort(second.tiles));
    const other = buildSentenceAssemblyRuntimeQuestion({ ...exercise, id: "another-exercise" });
    expect(
      other.tiles.some((tile) => first.tiles.some((previous) => previous.id === tile.id))
    ).toBe(false);
  });
});

describe("Sentence Assembly answer checking", () => {
  it("accepts canonical and listed alternative sequences, leaving distractors unused", () => {
    const { tiles } = buildSentenceAssemblyRuntimeQuestion(exercise);
    for (const answer of [exercise.example, ...exercise.alternative_examples]) {
      expect(checkSentenceAssemblyAnswer(exercise, tiles, select(tiles, answer))).toEqual({
        correct: true,
      });
    }
  });

  it("allows equal-text tiles to exchange places but never reuses a tile ID", () => {
    const { tiles } = buildSentenceAssemblyRuntimeQuestion(exercise);
    const selected = select(tiles, exercise.example);
    const positions = selected
      .map((id, index) => (tiles.find((tile) => tile.id === id)?.text === "to" ? index : -1))
      .filter((index) => index >= 0);
    const [a, b] = positions as [number, number];
    [selected[a], selected[b]] = [selected[b]!, selected[a]!];
    expect(checkSentenceAssemblyAnswer(exercise, tiles, selected).correct).toBe(true);
    selected[b] = selected[a]!;
    expect(checkSentenceAssemblyAnswer(exercise, tiles, selected).correct).toBe(false);
  });

  it("rejects empty, incomplete, wrong-order and distractor-containing answers", () => {
    const { tiles } = buildSentenceAssemblyRuntimeQuestion(exercise);
    const correct = select(tiles, exercise.example);
    const distractor = tiles.find((tile) => tile.text === "on")!;
    const before = structuredClone(tiles);
    for (const ids of [[], correct.slice(1), [...correct].reverse(), [...correct, distractor.id]]) {
      expect(checkSentenceAssemblyAnswer(exercise, tiles, ids).correct).toBe(false);
    }
    expect(tiles).toEqual(before);
  });

  it("rejects unknown, stale or duplicate bank IDs", () => {
    const { tiles } = buildSentenceAssemblyRuntimeQuestion(exercise);
    const correct = select(tiles, exercise.example);
    expect(checkSentenceAssemblyAnswer(exercise, tiles, ["missing", ...correct]).correct).toBe(
      false
    );
    const old = buildSentenceAssemblyRuntimeQuestion({ ...exercise, id: "old-exercise" });
    expect(
      checkSentenceAssemblyAnswer(exercise, tiles, select(old.tiles, exercise.example)).correct
    ).toBe(false);
    expect(checkSentenceAssemblyAnswer(exercise, [...tiles, tiles[0]!], correct).correct).toBe(
      false
    );
  });

  it("ignores case and ordinary punctuation", () => {
    const content = { ...exercise, example: "EVERY DAY — I TRY TO STICK TO A ROUTINE!" };
    const { tiles } = buildSentenceAssemblyRuntimeQuestion(content);
    expect(
      checkSentenceAssemblyAnswer(content, tiles, select(tiles, exercise.example)).correct
    ).toBe(true);
  });

  it("preserves meaningful word boundaries and internal apostrophes and hyphens", () => {
    const content = {
      ...exercise,
      example: "Someone’s self‑discipline makes every day much easier.",
      alternative_examples: [],
    };
    const { tiles } = buildSentenceAssemblyRuntimeQuestion(content);
    const ids = select(tiles, content.example);
    expect(checkSentenceAssemblyAnswer(content, tiles, ids).correct).toBe(true);
    const changed = tiles.map((tile) => ({
      ...tile,
      text: tile.text === "someone's" ? "someones" : tile.text,
    }));
    expect(checkSentenceAssemblyAnswer(content, changed, ids).correct).toBe(false);
    const split = tiles.map((tile) => ({
      ...tile,
      text: tile.text === "self-discipline" ? "self discipline" : tile.text,
    }));
    expect(checkSentenceAssemblyAnswer(content, split, ids).correct).toBe(false);
  });

  it("does not depend on English words", () => {
    const content = {
      ...exercise,
      example: "Κάθε μέρα προσπαθώ να κρατώ μια σταθερή ρουτίνα.",
      alternative_examples: [],
      distractors: ["στο", "κρατά"],
    };
    const { tiles } = buildSentenceAssemblyRuntimeQuestion(content);
    expect(
      checkSentenceAssemblyAnswer(content, tiles, select(tiles, content.example)).correct
    ).toBe(true);
  });
});
