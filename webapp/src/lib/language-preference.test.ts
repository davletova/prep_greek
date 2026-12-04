import { beforeEach, describe, expect, it, vi } from "vitest";
import { getStorageItem, setStorageItem } from "./app-storage.ts";
import {
  LANGUAGE_STORAGE_KEY,
  loadLanguagePreference,
  parseLanguagePreference,
  saveLanguagePreference,
} from "./language-preference.ts";

vi.mock("./app-storage.ts", () => ({ getStorageItem: vi.fn(), setStorageItem: vi.fn() }));

beforeEach(() => vi.resetAllMocks());

describe("language preference", () => {
  it("defaults old users and unknown values to Greek", () => {
    for (const value of [null, "", "el", "invalid"]) {
      expect(parseLanguagePreference(value)).toBe("el");
    }
    expect(parseLanguagePreference("en")).toBe("en");
  });

  it("restores English from the shared storage adapter", async () => {
    vi.mocked(getStorageItem).mockResolvedValue("en");
    expect(await loadLanguagePreference()).toBe("en");
    expect(getStorageItem).toHaveBeenCalledWith(LANGUAGE_STORAGE_KEY);
  });

  it("saves only the preference, without touching practice statistics", async () => {
    await saveLanguagePreference("en");
    expect(setStorageItem).toHaveBeenCalledExactlyOnceWith("learning_language", "en");
    expect(getStorageItem).not.toHaveBeenCalled();
  });

  it("propagates storage errors so the UI can report a failed save", async () => {
    vi.mocked(setStorageItem).mockRejectedValue(new Error("Unavailable"));
    await expect(saveLanguagePreference("en")).rejects.toThrow("Unavailable");
  });
});
