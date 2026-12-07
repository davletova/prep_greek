import type { SentenceAssemblyContentConfig } from "./sentence-assembly-catalog.ts";
import type { InputPracticeTopicDefinition } from "./practice-topic.ts";

export type LanguageId = "el" | "en";
export type SpeechLocale = "el-GR" | "en-US";

export interface LanguagePack {
  id: LanguageId;
  title: string;
  speechLocale: SpeechLocale;
  baseUrl: string;
  theory: {
    alphabet: { url: string };
    diphthongs: { url: string };
  } | null;
  practice: {
    availableModes?: readonly ("singleChoice" | "input" | "listening" | "sentenceAssembly")[];
    singleChoice: { indexUrl: string; baseUrl: string };
    listening: { indexUrl: string; baseUrl: string };
    inputTopics?: Readonly<Record<string, InputPracticeTopicDefinition>>;
    inputTopicList: readonly InputPracticeTopicDefinition[];
    sentenceAssembly: SentenceAssemblyContentConfig;
  };
}
