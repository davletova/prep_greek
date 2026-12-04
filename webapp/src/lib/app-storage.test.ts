import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

function mockWindow() {
  const values = new Map<string, string>();
  return {
    localStorage: {
      getItem: vi.fn((key: string) => values.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => {
        values.set(key, value);
      }),
      removeItem: vi.fn((key: string) => {
        values.delete(key);
      }),
    },
    setTimeout: globalThis.setTimeout,
  };
}

function mockCloudStorage() {
  return {
    getItem: vi.fn((_key: string, callback: (error: string | null, value: string | null) => void) =>
      callback(null, "en")
    ),
    setItem: vi.fn(
      (_key: string, _value: string, callback: (error: string | null, saved: boolean) => void) =>
        callback(null, true)
    ),
    removeItem: vi.fn((_key: string, callback: (error: string | null, removed: boolean) => void) =>
      callback(null, true)
    ),
  };
}

beforeEach(() => vi.resetModules());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("storage environment selection", () => {
  it("uses localStorage without the Telegram SDK", async () => {
    const browser = mockWindow();
    vi.stubGlobal("window", browser);
    const storage = await import("./app-storage.ts");
    await storage.setStorageItem("learning_language", "en");
    expect(await storage.getStorageItem("learning_language")).toBe("en");
    await storage.removeStorageItem("learning_language");
    expect(await storage.getStorageItem("learning_language")).toBeNull();
  });

  it("saves and restores English in a browser with the Telegram SDK loaded", async () => {
    const browser = mockWindow();
    const unsupported = vi.fn(() => {
      throw new Error("WebAppMethodUnsupported");
    });
    vi.stubGlobal("window", {
      ...browser,
      Telegram: {
        WebApp: {
          initData: "",
          CloudStorage: {
            getItem: unsupported,
            setItem: unsupported,
            removeItem: unsupported,
          },
        },
      },
    });
    const { saveLanguagePreference, loadLanguagePreference } =
      await import("./language-preference.ts");
    await saveLanguagePreference("en");
    expect(await loadLanguagePreference()).toBe("en");
    expect(browser.localStorage.setItem).toHaveBeenCalledWith("learning_language", "en");
    expect(unsupported).not.toHaveBeenCalled();
  });

  it("uses CloudStorage inside Telegram, leaving local statistics untouched", async () => {
    const browser = mockWindow();
    const cloud = mockCloudStorage();
    vi.stubGlobal("window", {
      ...browser,
      Telegram: { WebApp: { initData: "auth_date=123&hash=test", CloudStorage: cloud } },
    });
    const storage = await import("./app-storage.ts");
    await storage.setStorageItem("learning_language", "en");
    expect(await storage.getStorageItem("learning_language")).toBe("en");
    await storage.removeStorageItem("learning_language");
    expect(cloud.setItem).toHaveBeenCalledExactlyOnceWith(
      "learning_language",
      "en",
      expect.any(Function)
    );
    expect(cloud.removeItem).toHaveBeenCalledWith("learning_language", expect.any(Function));
    expect(browser.localStorage.setItem).not.toHaveBeenCalled();
  });

  it("does not silently fall back to localStorage on a Telegram save failure", async () => {
    const browser = mockWindow();
    const cloud = mockCloudStorage();
    cloud.setItem.mockImplementation((_key, _value, callback) =>
      callback("Cloud unavailable", false)
    );
    vi.stubGlobal("window", {
      ...browser,
      Telegram: { WebApp: { initData: "auth_date=123&hash=test", CloudStorage: cloud } },
    });
    const storage = await import("./app-storage.ts");
    await expect(storage.setStorageItem("learning_language", "en")).rejects.toThrow(
      "Cloud unavailable"
    );
    expect(browser.localStorage.setItem).not.toHaveBeenCalled();
  });

  it("waits for CloudStorage during a real Telegram launch", async () => {
    vi.useFakeTimers();
    const browser = mockWindow();
    const webApp: { initData: string; CloudStorage?: ReturnType<typeof mockCloudStorage> } = {
      initData: "auth_date=123&hash=test",
    };
    vi.stubGlobal("window", { ...browser, Telegram: { WebApp: webApp } });
    const storage = await import("./app-storage.ts");
    const save = storage.setStorageItem("learning_language", "en");
    webApp.CloudStorage = mockCloudStorage();
    await vi.advanceTimersByTimeAsync(50);
    await save;
    expect(webApp.CloudStorage.setItem).toHaveBeenCalledWith(
      "learning_language",
      "en",
      expect.any(Function)
    );
    expect(browser.localStorage.setItem).not.toHaveBeenCalled();
  });
});
