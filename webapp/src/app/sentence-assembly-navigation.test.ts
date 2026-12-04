import { describe, expect, it } from "vitest";
import catalogJson from "../../public/content/en/practice/sentence_assembly/index.json";
import { sentenceAssemblyCatalogSchema } from "../schemas/sentence-assembly-catalog.ts";
import { screenFromHash, screenToHash, homeTabForScreen } from "./screen-hash-router.ts";
import {
  SENTENCE_ASSEMBLY_HASH,
  sentenceAssemblyHash,
  sentenceAssemblyPathFromHash,
  resolveSentenceAssemblyPath,
  sentenceAssemblyGroups,
  sentenceAssemblyParentPath,
} from "./sentence-assembly-navigation.ts";

const catalog = sentenceAssemblyCatalogSchema.parse(catalogJson);
const path = [
  "general_english",
  "thematic",
  "everyday_life",
  "daily_life",
  "daily_life.habits",
  "daily_life.habits.p1",
];

describe("Sentence Assembly navigation", () => {
  it("routes the root and reloadable deep links to the mode", () => {
    expect(screenToHash("practice-sentence-assembly")).toBe(SENTENCE_ASSEMBLY_HASH);
    expect(homeTabForScreen("practice-sentence-assembly")).toBe("practice");
    for (let depth = 0; depth <= path.length; depth++) {
      const current = path.slice(0, depth);
      const hash = sentenceAssemblyHash(current);
      expect(screenFromHash(hash)).toBe("practice-sentence-assembly");
      expect(sentenceAssemblyPathFromHash(hash)).toEqual(current);
      expect(sentenceAssemblyPathFromHash(`${hash}/`)).toEqual(current);
    }
  });

  it("traverses the complete curriculum hierarchy and restores parent choices", () => {
    expect(resolveSentenceAssemblyPath(catalog, [])?.entries).toBe(catalog.entries);
    for (let depth = 1; depth <= path.length; depth++) {
      const result = resolveSentenceAssemblyPath(catalog, path.slice(0, depth));
      expect(result?.current?.id).toBe(path[depth - 1]);
      if (depth < path.length)
        expect(result?.entries.some((entry) => entry.id === path[depth])).toBe(true);
    }
    const part = resolveSentenceAssemblyPath(catalog, path)?.current;
    expect(part?.kind).toBe("part");
    const back = resolveSentenceAssemblyPath(catalog, path.slice(0, -1));
    expect(back?.entries).toHaveLength(3);
  });

  it("lists all eight logical groups from both blocks without exposing upper-level navigation", () => {
    const groups = sentenceAssemblyGroups(catalog);
    expect(groups.map(({ group }) => group.id)).toEqual([
      "everyday_life",
      "people_relationships",
      "work_education_leisure",
      "travel_services",
      "society_environment",
      "perception_description",
      "actions_changes_problem_solving",
      "thinking_communication",
    ]);
    for (const { group, path: groupPath } of groups) {
      expect(resolveSentenceAssemblyPath(catalog, groupPath)?.current).toBe(group);
      expect(sentenceAssemblyParentPath(catalog, groupPath)).toEqual([]);
    }
    expect(groups[5]?.path).toEqual([
      "general_english",
      "functional_core",
      "perception_description",
    ]);
    expect(sentenceAssemblyGroups({ status: "ready", entries: [] })).toEqual([]);
  });

  it("skips domain and block on back but preserves navigation below the group", () => {
    for (const hidden of [[], path.slice(0, 1), path.slice(0, 2), path.slice(0, 3)]) {
      expect(sentenceAssemblyParentPath(catalog, hidden)).toEqual([]);
    }
    for (const depth of [4, 5, 6]) {
      expect(sentenceAssemblyParentPath(catalog, path.slice(0, depth))).toEqual(
        path.slice(0, depth - 1)
      );
    }
  });

  it("rejects stale paths, invalid encoding and children of parts", () => {
    expect(resolveSentenceAssemblyPath(catalog, ["missing"])).toBeNull();
    expect(resolveSentenceAssemblyPath(catalog, [...path, "child"])).toBeNull();
    expect(sentenceAssemblyPathFromHash(`${SENTENCE_ASSEMBLY_HASH}/%E0%A4%A`)).toBeNull();
    expect(sentenceAssemblyPathFromHash(`${SENTENCE_ASSEMBLY_HASH}//child`)).toBeNull();
    expect(sentenceAssemblyPathFromHash("#/practice/input")).toBeNull();
    expect(screenFromHash(`${SENTENCE_ASSEMBLY_HASH}-other`)).toBe("home");
  });

  it("encodes IDs safely and does not resolve an English path in an empty Greek catalog", () => {
    const ids = ["раздел со словами", "sub/topic"];
    expect(sentenceAssemblyPathFromHash(sentenceAssemblyHash(ids))).toEqual(ids);
    expect(resolveSentenceAssemblyPath({ status: "ready", entries: [] }, path)).toBeNull();
  });
});
