import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { englishLanguagePack } from "../../config/language-packs/en.ts";
import { greekLanguagePack } from "../../config/language-packs/el.ts";
import {
  filterAvailableSentenceAssemblyEntries,
  loadSentenceAssemblyCatalog,
  loadSentenceAssemblyPart,
} from "./sentence-assembly-content-service.ts";
import type {
  SentenceAssemblyCatalogEntry,
  SentenceAssemblyPartDefinition,
} from "../../types/sentence-assembly-catalog.ts";

function allParts(entries: SentenceAssemblyCatalogEntry[]): SentenceAssemblyPartDefinition[] {
  return entries.flatMap((entry) => (entry.kind === "part" ? [entry] : allParts(entry.children)));
}
function serveStaticContent() {
  return vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      expect(url.startsWith(import.meta.env.BASE_URL)).toBe(true);
      const relative = url.slice(import.meta.env.BASE_URL.length);
      const file = new URL(`../../../public/${relative}`, import.meta.url);
      return {
        ok: true,
        json: async () => JSON.parse(await readFile(fileURLToPath(file), "utf8")),
      };
    })
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("Sentence Assembly content loading", () => {
  it("loads both language catalogs and all English pilot parts through their own base URL", async () => {
    serveStaticContent();
    const config = englishLanguagePack.practice.sentenceAssembly;
    const catalog = await loadSentenceAssemblyCatalog(config);
    const parts = allParts(catalog.entries);
    expect(parts).toHaveLength(12);
    const assertPopulated = (entries: SentenceAssemblyCatalogEntry[]) => {
      for (const entry of entries) {
        if (entry.kind === "part") expect(entry.exercise_count).toBeGreaterThan(0);
        else {
          expect(entry.children.length).toBeGreaterThan(0);
          assertPopulated(entry.children);
        }
      }
    };
    assertPopulated(catalog.entries);
    expect(
      filterAvailableSentenceAssemblyEntries([
        { kind: "group", id: "empty", title: "Пусто", subtitle: "", children: [] },
        { ...parts[0]!, exercise_count: 0 },
      ])
    ).toEqual([]);
    for (const [subtopic, count] of [
      ["daily_life.habits", 18],
      ["daily_life.routines", 14],
      ["daily_life.morning_evening", 16],
      ["daily_life.time_management", 18],
    ] as const) {
      const matching = parts.filter((part) => part.subtopic_id === subtopic);
      expect(matching.map((part) => part.part)).toEqual([1, 2, 3]);
      for (const part of matching) {
        expect(part.exercise_count).toBe(count);
        expect(part.expected_exercise_count).toBe(count);
      }
    }
    for (const part of parts) {
      expect(part.status).toBe("pilot");
      const content = await loadSentenceAssemblyPart(config, part);
      const source = new URL(
        `../../../content-source/general-english/subtopics/${part.subtopic_id}/parts/${part.part}.json`,
        import.meta.url
      );
      expect(content).toEqual(JSON.parse(await readFile(source, "utf8")));
    }
    expect(
      (await loadSentenceAssemblyCatalog(greekLanguagePack.practice.sentenceAssembly)).entries
    ).toEqual([]);
    expect(fetch).toHaveBeenLastCalledWith(greekLanguagePack.practice.sentenceAssembly.indexUrl);
  });

  it("reports HTTP and malformed catalog errors rather than falling back to Greek", async () => {
    const config = englishLanguagePack.practice.sentenceAssembly;
    const mock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 404 })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ entries: [] }) });
    vi.stubGlobal("fetch", mock);
    await expect(loadSentenceAssemblyCatalog(config)).rejects.toThrow("HTTP 404");
    await expect(loadSentenceAssemblyCatalog(config)).rejects.toThrow("Некорректный каталог");
    expect(mock).toHaveBeenCalledTimes(2);
    for (const [url] of mock.mock.calls) expect(url).toBe(config.indexUrl);
  });

  it("rejects malformed or mismatched part packages", async () => {
    serveStaticContent();
    const config = englishLanguagePack.practice.sentenceAssembly;
    const catalog = await loadSentenceAssemblyCatalog(config);
    const part = allParts(catalog.entries)[0]!;
    const content = await loadSentenceAssemblyPart(config, part);
    const mock = vi.fn();
    vi.stubGlobal("fetch", mock);
    for (const body of [
      { ...content, part: 2 },
      { ...content, subtopic_id: "other" },
      { ...content, exercises: content.exercises.slice(1) },
    ]) {
      mock.mockResolvedValueOnce({ ok: true, json: async () => body });
      await expect(loadSentenceAssemblyPart(config, part)).rejects.toThrow("не соответствуют");
    }
    mock.mockResolvedValueOnce({ ok: true, json: async () => ({ items: [] }) });
    await expect(loadSentenceAssemblyPart(config, part)).rejects.toThrow("Некорректный формат");
  });
});
