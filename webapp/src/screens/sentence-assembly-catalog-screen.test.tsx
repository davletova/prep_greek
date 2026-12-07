import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageContext } from "../app/language-context.ts";
import { englishLanguagePack } from "../config/language-packs/en.ts";
import { greekLanguagePack } from "../config/language-packs/el.ts";
import { sentenceAssemblyCatalogSchema } from "../schemas/sentence-assembly-catalog.ts";
import catalogJson from "../../public/content/en/practice/sentence_assembly/index.json";
import contentJson from "../../public/content/en/practice/sentence_assembly/daily_life.habits/parts/1.json";
import SentenceAssemblyCatalogScreen from "./sentence-assembly-catalog-screen.tsx";
import type { LanguagePack } from "../types/language.ts";

const mocks = vi.hoisted(() => ({ loadable: vi.fn(), path: [] as string[], navigate: vi.fn() }));
vi.mock("../hooks/use-loadable-content.ts", () => ({ useLoadableContent: mocks.loadable }));
vi.mock("../app/use-sentence-assembly-navigation.ts", () => ({
  useSentenceAssemblyNavigation: () => ({ path: mocks.path, navigate: mocks.navigate }),
}));
const catalog = sentenceAssemblyCatalogSchema.parse(catalogJson);
const subtopicPath = [
  "general_english",
  "thematic",
  "everyday_life",
  "daily_life",
  "daily_life.habits",
];

function mockState(data: unknown, status = "success", error = "") {
  return { state: { data, status, error }, retry: vi.fn() };
}
function render(pack: LanguagePack = englishLanguagePack) {
  return renderToStaticMarkup(
    <LanguageContext.Provider value={{ pack, isSaving: false, error: "", changeLanguage: vi.fn() }}>
      <SentenceAssemblyCatalogScreen onExit={vi.fn()} />
    </LanguageContext.Provider>
  );
}
beforeEach(() => {
  mocks.loadable.mockReset();
  mocks.path = [];
});

describe("Sentence Assembly catalog screens", () => {
  it("shows the catalog and part counts without test-material notices", () => {
    mocks.loadable
      .mockReturnValueOnce(mockState(catalog))
      .mockReturnValueOnce(mockState(null, "idle"));
    const root = render();
    expect(root).not.toContain("Тестовый набор");
    expect(root).not.toContain("Пробные материалы");
    expect(root).toContain("Повседневная жизнь");
    expect(root).toContain("Мышление и общение");
    expect(root).not.toContain("Общий английский");
    expect(root).not.toContain("Тематическая лексика");
    expect(root).not.toContain("Функциональная и базовая лексика");
    mocks.path = subtopicPath;
    mocks.loadable
      .mockReturnValueOnce(mockState(catalog))
      .mockReturnValueOnce(mockState(null, "idle"));
    const parts = render();
    expect(parts).toContain("Часть 1 · Знакомство");
    expect(parts).toContain("Часть 2 · Закрепление");
    expect(parts).toContain("Часть 3 · Применение");
    expect(parts).toContain("18 заданий");
    expect(parts).not.toContain("Тестовый набор");
  });

  it("shows routines alongside habits and its three 14-exercise parts", () => {
    mocks.path = subtopicPath.slice(0, -1);
    mocks.loadable
      .mockReturnValueOnce(mockState(catalog))
      .mockReturnValueOnce(mockState(null, "idle"));
    const topics = render();
    expect(topics).toContain("Повседневный распорядок");
    expect(topics).toContain("Привычки");
    mocks.path = [...subtopicPath.slice(0, -1), "daily_life.routines"];
    mocks.loadable
      .mockReturnValueOnce(mockState(catalog))
      .mockReturnValueOnce(mockState(null, "idle"));
    const parts = render();
    expect(parts).toContain("Часть 1 · Знакомство");
    expect(parts).toContain("Часть 2 · Закрепление");
    expect(parts).toContain("Часть 3 · Применение");
    expect(parts).toContain("14 заданий");
  });

  it("shows morning and evening activities and its three 16-exercise parts", () => {
    mocks.path = subtopicPath.slice(0, -1);
    mocks.loadable
      .mockReturnValueOnce(mockState(catalog))
      .mockReturnValueOnce(mockState(null, "idle"));
    expect(render()).toContain("Утренние и вечерние занятия");
    mocks.path = [...subtopicPath.slice(0, -1), "daily_life.morning_evening"];
    mocks.loadable
      .mockReturnValueOnce(mockState(catalog))
      .mockReturnValueOnce(mockState(null, "idle"));
    const parts = render();
    expect(parts).toContain("Часть 1 · Знакомство");
    expect(parts).toContain("Часть 2 · Закрепление");
    expect(parts).toContain("Часть 3 · Применение");
    expect(parts).toContain("16 заданий");
  });

  it("shows time management and its three 18-exercise parts", () => {
    mocks.path = subtopicPath.slice(0, -1);
    mocks.loadable
      .mockReturnValueOnce(mockState(catalog))
      .mockReturnValueOnce(mockState(null, "idle"));
    expect(render()).toContain("Управление временем");
    mocks.path = [...subtopicPath.slice(0, -1), "daily_life.time_management"];
    mocks.loadable
      .mockReturnValueOnce(mockState(catalog))
      .mockReturnValueOnce(mockState(null, "idle"));
    const parts = render();
    expect(parts).toContain("Часть 1 · Знакомство");
    expect(parts).toContain("Часть 2 · Закрепление");
    expect(parts).toContain("Часть 3 · Применение");
    expect(parts).toContain("18 заданий");
  });

  it("shows a placeholder for an unfilled functional group", () => {
    mocks.path = ["general_english", "functional_core", "thinking_communication"];
    mocks.loadable
      .mockReturnValueOnce(mockState(catalog))
      .mockReturnValueOnce(mockState(null, "idle"));
    const html = render();
    expect(html).toContain("Мышление и общение");
    expect(html).toContain("Материалы скоро появятся");
    expect(html).not.toContain("Часть 1");
  });

  it("treats old domain/block links as aliases for the flat group list", () => {
    for (const path of [["general_english"], ["general_english", "thematic"]]) {
      mocks.path = path;
      mocks.loadable
        .mockReturnValueOnce(mockState(catalog))
        .mockReturnValueOnce(mockState(null, "idle"));
      const html = render();
      expect(html).toContain("Повседневная жизнь");
      expect(html).toContain("Мышление и общение");
      expect(html).not.toContain("Общий английский");
    }
  });

  it("uses the same screen for an empty Greek catalog", () => {
    mocks.loadable
      .mockReturnValueOnce(mockState({ status: "ready", entries: [] }))
      .mockReturnValueOnce(mockState(null, "idle"));
    const html = render(greekLanguagePack);
    expect(html).toContain("Материалы скоро появятся");
    expect(html).not.toContain("Общий английский");
    expect(html).not.toContain("Тестовый набор");
  });

  it("opens the translation assembly screen without exposing the canonical answer", () => {
    mocks.path = [...subtopicPath, "daily_life.habits.p1"];
    mocks.loadable
      .mockReturnValueOnce(mockState(catalog))
      .mockReturnValueOnce(mockState(contentJson));
    const html = render();
    expect(html).not.toContain("Переведите на английский");
    expect(html).not.toContain("Переведите на греческий");
    expect(html).toContain("Перевод на английский");
    expect(html).toContain("Банк слов");
    expect(html).toContain("Проверить");
    expect(html).not.toContain("Тестовый набор");
    expect(html).not.toContain("языковую проверку");
    expect(html).not.toContain("следующем этапе");
    expect(html).not.toContain("He has a habit");
  });

  it("provides recovery for stale deep links and load errors", () => {
    mocks.path = ["missing"];
    mocks.loadable
      .mockReturnValueOnce(mockState(catalog))
      .mockReturnValueOnce(mockState(null, "idle"));
    expect(render()).toContain("К каталогу");
    mocks.path = [];
    mocks.loadable
      .mockReturnValueOnce(mockState(null, "error", "HTTP 404"))
      .mockReturnValueOnce(mockState(null, "idle"));
    const html = render();
    expect(html).toContain("HTTP 404");
    expect(html).toContain("Попробовать снова");
  });

  it("provides retry for a failed part load", () => {
    mocks.path = [...subtopicPath, "daily_life.habits.p1"];
    mocks.loadable
      .mockReturnValueOnce(mockState(catalog))
      .mockReturnValueOnce(mockState(null, "error", "HTTP 500"));
    const html = render();
    expect(html).toContain("Не удалось загрузить часть");
    expect(html).toContain("HTTP 500");
    expect(html).toContain("Попробовать снова");
  });
});
