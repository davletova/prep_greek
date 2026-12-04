import { loadJsonContent } from "../../lib/content-loader.ts";
import { sentenceAssemblyCatalogSchema } from "../../schemas/sentence-assembly-catalog.ts";
import { sentenceAssemblyPackageSchema } from "../../schemas/sentence-assembly.ts";
import type {
  SentenceAssemblyCatalog,
  SentenceAssemblyContentConfig,
  SentenceAssemblyPartDefinition,
} from "../../types/sentence-assembly-catalog.ts";
import type { SentenceAssemblyPackage } from "../../types/sentence-assembly.ts";

export async function loadSentenceAssemblyCatalog(
  config: SentenceAssemblyContentConfig
): Promise<SentenceAssemblyCatalog> {
  const content = await loadJsonContent<unknown>(config.indexUrl);
  const result = sentenceAssemblyCatalogSchema.safeParse(content);
  if (!result.success) throw new Error("Некорректный каталог «Собери перевод».");
  return result.data;
}

export async function loadSentenceAssemblyPart(
  config: SentenceAssemblyContentConfig,
  part: SentenceAssemblyPartDefinition
): Promise<SentenceAssemblyPackage> {
  const content = await loadJsonContent<unknown>(`${config.baseUrl}${part.fileName}`);
  const result = sentenceAssemblyPackageSchema.safeParse(content);
  if (!result.success) throw new Error("Некорректный формат заданий «Собери перевод».");
  if (
    result.data.subtopic_id !== part.subtopic_id ||
    result.data.part !== part.part ||
    result.data.exercises.length !== part.exercise_count
  ) {
    throw new Error("Задания не соответствуют выбранной части каталога.");
  }
  return result.data;
}
