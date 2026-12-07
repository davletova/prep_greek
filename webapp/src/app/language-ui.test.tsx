import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { LanguageContext } from "./language-context.ts";
import { englishLanguagePack } from "../config/language-packs/en.ts";
import { greekLanguagePack } from "../config/language-packs/el.ts";
import TheoryHomeScreen from "../screens/theory-home-screen.tsx";
import PracticeHomeScreen from "../screens/practice-home-screen.tsx";
import InputPracticeTopicsScreen from "../screens/input-practice-topics-screen.tsx";
import ProfileScreen from "../screens/profile-screen.tsx";
import type { LanguagePack } from "../types/language.ts";
import type { ReactNode } from "react";

function render(pack: LanguagePack, child: ReactNode) {
  return renderToStaticMarkup(
    <LanguageContext.Provider value={{ pack, error: "", isSaving: false, changeLanguage: vi.fn() }}>
      {child}
    </LanguageContext.Provider>
  );
}

describe("language-specific screens", () => {
  it("shows an English theory placeholder instead of Greek lessons", () => {
    const html = render(
      englishLanguagePack,
      <TheoryHomeScreen onOpenAlphabet={vi.fn()} onOpenDiphthongs={vi.fn()} />
    );
    expect(html).toContain("Материалы скоро появятся");
    expect(html).not.toContain("Греческий алфавит");
    expect(
      render(
        greekLanguagePack,
        <TheoryHomeScreen onOpenAlphabet={vi.fn()} onOpenDiphthongs={vi.fn()} />
      )
    ).toContain("Греческий алфавит");
  });

  it("uses the selected language for practice labels", () => {
    const html = render(
      englishLanguagePack,
      <PracticeHomeScreen
        onOpenSingleChoiceTopics={vi.fn()}
        onOpenInputTopics={vi.fn()}
        onOpenListeningTopics={vi.fn()}
        onOpenSentenceAssembly={vi.fn()}
      />
    );
    expect(html).not.toContain("Напиши на английском");
    expect(html).not.toContain("Тесты");
    expect(html).not.toContain("Аудирование");
    expect(html).toContain("Собери перевод");
    expect(html).not.toContain("греческом");
  });

  it("does not show Greek input topics when English is empty", () => {
    const html = render(
      englishLanguagePack,
      <InputPracticeTopicsScreen onClose={vi.fn()} onOpenTopic={vi.fn()} />
    );
    expect(html).toContain("Материалы скоро появятся");
    expect(html).not.toContain("Спряжение глаголов");
  });

  it("shows a language selector in the profile, not a level selector", () => {
    const html = render(englishLanguagePack, <ProfileScreen />);
    expect(html).toContain("Изучаемый язык");
    expect(html).toContain('value="en" selected=""');
    expect(html).not.toContain("Уровень языка");
  });
});
