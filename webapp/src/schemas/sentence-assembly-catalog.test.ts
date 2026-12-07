import { describe, expect, it } from "vitest";
import english from "../../public/content/en/practice/sentence_assembly/index.json";
import greek from "../../public/content/el/practice/sentence_assembly/index.json";
import { sentenceAssemblyCatalogSchema } from "./sentence-assembly-catalog.ts";
import type { SentenceAssemblyPartDefinition } from "../types/sentence-assembly-catalog.ts";

function sample() {
  const catalog = sentenceAssemblyCatalogSchema.parse(structuredClone(english));
  let entries = catalog.entries;
  while (entries[0]?.kind !== "part") {
    const first = entries[0];
    if (!first) throw new Error("Missing sample hierarchy");
    entries = first.children;
  }
  return { catalog, parts: entries as SentenceAssemblyPartDefinition[] };
}

describe("Sentence Assembly catalog schema", () => {
  it("accepts the explicit English pilot and empty Greek catalog", () => {
    expect(sentenceAssemblyCatalogSchema.parse(english).status).toBe("pilot");
    expect(sentenceAssemblyCatalogSchema.parse(greek).entries).toEqual([]);
  });

  it.each([
    "../part.json",
    "/part.json",
    "https://example.com/part.json",
    "a/../part.json",
    "part.json?x=1",
  ])("rejects unsafe file path %s", (fileName) => {
    const { catalog, parts } = sample();
    parts[0]!.fileName = fileName;
    expect(sentenceAssemblyCatalogSchema.safeParse(catalog).success).toBe(false);
  });

  it("rejects hierarchy violations, duplicates and incorrect ownership", () => {
    const wrongLevel = sample();
    wrongLevel.catalog.entries[0]!.kind = "topic";
    expect(sentenceAssemblyCatalogSchema.safeParse(wrongLevel.catalog).success).toBe(false);
    for (const change of [
      (parts: SentenceAssemblyPartDefinition[]) => {
        parts[1]!.id = parts[0]!.id;
      },
      (parts: SentenceAssemblyPartDefinition[]) => {
        parts[1]!.fileName = parts[0]!.fileName;
      },
      (parts: SentenceAssemblyPartDefinition[]) => {
        parts[1]!.part = parts[0]!.part;
      },
      (parts: SentenceAssemblyPartDefinition[]) => {
        parts[0]!.subtopic_id = "other";
      },
    ]) {
      const { catalog, parts } = sample();
      change(parts);
      expect(sentenceAssemblyCatalogSchema.safeParse(catalog).success).toBe(false);
    }
  });

  it("does not present incomplete pilot material as ready", () => {
    const { catalog, parts } = sample();
    parts[0]!.exercise_count = 5;
    parts[0]!.status = "ready";
    expect(sentenceAssemblyCatalogSchema.safeParse(catalog).success).toBe(false);
    parts[0]!.status = "pilot";
    catalog.status = "ready";
    expect(sentenceAssemblyCatalogSchema.safeParse(catalog).success).toBe(false);
    catalog.status = "pilot";
    parts[0]!.exercise_count = 19;
    expect(sentenceAssemblyCatalogSchema.safeParse(catalog).success).toBe(false);
  });
});
