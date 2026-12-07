import type { LanguagePack } from "../../types/language.ts";

const baseUrl = `${import.meta.env.BASE_URL}content/en/`;

export const englishLanguagePack = {
  id: "en",
  title: "Английский",
  speechLocale: "en-US",
  baseUrl,
  theory: null,
  practice: {
    availableModes: ["sentenceAssembly"],
    singleChoice: {
      indexUrl: `${baseUrl}practice/single_choice/index.json`,
      baseUrl: `${baseUrl}practice/single_choice/`,
    },
    listening: {
      indexUrl: `${baseUrl}practice/listening/index.json`,
      baseUrl: `${baseUrl}practice/listening/`,
    },
    inputTopicList: [],
    sentenceAssembly: {
      indexUrl: `${baseUrl}practice/sentence_assembly/index.json`,
      baseUrl: `${baseUrl}practice/sentence_assembly/`,
    },
  },
} as const satisfies LanguagePack;
