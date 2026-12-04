import type {
  SentenceAssemblyCatalog,
  SentenceAssemblyCatalogEntry,
  SentenceAssemblySection,
} from "../types/sentence-assembly-catalog.ts";

export function sentenceAssemblyGroups(catalog: SentenceAssemblyCatalog): {
  group: SentenceAssemblySection;
  path: string[];
}[] {
  const groups: { group: SentenceAssemblySection; path: string[] }[] = [];
  const visit = (entries: SentenceAssemblyCatalogEntry[], parent: string[]) => {
    for (const entry of entries) {
      const path = [...parent, entry.id];
      if (entry.kind === "group") groups.push({ group: entry, path });
      else if (entry.kind === "domain" || entry.kind === "block") visit(entry.children, path);
    }
  };
  visit(catalog.entries, []);
  return groups;
}

export function sentenceAssemblyParentPath(
  catalog: SentenceAssemblyCatalog,
  path: readonly string[]
): string[] {
  const current = resolveSentenceAssemblyPath(catalog, path)?.current;
  if (!current || current.kind === "domain" || current.kind === "block" || current.kind === "group")
    return [];
  return path.slice(0, -1);
}

export const SENTENCE_ASSEMBLY_HASH = "#/practice/sentence-assembly";

export function sentenceAssemblyHash(path: readonly string[]): string {
  return [SENTENCE_ASSEMBLY_HASH, ...path.map(encodeURIComponent)].join("/");
}

export function sentenceAssemblyPathFromHash(hash: string): string[] | null {
  const normalized = hash.replace(/\/+$/, "");
  if (normalized === SENTENCE_ASSEMBLY_HASH) return [];
  if (!normalized.startsWith(`${SENTENCE_ASSEMBLY_HASH}/`)) return null;
  try {
    const path = normalized
      .slice(SENTENCE_ASSEMBLY_HASH.length + 1)
      .split("/")
      .map(decodeURIComponent);
    return path.every((id) => id.length > 0) ? path : null;
  } catch {
    return null;
  }
}

export function resolveSentenceAssemblyPath(
  catalog: SentenceAssemblyCatalog,
  path: readonly string[]
): {
  current: SentenceAssemblyCatalogEntry | null;
  entries: SentenceAssemblyCatalogEntry[];
} | null {
  let entries = catalog.entries;
  let current: SentenceAssemblyCatalogEntry | null = null;
  for (const id of path) {
    const next = entries.find((entry) => entry.id === id);
    if (!next) return null;
    current = next;
    entries = next.kind === "part" ? [] : next.children;
  }
  return { current, entries };
}
