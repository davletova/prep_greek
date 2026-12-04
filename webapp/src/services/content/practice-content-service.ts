import type { LanguagePack } from "../../types/language.ts";
import {
  inputPracticeTopics,
  listeningPracticeContent,
  singleChoicePracticeContent,
} from "../../config/practice-topics.ts";
import type {
  InputPracticeTopicDefinition,
  ListeningPracticeTopicDefinition,
  SingleChoicePracticeGroupDefinition,
  SingleChoicePracticeIndexEntry,
  SingleChoicePracticePlaceholderDefinition,
  SingleChoicePracticeTopicDefinition,
} from "../../types/practice-topic.ts";
import { loadJsonContent } from "../../lib/content-loader.ts";
import { loadSingleChoiceTopic } from "../../lib/exercises/load-single-choice-topic.ts";
import {
  inputExerciseArraySchema,
  inputExerciseCollectionSchema,
} from "../../schemas/exercises.ts";
import type { InputExercise } from "../../types/exercises.ts";
import type {
  ListeningPracticeTopic,
  SingleChoicePracticeTopic,
} from "../../types/practice-topic.ts";

export type SingleChoiceTopic = SingleChoicePracticeTopic;
export type ListeningTopic = ListeningPracticeTopic;

function normalizeInputExercises(content: unknown): InputExercise[] {
  const arrayResult = inputExerciseArraySchema.safeParse(content);
  if (arrayResult.success) {
    return arrayResult.data;
  }

  const collectionResult = inputExerciseCollectionSchema.safeParse(content);
  if (collectionResult.success) {
    return collectionResult.data.items;
  }

  throw new Error("Invalid input practice content format");
}

function isIndexEntryBase(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const entry = value as Record<string, unknown>;
  return (
    typeof entry.id === "string" &&
    typeof entry.title === "string" &&
    typeof entry.subtitle === "string"
  );
}

function isSingleChoicePracticeTopicDefinition(
  value: unknown
): value is SingleChoicePracticeTopicDefinition {
  return isIndexEntryBase(value) && typeof value.fileName === "string";
}

function isSingleChoicePracticeGroupDefinition(
  value: unknown
): value is SingleChoicePracticeGroupDefinition {
  return isIndexEntryBase(value) && typeof value.indexFileName === "string";
}

function isSingleChoicePracticePlaceholderDefinition(
  value: unknown
): value is SingleChoicePracticePlaceholderDefinition {
  return (
    isIndexEntryBase(value) &&
    value.disabled === true &&
    value.fileName === undefined &&
    value.indexFileName === undefined
  );
}

function normalizeSingleChoiceTopicIndex(
  content: unknown,
  baseUrl: string
): SingleChoicePracticeTopicDefinition[] {
  if (!Array.isArray(content) || !content.every(isSingleChoicePracticeTopicDefinition)) {
    throw new Error("Invalid single-choice practice index format");
  }

  return content.map((topic) => ({ ...topic, baseUrl }));
}

function normalizeSingleChoiceRootIndex(
  content: unknown,
  baseUrl: string
): SingleChoicePracticeIndexEntry[] {
  if (
    !Array.isArray(content) ||
    !content.every(
      (entry) =>
        isSingleChoicePracticeTopicDefinition(entry) ||
        isSingleChoicePracticeGroupDefinition(entry) ||
        isSingleChoicePracticePlaceholderDefinition(entry)
    )
  ) {
    throw new Error("Invalid single-choice practice index format");
  }

  return content.map((entry) => ({ ...entry, baseUrl }));
}

function getGroupBaseUrl(group: SingleChoicePracticeGroupDefinition): string {
  const parentBaseUrl = group.baseUrl ?? singleChoicePracticeContent.baseUrl;
  const lastSlashIndex = group.indexFileName.lastIndexOf("/");
  const relativeDirectory =
    lastSlashIndex === -1 ? "" : group.indexFileName.slice(0, lastSlashIndex + 1);

  return `${parentBaseUrl}${relativeDirectory}`;
}

export function loadSingleChoiceTopicDefinitions(
  config: LanguagePack["practice"]["singleChoice"] = singleChoicePracticeContent
): Promise<SingleChoicePracticeIndexEntry[]> {
  return loadJsonContent<unknown>(config.indexUrl).then((content) =>
    normalizeSingleChoiceRootIndex(content, config.baseUrl)
  );
}

export function loadSingleChoiceGroupTopicDefinitions(
  group: SingleChoicePracticeGroupDefinition
): Promise<SingleChoicePracticeIndexEntry[]> {
  const parentBaseUrl = group.baseUrl ?? singleChoicePracticeContent.baseUrl;

  return loadJsonContent<unknown>(`${parentBaseUrl}${group.indexFileName}`).then((content) =>
    normalizeSingleChoiceRootIndex(content, getGroupBaseUrl(group))
  );
}

export function loadListeningTopicDefinitions(
  config: LanguagePack["practice"]["listening"] = listeningPracticeContent
): Promise<ListeningPracticeTopicDefinition[]> {
  return loadJsonContent<unknown>(config.indexUrl).then((content) =>
    normalizeSingleChoiceTopicIndex(content, config.baseUrl)
  );
}

export async function loadSingleChoicePracticeTopic(
  topic: SingleChoicePracticeTopicDefinition
): Promise<SingleChoiceTopic> {
  const collection = await loadSingleChoiceTopic(
    `${topic.baseUrl ?? singleChoicePracticeContent.baseUrl}${topic.fileName}`,
    topic.title
  );

  return {
    id: topic.id,
    kind: "single-choice" as const,
    fileName: topic.fileName,
    title: topic.title,
    subtitle: topic.subtitle,
    collection,
  };
}

export async function loadListeningPracticeTopic(
  topic: ListeningPracticeTopicDefinition
): Promise<ListeningTopic> {
  const collection = await loadSingleChoiceTopic(
    `${topic.baseUrl ?? listeningPracticeContent.baseUrl}${topic.fileName}`,
    topic.title
  );

  return {
    id: topic.id,
    kind: "listening" as const,
    fileName: topic.fileName,
    title: topic.title,
    subtitle: topic.subtitle,
    collection,
  };
}

export function loadInputPracticeTopic(
  topic: InputPracticeTopicDefinition
): Promise<InputExercise[]> {
  return loadJsonContent<unknown>(topic.url).then(normalizeInputExercises);
}

export function loadAlphaTypeVerbConjugationInput(): Promise<InputExercise[]> {
  return loadInputPracticeTopic(inputPracticeTopics.alphaTypeVerbConjugation);
}
