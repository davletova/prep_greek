import { z } from "zod";
import type {
  SentenceAssemblyCatalog,
  SentenceAssemblyCatalogEntry,
} from "../types/sentence-assembly-catalog.ts";

const text = z.string().trim().min(1);
const base = { id: text, title: text, subtitle: text };
const status = z.enum(["pilot", "ready"]);
const relativeJsonPath = text.refine(
  (value) =>
    /^[a-zA-Z0-9._-]+(?:\/[a-zA-Z0-9._-]+)*\.json$/.test(value) &&
    value.split("/").every((segment) => segment !== "." && segment !== ".."),
  "Expected a relative JSON path within the language package"
);

const entrySchema: z.ZodType<SentenceAssemblyCatalogEntry> = z.lazy(() =>
  z.union([
    z.strictObject({
      ...base,
      kind: z.enum(["domain", "block", "group", "topic", "subtopic"]),
      children: z.array(entrySchema),
    }),
    z.strictObject({
      ...base,
      kind: z.literal("part"),
      subtopic_id: text,
      part: z.union([z.literal(1), z.literal(2), z.literal(3)]),
      fileName: relativeJsonPath,
      status,
      exercise_count: z.number().int().positive(),
      expected_exercise_count: z.number().int().positive(),
    }),
  ])
);

const levels = ["domain", "block", "group", "topic", "subtopic", "part"] as const;

export const sentenceAssemblyCatalogSchema: z.ZodType<SentenceAssemblyCatalog> = z
  .strictObject({ status, entries: z.array(entrySchema) })
  .superRefine((catalog, context) => {
    const ids = new Set<string>();
    const files = new Set<string>();
    const parts = new Set<string>();
    const issue = (message: string) => context.addIssue({ code: "custom", message });
    const walk = (entries: SentenceAssemblyCatalogEntry[], depth: number, subtopicId?: string) => {
      for (const entry of entries) {
        if (entry.kind !== levels[depth]) issue(`Unexpected hierarchy level: ${entry.id}`);
        if (ids.has(entry.id)) issue(`Duplicate catalog ID: ${entry.id}`);
        ids.add(entry.id);
        if (entry.kind === "part") {
          if (entry.subtopic_id !== subtopicId)
            issue(`Part belongs to another subtopic: ${entry.id}`);
          if (entry.exercise_count > entry.expected_exercise_count)
            issue(`Exercise count exceeds expected count: ${entry.id}`);
          if (entry.status === "ready" && entry.exercise_count !== entry.expected_exercise_count)
            issue(`Ready part must be complete: ${entry.id}`);
          if (catalog.status === "ready" && entry.status === "pilot")
            issue("Ready catalog contains pilot material");
          if (files.has(entry.fileName)) issue(`Duplicate part file: ${entry.fileName}`);
          files.add(entry.fileName);
          const key = `${entry.subtopic_id}:${entry.part}`;
          if (parts.has(key)) issue(`Duplicate part number: ${key}`);
          parts.add(key);
        } else {
          walk(entry.children, depth + 1, entry.kind === "subtopic" ? entry.id : subtopicId);
        }
      }
    };
    walk(catalog.entries, 0);
  });
