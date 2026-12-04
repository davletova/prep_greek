import { useEffect, useRef, useState, type ReactNode } from "react";
import ContentState from "../components/content-state.tsx";
import { greekLanguagePack } from "../config/language-packs/el.ts";
import { englishLanguagePack } from "../config/language-packs/en.ts";
import { loadLanguagePreference, saveLanguagePreference } from "../lib/language-preference.ts";
import { cancelSpeech } from "../lib/speech.ts";
import type { LanguageId } from "../types/language.ts";
import { LanguageContext } from "./language-context.ts";

export default function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<LanguageId>("el");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const savingRef = useRef(false);

  useEffect(() => {
    let active = true;
    void loadLanguagePreference()
      .then((value) => {
        if (active) setLanguage(value);
      })
      .catch(() => {
        if (active) setError("Не удалось загрузить выбранный язык. Можно выбрать его заново.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const changeLanguage = async (next: LanguageId) => {
    if (next === language || savingRef.current) return;
    savingRef.current = true;
    setIsSaving(true);
    setError("");
    try {
      await saveLanguagePreference(next);
      cancelSpeech();
      setLanguage(next);
    } catch {
      setError("Не удалось сохранить язык. Попробуйте ещё раз.");
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="app">
        <ContentState title="Загружаем настройки…" text="" />
      </div>
    );
  }

  return (
    <LanguageContext.Provider
      value={{
        pack: language === "en" ? englishLanguagePack : greekLanguagePack,
        isSaving,
        error,
        changeLanguage,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}
