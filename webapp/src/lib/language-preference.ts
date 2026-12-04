import { getStorageItem, setStorageItem } from "./app-storage.ts";
import type { LanguageId } from "../types/language.ts";

export const LANGUAGE_STORAGE_KEY = "learning_language";

export function parseLanguagePreference(value: string | null): LanguageId {
  return value === "en" ? "en" : "el";
}

export async function loadLanguagePreference(): Promise<LanguageId> {
  return parseLanguagePreference(await getStorageItem(LANGUAGE_STORAGE_KEY));
}

export async function saveLanguagePreference(language: LanguageId): Promise<void> {
  await setStorageItem(LANGUAGE_STORAGE_KEY, language);
}
