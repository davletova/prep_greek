import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createEmptyPracticeStats,
  recordPracticeAnswer as recordAnswerInStats,
  summarizePracticeStats,
} from "./practice-stats.ts";

const storage = vi.hoisted(() => ({
  values: new Map<string, string>(),
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
}));
vi.mock("./app-storage.ts", () => ({
  getStorageItem: storage.getItem,
  setStorageItem: storage.setItem,
  removeStorageItem: storage.removeItem,
}));

beforeEach(() => {
  vi.resetModules();
  storage.values.clear();
  storage.getItem
    .mockReset()
    .mockImplementation(async (key: string) => storage.values.get(key) ?? null);
  storage.setItem.mockReset().mockImplementation(async (key: string, value: string) => {
    storage.values.set(key, value);
  });
  storage.removeItem.mockReset().mockImplementation(async (key: string) => {
    storage.values.delete(key);
  });
});
afterEach(() => vi.restoreAllMocks());

describe("shared practice statistics storage", () => {
  it("serializes concurrent results into the existing shared key without losing earlier answers", async () => {
    const api = await import("./practice-stats-storage.ts");
    storage.values.set(
      api.PRACTICE_STATS_STORAGE_KEY,
      JSON.stringify(recordAnswerInStats(createEmptyPracticeStats(), true))
    );
    await Promise.all([
      api.recordPracticeAnswer(true),
      api.recordPracticeAnswer(false),
      api.recordPracticeAnswer(true),
    ]);
    expect(summarizePracticeStats(await api.loadPracticeStats(), 1)).toMatchObject({
      success: 3,
      fail: 1,
      total: 4,
    });
    expect(storage.setItem).toHaveBeenCalledTimes(3);
    for (const [key] of storage.setItem.mock.calls) expect(key).toBe("practice_stats");
  });

  it("waits for pending writes before loading statistics for the profile", async () => {
    const api = await import("./practice-stats-storage.ts");
    let release!: () => void;
    const pause = new Promise<void>((resolve) => {
      release = resolve;
    });
    storage.setItem.mockImplementationOnce(async (key: string, value: string) => {
      await pause;
      storage.values.set(key, value);
    });
    const save = api.recordPracticeAnswer(true);
    await vi.waitFor(() => expect(storage.setItem).toHaveBeenCalledTimes(1));
    let loaded = false;
    const profileRead = api.loadPracticeStats().then((stats) => {
      loaded = true;
      return stats;
    });
    await Promise.resolve();
    expect(loaded).toBe(false);
    release();
    await save;
    expect(summarizePracticeStats(await profileRead, 1)).toMatchObject({ success: 1, total: 1 });
  });

  it("keeps the queue usable after a failed save without adding a failed result twice", async () => {
    const api = await import("./practice-stats-storage.ts");
    storage.setItem.mockRejectedValueOnce(new Error("Cloud unavailable"));
    await expect(api.recordPracticeAnswer(true)).rejects.toThrow("Cloud unavailable");
    await api.recordPracticeAnswer(false);
    expect(summarizePracticeStats(await api.loadPracticeStats(), 1)).toMatchObject({
      success: 0,
      fail: 1,
      total: 1,
    });
  });

  it("resets shared statistics after queued writes without deleting the selected language", async () => {
    const api = await import("./practice-stats-storage.ts");
    storage.values.set("learning_language", "en");
    const answer = api.recordPracticeAnswer(true);
    const reset = api.resetPracticeStats();
    const profileRead = api.loadPracticeStats();
    await Promise.all([answer, reset]);
    expect(summarizePracticeStats(await profileRead, 1).total).toBe(0);
    expect(storage.values.get("learning_language")).toBe("en");
    expect(storage.removeItem).toHaveBeenCalledExactlyOnceWith("practice_stats");
  });
});
