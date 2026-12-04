import { SENTENCE_ASSEMBLY_HASH } from "./sentence-assembly-navigation.ts";
import type { Screen, TabKey } from "../types/ui.ts";

const HOME_HASH = "#/";

const SCREEN_TO_HASH: Record<Screen, string> = {
  home: HOME_HASH,
  alphabet: "#/alphabet",
  diphthongs: "#/diphthongs",
  "practice-single-choice-topics": "#/practice/single-choice",
  "practice-single-choice-group": "#/practice/single-choice",
  "practice-input-topics": "#/practice/input",
  "practice-listening-topics": "#/practice/listening",
  "practice-input-topic": "#/practice/input",
  "practice-single-choice-topic": "#/practice/single-choice",
  "practice-listening-topic": "#/practice/listening",
  "practice-sentence-assembly": SENTENCE_ASSEMBLY_HASH,
};

const HASH_TO_SCREEN: Record<string, Screen> = {
  [HOME_HASH]: "home",
  "#/alphabet": "alphabet",
  "#/diphthongs": "diphthongs",
  "#/practice/single-choice": "practice-single-choice-topics",
  "#/practice/input": "practice-input-topics",
  "#/practice/listening": "practice-listening-topics",
  [SENTENCE_ASSEMBLY_HASH]: "practice-sentence-assembly",
};

export function normalizeScreenHash(hash: string): string {
  if (!hash || hash === "#") {
    return HOME_HASH;
  }

  const prefixedHash = hash.startsWith("#") ? hash : `#${hash}`;
  const withoutTrailingSlash =
    prefixedHash.length > 2 ? prefixedHash.replace(/\/+$/, "") : prefixedHash;

  return withoutTrailingSlash || HOME_HASH;
}

export function screenToHash(screen: Screen): string {
  return SCREEN_TO_HASH[screen];
}

export function screenFromHash(hash: string): Screen {
  const normalized = normalizeScreenHash(hash);
  if (normalized.startsWith(`${SENTENCE_ASSEMBLY_HASH}/`)) return "practice-sentence-assembly";
  return HASH_TO_SCREEN[normalized] ?? "home";
}

export function homeTabForScreen(screen: Screen): TabKey {
  if (screen === "alphabet" || screen === "diphthongs") {
    return "theory";
  }

  return "practice";
}
