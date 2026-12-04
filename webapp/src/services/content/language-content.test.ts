import { afterEach, describe, expect, it, vi } from "vitest";
import { englishLanguagePack } from "../../config/language-packs/en.ts";
import { greekLanguagePack } from "../../config/language-packs/el.ts";
import {
  loadListeningPracticeTopic,
  loadListeningTopicDefinitions,
  loadSingleChoiceTopicDefinitions,
} from "./practice-content-service.ts";

afterEach(() => vi.unstubAllGlobals());

describe("language-specific content loading", () => {
  it("loads independent topic catalogs for both languages", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => [] });
    vi.stubGlobal("fetch", fetchMock);
    for (const pack of [greekLanguagePack, englishLanguagePack]) {
      expect(await loadSingleChoiceTopicDefinitions(pack.practice.singleChoice)).toEqual([]);
      expect(await loadListeningTopicDefinitions(pack.practice.listening)).toEqual([]);
    }
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      greekLanguagePack.practice.singleChoice.indexUrl,
      greekLanguagePack.practice.listening.indexUrl,
      englishLanguagePack.practice.singleChoice.indexUrl,
      englishLanguagePack.practice.listening.indexUrl,
    ]);
  });

  it("loads English listening topics from their own catalog base URL", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [
          {
            id: "greetings",
            title: "Приветствия",
            subtitle: "На слух",
            fileName: "greetings.json",
          },
        ],
      })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ title: "Приветствия", items: [] }) });
    vi.stubGlobal("fetch", fetchMock);
    const topics = await loadListeningTopicDefinitions(englishLanguagePack.practice.listening);
    await loadListeningPracticeTopic(topics[0]!);
    expect(fetchMock).toHaveBeenLastCalledWith(
      `${englishLanguagePack.practice.listening.baseUrl}greetings.json`
    );
  });
});
