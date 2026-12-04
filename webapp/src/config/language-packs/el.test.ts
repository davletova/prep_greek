import { describe, expect, it } from "vitest";
import { access } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { greekLanguagePack } from "./el.ts";
import {
  inputPracticeTopicList,
  inputPracticeTopics,
  listeningPracticeContent,
  singleChoicePracticeContent,
} from "../practice-topics.ts";
import { theoryContent } from "../theory.ts";

describe("Greek language package", () => {
  it("keeps the existing content configuration connected to Greek", () => {
    expect(theoryContent).toBe(greekLanguagePack.theory);
    expect(singleChoicePracticeContent).toBe(greekLanguagePack.practice.singleChoice);
    expect(listeningPracticeContent).toBe(greekLanguagePack.practice.listening);
    expect(inputPracticeTopics).toBe(greekLanguagePack.practice.inputTopics);
    expect(inputPracticeTopicList.map((topic) => topic.id)).toEqual([
      "alpha-type-verb-conjugation",
      "about-myself",
      "family-friends",
      "basic-verbs-and-movement",
    ]);
  });

  it("resolves theory and practice indexes inside the package, respecting the deployment base", async () => {
    const base = import.meta.env.BASE_URL;
    expect(greekLanguagePack.baseUrl).toBe(`${base}content/el/`);
    const urls = [
      theoryContent.alphabet.url,
      theoryContent.diphthongs.url,
      singleChoicePracticeContent.indexUrl,
      listeningPracticeContent.indexUrl,
    ];

    for (const url of urls) {
      expect(url.startsWith(greekLanguagePack.baseUrl)).toBe(true);
      const publicPath = fileURLToPath(new URL("../../../public/", import.meta.url));
      await access(`${publicPath}${url.slice(base.length)}`);
    }

    for (const topic of inputPracticeTopicList) {
      expect(topic.url.startsWith(`${greekLanguagePack.baseUrl}practice/input/`)).toBe(true);
    }
  });
});
