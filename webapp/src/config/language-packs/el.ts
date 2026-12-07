import type { LanguagePack } from "../../types/language.ts";
import type { InputPracticeTopicDefinition } from "../../types/practice-topic.ts";

const baseUrl = `${import.meta.env.BASE_URL}content/el/`;

const inputTopics = {
  alphaTypeVerbConjugation: {
    id: "alpha-type-verb-conjugation",
    kind: "input",
    title: "Спряжение глаголов",
    subtitle: "Введите правильную форму слова",
    url: `${baseUrl}practice/input/alpha_type_verb_conjugation_input.json`,
  },
  aboutMyself: {
    id: "about-myself",
    kind: "input",
    title: "О себе",
    subtitle: "Введите фразу на греческом",
    url: `${baseUrl}practice/input/about-myself.json`,
  },
  familyFriends: {
    id: "family-friends",
    kind: "input",
    title: "Семья и друзья",
    subtitle: "Введите перевод фразы",
    url: `${baseUrl}practice/input/family-friends.json`,
  },
  basicVerbsAndMovement: {
    id: "basic-verbs-and-movement",
    kind: "input",
    title: "Глаголы είμαι, έχω, κάνω и глаголы движения",
    subtitle: "Введите перевод фразы",
    url: `${baseUrl}practice/input/basic-verbs-and-movement.json`,
  },
} as const satisfies Record<string, InputPracticeTopicDefinition>;

export const greekLanguagePack = {
  id: "el",
  title: "Греческий",
  speechLocale: "el-GR",
  baseUrl,
  theory: {
    alphabet: { url: `${baseUrl}theory/alphabet.json` },
    diphthongs: { url: `${baseUrl}theory/diphthongs.json` },
  },
  practice: {
    availableModes: ["singleChoice", "input", "listening"],
    singleChoice: {
      indexUrl: `${baseUrl}practice/single_choice/index.json`,
      baseUrl: `${baseUrl}practice/single_choice/`,
    },
    listening: {
      indexUrl: `${baseUrl}practice/listening/index.json`,
      baseUrl: `${baseUrl}practice/listening/`,
    },
    sentenceAssembly: {
      indexUrl: `${baseUrl}practice/sentence_assembly/index.json`,
      baseUrl: `${baseUrl}practice/sentence_assembly/`,
    },
    inputTopics,
    inputTopicList: [
      inputTopics.alphaTypeVerbConjugation,
      inputTopics.aboutMyself,
      inputTopics.familyFriends,
      inputTopics.basicVerbsAndMovement,
    ],
  },
} as const satisfies LanguagePack;
