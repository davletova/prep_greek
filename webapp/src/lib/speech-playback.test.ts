import { afterEach, describe, expect, it, vi } from "vitest";
import { cancelSpeech, speakText } from "./speech.ts";

function installSpeech(voicesReady = true) {
  const synthesis = {
    cancel: vi.fn(),
    speak: vi.fn(),
    getVoices: vi.fn(() => (voicesReady ? [{ lang: "en-US" }] : [])),
    onvoiceschanged: null as ((event: Event) => void) | null,
  };
  vi.stubGlobal("window", {
    speechSynthesis: synthesis,
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
  });
  vi.stubGlobal(
    "SpeechSynthesisUtterance",
    class {
      text: string;
      constructor(text: string) {
        this.text = text;
      }
    }
  );
  return synthesis;
}

afterEach(() => {
  cancelSpeech();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("speech playback", () => {
  it("speaks English with the selected locale and settles on cancellation", async () => {
    const synthesis = installSpeech();
    const playback = speakText("Hello", "en-US");
    await Promise.resolve();
    expect(synthesis.speak).toHaveBeenCalledWith(
      expect.objectContaining({ text: "Hello", lang: "en-US", voice: { lang: "en-US" } })
    );
    cancelSpeech();
    await playback;
    expect(synthesis.cancel).toHaveBeenCalled();
  });

  it("does not start old speech after switching language while voices load", async () => {
    vi.useFakeTimers();
    const synthesis = installSpeech(false);
    const playback = speakText("γειά", "el-GR");
    cancelSpeech();
    await vi.advanceTimersByTimeAsync(800);
    await playback;
    expect(synthesis.speak).not.toHaveBeenCalled();
  });
});
