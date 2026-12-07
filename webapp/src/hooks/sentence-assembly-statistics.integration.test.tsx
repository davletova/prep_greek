import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LanguageProvider from "../app/language-provider.tsx";
import { useLanguage } from "../app/language-context.ts";
import { useSentenceAssemblyPracticeState } from "./use-sentence-assembly-practice-state.ts";
import { loadPracticeStats, recordPracticeAnswer } from "../lib/practice-stats-storage.ts";
import { summarizePracticeStats } from "../lib/practice-stats.ts";
import { tokenizeSentenceAssemblyText } from "../lib/exercises/sentence-assembly-text.ts";
import { sentenceAssemblyPackageSchema } from "../schemas/sentence-assembly.ts";
import pilot from "../../content-source/general-english/subtopics/daily_life.habits/parts/1.json";
import type { LanguageId } from "../types/language.ts";

const storage = vi.hoisted(() => ({
  values: new Map<string, string>(),
  setItem: vi.fn(async (key: string, value: string) => {
    storage.values.set(key, value);
  }),
}));
vi.mock("../lib/app-storage.ts", () => ({
  getStorageItem: async (key: string) => storage.values.get(key) ?? null,
  setStorageItem: storage.setItem,
  removeStorageItem: async (key: string) => {
    storage.values.delete(key);
  },
}));
const exercise = sentenceAssemblyPackageSchema.parse(pilot).exercises[0]!;
const items = [exercise];
let renderer: ReactTestRenderer | null = null;

beforeEach(async () => {
  await loadPracticeStats();
  storage.values.clear();
  storage.values.set("learning_language", "en");
  storage.setItem.mockClear();
});
afterEach(async () => {
  await act(async () => {
    renderer?.unmount();
    renderer = null;
  });
  await loadPracticeStats();
});

describe("Sentence Assembly with real shared statistics and language preferences", () => {
  it("adds results to existing totals and resets attempts on language change without splitting or clearing statistics", async () => {
    // Simulate an answer from another existing practice mode.
    await recordPracticeAnswer(false);
    let state!: ReturnType<typeof useSentenceAssemblyPracticeState>;
    let changeLanguage!: (language: LanguageId) => Promise<void>;
    let language!: LanguageId;
    function Probe() {
      const context = useLanguage();
      language = context.pack.id;
      changeLanguage = context.changeLanguage;
      // Reusing the same source IDs deliberately tests cross-language reset safety.
      state = useSentenceAssemblyPracticeState(items, `${language}:part:1`);
      return null;
    }
    function Session() {
      const { pack } = useLanguage();
      return <Probe key={pack.id} />;
    }
    await act(async () => {
      renderer = create(
        <LanguageProvider>
          <Session />
        </LanguageProvider>
      );
    });
    expect(language).toBe("en");
    const available = [...state.question!.tiles];
    const ids = tokenizeSentenceAssemblyText(exercise.example).map((text) => {
      const index = available.findIndex((tile) => tile.text === text);
      return available.splice(index, 1)[0]!.id;
    });
    act(() => {
      for (const id of ids) state.selectTile(id);
    });
    const oldCheck = state.checkAnswer;
    await act(async () => {
      oldCheck();
      oldCheck();
    });
    expect(summarizePracticeStats(await loadPracticeStats(), 1)).toMatchObject({
      success: 1,
      fail: 1,
      total: 2,
    });
    await act(async () => {
      await changeLanguage("el");
    });
    expect(language).toBe("el");
    expect(state.hasChecked).toBe(false);
    expect(state.selectedTileIds).toEqual([]);
    expect(state.correctAnswer).toBeNull();
    act(() => {
      oldCheck();
      state.selectTile(state.question!.tiles[0]!.id);
    });
    await act(async () => {
      state.checkAnswer();
    });
    expect(summarizePracticeStats(await loadPracticeStats(), 1)).toMatchObject({
      success: 1,
      fail: 2,
      total: 3,
    });
    await act(async () => {
      await changeLanguage("en");
    });
    expect(state.hasChecked).toBe(false);
    expect(state.answerText).toBe("");
    expect(summarizePracticeStats(await loadPracticeStats(), 1)).toMatchObject({
      success: 1,
      fail: 2,
      total: 3,
    });
    expect(storage.values.get("learning_language")).toBe("en");
    expect([...storage.values.keys()].sort()).toEqual(["learning_language", "practice_stats"]);
    expect(storage.setItem.mock.calls.filter(([key]) => key === "practice_stats")).toHaveLength(3);
  });
});
