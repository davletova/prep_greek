import type { SpeechOptions } from "../types/ui";

let playbackGeneration = 0;
let finishActivePlayback: (() => void) | null = null;
const VOICES_LOAD_TIMEOUT_MS = 800;
const MIN_PLAYBACK_TIMEOUT_MS = 4000;
const MAX_PLAYBACK_TIMEOUT_MS = 30000;
const PLAYBACK_TIMEOUT_PER_CHARACTER_MS = 300;

interface NormalizedSpeechOptions {
  rate: number;
  pitch: number;
  volume: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function getSpeechSynthesis(): SpeechSynthesis | undefined {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return undefined;
  }

  return window.speechSynthesis;
}

export function selectSpeechVoice(
  voices: SpeechSynthesisVoice[],
  locale: string
): SpeechSynthesisVoice | undefined {
  const target = locale.toLowerCase();
  const language = target.split("-")[0];
  return (
    voices.find((voice) => voice.lang.toLowerCase() === target) ??
    voices.find((voice) => voice.lang.toLowerCase().split("-")[0] === language)
  );
}

export function selectGreekVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  return selectSpeechVoice(voices, "el-GR");
}

export function loadSpeechVoices(
  speechSynthesis: SpeechSynthesis
): Promise<SpeechSynthesisVoice[]> {
  const voices = speechSynthesis.getVoices();

  if (voices.length > 0) {
    return Promise.resolve(voices);
  }

  return new Promise((resolve) => {
    const previousHandler = speechSynthesis.onvoiceschanged;

    const finish = () => {
      window.clearTimeout(timeoutId);
      speechSynthesis.onvoiceschanged = previousHandler;
      resolve(speechSynthesis.getVoices());
    };

    const timeoutId = window.setTimeout(finish, VOICES_LOAD_TIMEOUT_MS);

    speechSynthesis.onvoiceschanged = (event) => {
      previousHandler?.call(speechSynthesis, event);
      finish();
    };
  });
}

export function normalizeSpeechOptions(options: SpeechOptions = {}): NormalizedSpeechOptions {
  return {
    rate: clamp(options.rate ?? 1, 0.1, 10),
    pitch: clamp(options.pitch ?? 1, 0, 2),
    volume: clamp(options.volume ?? 1, 0, 1),
  };
}

export function getSpeechPlaybackTimeoutMs(text: string): number {
  return Math.min(
    MAX_PLAYBACK_TIMEOUT_MS,
    Math.max(MIN_PLAYBACK_TIMEOUT_MS, text.length * PLAYBACK_TIMEOUT_PER_CHARACTER_MS)
  );
}

export function cancelSpeech(): void {
  playbackGeneration += 1;
  finishActivePlayback?.();
  getSpeechSynthesis()?.cancel();
}

export const cancelGreekSpeech = cancelSpeech;

export function speakGreekText(text: string, options: SpeechOptions = {}): Promise<void> {
  return speakText(text, "el-GR", options);
}

export async function speakText(
  text: string,
  locale: string,
  options: SpeechOptions = {}
): Promise<void> {
  const generation = playbackGeneration;
  const speechSynthesis = getSpeechSynthesis();

  if (!speechSynthesis) {
    console.warn("Speech synthesis is not supported in this browser.");
    return;
  }

  if (!text) {
    return;
  }

  const normalizedOptions = normalizeSpeechOptions(options);
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = locale;
  utterance.rate = normalizedOptions.rate;
  utterance.pitch = normalizedOptions.pitch;
  utterance.volume = normalizedOptions.volume;

  const voices = await loadSpeechVoices(speechSynthesis);
  if (generation !== playbackGeneration) return;
  const voice = selectSpeechVoice(voices, locale);

  if (voice) {
    utterance.voice = voice;
  }

  return new Promise((resolve) => {
    let isSettled = false;

    const timeoutId = window.setTimeout(() => {
      console.warn("Speech synthesis timed out.");
      finish();
      speechSynthesis.cancel();
    }, getSpeechPlaybackTimeoutMs(text));

    function finish() {
      if (isSettled) {
        return;
      }

      isSettled = true;
      window.clearTimeout(timeoutId);
      utterance.onend = null;
      utterance.onerror = null;
      if (finishActivePlayback === finish) finishActivePlayback = null;
      resolve();
    }

    utterance.onend = () => finish();
    utterance.onerror = (event) => {
      console.warn("Speech synthesis failed.", event.error);
      finish();
    };

    cancelSpeech();
    finishActivePlayback = finish;
    speechSynthesis.speak(utterance);
  });
}
