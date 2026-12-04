export interface SentenceAssemblySense {
  expression: string;
  sense_key: string;
  meaning_ru: string;
}

/** The exact eight-field source contract; no runtime or navigation fields. */
export interface SentenceAssemblyExercise extends SentenceAssemblySense {
  id: string;
  example: string;
  example_ru: string;
  alternative_examples: string[];
  distractors: string[];
}

export interface SentenceAssemblyPackage {
  subtopic_id: string;
  part: 1 | 2 | 3;
  exercises: SentenceAssemblyExercise[];
}

export interface SentenceAssemblyTile {
  id: string;
  text: string;
}

/** Safe to render during an attempt: no answers, target expression or hints. */
export interface SentenceAssemblyRuntimeQuestion {
  id: string;
  prompt: string;
  tiles: SentenceAssemblyTile[];
}
