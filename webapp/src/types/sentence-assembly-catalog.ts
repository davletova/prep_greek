export type SentenceAssemblySectionKind = "domain" | "block" | "group" | "topic" | "subtopic";
export type SentenceAssemblyContentStatus = "pilot" | "ready";

interface CatalogEntryBase {
  id: string;
  title: string;
  subtitle: string;
}

export interface SentenceAssemblySection extends CatalogEntryBase {
  kind: SentenceAssemblySectionKind;
  children: SentenceAssemblyCatalogEntry[];
}

export interface SentenceAssemblyPartDefinition extends CatalogEntryBase {
  kind: "part";
  subtopic_id: string;
  part: 1 | 2 | 3;
  fileName: string;
  status: SentenceAssemblyContentStatus;
  exercise_count: number;
  expected_exercise_count: number;
}

export type SentenceAssemblyCatalogEntry = SentenceAssemblySection | SentenceAssemblyPartDefinition;

export interface SentenceAssemblyCatalog {
  status: SentenceAssemblyContentStatus;
  entries: SentenceAssemblyCatalogEntry[];
}

export interface SentenceAssemblyContentConfig {
  indexUrl: string;
  baseUrl: string;
}
