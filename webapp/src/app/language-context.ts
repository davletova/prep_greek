import { createContext, useContext } from "react";
import type { LanguageId, LanguagePack } from "../types/language.ts";

export interface LanguageContextValue {
  pack: LanguagePack;
  isSaving: boolean;
  error: string;
  changeLanguage: (language: LanguageId) => Promise<void>;
}

export const LanguageContext = createContext<LanguageContextValue | null>(null);

export function useLanguage(): LanguageContextValue {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("LanguageProvider is missing");
  return value;
}
