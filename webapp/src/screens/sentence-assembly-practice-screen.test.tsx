import { act, create, type ReactTestRenderer, type ReactTestInstance } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageContext } from "../app/language-context.ts";
import { englishLanguagePack } from "../config/language-packs/en.ts";
import { sentenceAssemblyPackageSchema } from "../schemas/sentence-assembly.ts";
import { tokenizeSentenceAssemblyText } from "../lib/exercises/sentence-assembly-text.ts";
import { createEmptyPracticeStats } from "../lib/practice-stats.ts";
import { recordPracticeAnswer } from "../lib/practice-stats-storage.ts";
import pilot from "../../content-source/general-english/subtopics/daily_life.habits/parts/3.json";
import SentenceAssemblyPracticeScreen from "./sentence-assembly-practice-screen.tsx";
import type { SentenceAssemblyPartDefinition } from "../types/sentence-assembly-catalog.ts";
import type { SentenceAssemblyPackage } from "../types/sentence-assembly.ts";
import type { LoadableState } from "../types/ui.ts";

vi.mock("../lib/practice-stats-storage.ts", () => ({ recordPracticeAnswer: vi.fn() }));
const target = sentenceAssemblyPackageSchema
  .parse(pilot)
  .exercises.find((item) => item.expression === "stick to a routine")!;
const content: SentenceAssemblyPackage = {
  subtopic_id: "daily_life.habits",
  part: 3,
  exercises: [target],
};
const part: SentenceAssemblyPartDefinition = {
  id: "daily_life.habits.p3",
  kind: "part",
  subtopic_id: content.subtopic_id,
  title: "Часть 3 · Применение",
  subtitle: "1 задание",
  part: 3,
  fileName: "daily_life.habits/parts/3.json",
  status: "pilot",
  exercise_count: 1,
  expected_exercise_count: 18,
};
const success: LoadableState<SentenceAssemblyPackage> = {
  status: "success",
  data: content,
  error: "",
};
const mounted: ReactTestRenderer[] = [];

function mount(initial = success) {
  const onClose = vi.fn();
  const onRetry = vi.fn();
  const view = (state: LoadableState<SentenceAssemblyPackage>, definition = part) => (
    <LanguageContext.Provider
      value={{ pack: englishLanguagePack, isSaving: false, error: "", changeLanguage: vi.fn() }}
    >
      <SentenceAssemblyPracticeScreen
        part={definition}
        state={state}
        onClose={onClose}
        onRetry={onRetry}
      />
    </LanguageContext.Provider>
  );
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(view(initial));
  });
  mounted.push(renderer);
  return {
    root: renderer.root,
    onClose,
    onRetry,
    update(state: LoadableState<SentenceAssemblyPackage>, definition = part) {
      act(() => {
        renderer.update(view(state, definition));
      });
    },
  };
}
function buttons(root: ReactTestInstance) {
  return root.findByProps({ "aria-label": "Банк слов" }).findAllByType("button");
}
function add(root: ReactTestInstance, text: string) {
  const button = buttons(root).find((item) => item.props.children === text && !item.props.disabled);
  if (!button) throw new Error(`Missing available tile: ${text}`);
  act(() => {
    button.props.onClick();
  });
}
function action(root: ReactTestInstance, label: string) {
  return root.findAllByType("button").find((button) => button.props.children === label)!;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(recordPracticeAnswer).mockResolvedValue(createEmptyPracticeStats());
  vi.stubGlobal("window", {
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
  });
});
afterEach(() => {
  act(() => {
    for (const renderer of mounted.splice(0)) renderer.unmount();
  });
  vi.unstubAllGlobals();
});

describe("Sentence Assembly practice screen", () => {
  it("renders the Russian prompt, empty answer, all word tiles and disabled check", () => {
    const { root, onClose } = mount();
    expect(
      root
        .findAllByType("p")
        .some((node) => node.props.lang === "ru" && node.props.children === target.example_ru)
    ).toBe(true);
    expect(buttons(root)).toHaveLength(
      tokenizeSentenceAssemblyText(target.example).length + target.distractors.length
    );
    expect(action(root, "Проверить").props.disabled).toBe(true);
    expect(root.findAllByProps({ "aria-label": "Правильный перевод" })).toHaveLength(0);
    expect(root.findAllByProps({ className: "sentence-assembly-card__answer" })).toHaveLength(1);
    expect(root.findAllByProps({ "aria-label": "Собранный ответ" })).toHaveLength(0);
    expect(root.findAllByProps({ className: "sentence-assembly-card__placeholder" })).toHaveLength(
      1
    );
    act(() => {
      root.findByProps({ "aria-label": "Закрыть" }).props.onClick();
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("leaves blank bank slots, returns words and handles repeated words independently", () => {
    const { root } = mount();
    const originalOrder = buttons(root).map((button) => button.props.children);
    add(root, "to");
    add(root, "to");
    const answer = root.findByProps({ "aria-label": "Собранный ответ" });
    expect(answer.findAllByType("button").map((button) => button.props.children)).toEqual([
      "to",
      "to",
    ]);
    expect(buttons(root).map((button) => button.props.children)).toEqual(originalOrder);
    expect(buttons(root).filter((button) => button.props["aria-hidden"] === true)).toHaveLength(2);
    expect(action(root, "Проверить").props.disabled).toBe(false);
    act(() => {
      answer.findAllByType("button")[0]!.props.onClick();
    });
    expect(buttons(root).filter((button) => button.props["aria-hidden"] === true)).toHaveLength(1);
    act(() => {
      root
        .findByProps({ "aria-label": "Собранный ответ" })
        .findAllByType("button")[0]!
        .props.onClick();
    });
    expect(action(root, "Проверить").props.disabled).toBe(true);
    expect(buttons(root).map((button) => button.props.children)).toEqual(originalOrder);
  });

  it("allows checking an incomplete answer, locks editing and advances to a fresh attempt", () => {
    const { root } = mount();
    add(root, "i");
    act(() => {
      action(root, "Проверить").props.onClick();
    });
    expect(root.findAllByProps({ role: "status" })).toHaveLength(0);
    expect(
      root.findAllByType("p").some((node) => String(node.props.children).includes("Есть ошибка"))
    ).toBe(false);
    expect(
      root.findAllByProps({
        className: "sentence-assembly-card__answer sentence-assembly-card__answer--wrong",
      })
    ).toHaveLength(1);
    const correction = root.findByProps({ className: "sentence-assembly-card__correct-answer" });
    expect(correction.props.children).toBe(target.example);
    expect(correction.props.lang).toBe("en");
    expect(action(root, "Дальше").props.className).toContain("sentence-assembly-flow__next--wrong");
    expect(buttons(root).every((button) => button.props.disabled)).toBe(true);
    expect(
      root.findByProps({ "aria-label": "Собранный ответ" }).findByType("button").props.disabled
    ).toBe(true);
    expect(action(root, "Дальше").props.disabled).toBe(false);
    act(() => {
      action(root, "Дальше").props.onClick();
    });
    expect(action(root, "Проверить").props.disabled).toBe(true);
    expect(root.findAllByProps({ "aria-label": "Собранный ответ" })).toHaveLength(0);
    expect(recordPracticeAnswer).toHaveBeenCalledExactlyOnceWith(false);
  });

  it("can assemble and check the complete canonical answer without reordering the bank", () => {
    const { root } = mount();
    const originalOrder = buttons(root).map((button) => button.props.children);
    for (const token of tokenizeSentenceAssemblyText(target.example)) add(root, token);
    expect(
      root
        .findByProps({ "aria-label": "Собранный ответ" })
        .findAllByType("button")
        .map((button) => button.props.children)
    ).toEqual(tokenizeSentenceAssemblyText(target.example));
    expect(buttons(root).map((button) => button.props.children)).toEqual(originalOrder);
    act(() => {
      action(root, "Проверить").props.onClick();
    });
    expect(action(root, "Дальше").props.disabled).toBe(false);
    expect(action(root, "Дальше").props.className).toContain(
      "sentence-assembly-flow__next--correct"
    );
    expect(root.findAllByProps({ role: "status" })).toHaveLength(0);
    expect(
      root
        .findAllByType("p")
        .some(
          (node) => node.props.children === "Верно!" || node.props.children === "Правильный перевод"
        )
    ).toBe(false);
    expect(
      root.findAllByProps({
        className: "sentence-assembly-card__answer sentence-assembly-card__answer--correct",
      })
    ).toHaveLength(1);
    expect(
      root.findByProps({ className: "sentence-assembly-card__correct-answer" }).props.children
    ).toBe(target.example);
    expect(recordPracticeAnswer).toHaveBeenCalledExactlyOnceWith(true);
  });

  it("marks an accepted alternative green and still shows the canonical answer", () => {
    const { root } = mount();
    const alternative = target.alternative_examples[0]!;
    for (const token of tokenizeSentenceAssemblyText(alternative)) add(root, token);
    act(() => {
      action(root, "Проверить").props.onClick();
    });
    expect(action(root, "Дальше").props.className).toContain(
      "sentence-assembly-flow__next--correct"
    );
    expect(
      root
        .findByProps({ "aria-label": "Собранный ответ" })
        .findAllByType("button")
        .map((button) => button.props.children)
    ).toEqual(tokenizeSentenceAssemblyText(alternative));
    expect(
      root.findByProps({ className: "sentence-assembly-card__correct-answer" }).props.children
    ).toBe(target.example);
  });

  it("keeps a checked result and one correction on repeated clicks, then clears all feedback on next", () => {
    const { root } = mount();
    add(root, "i");
    const check = action(root, "Проверить").props.onClick;
    act(() => {
      check();
      check();
    });
    act(() => {
      check();
    });
    expect(root.findAllByProps({ "aria-label": "Правильный перевод" })).toHaveLength(1);
    expect(
      root.findByProps({ "aria-label": "Собранный ответ" }).findByType("button").props.children
    ).toBe("i");
    expect(action(root, "Дальше").props.className).toContain("sentence-assembly-flow__next--wrong");
    const next = action(root, "Дальше").props.onClick;
    act(() => {
      next();
      next();
    });
    act(() => {
      check();
    });
    expect(root.findAllByProps({ "aria-label": "Правильный перевод" })).toHaveLength(0);
    expect(root.findAllByProps({ role: "status" })).toHaveLength(0);
    expect(action(root, "Проверить").props.disabled).toBe(true);
    expect(action(root, "Проверить").props.className).toBe("nav-button nav-button--primary");
    expect(recordPracticeAnswer).toHaveBeenCalledExactlyOnceWith(false);
  });

  it("does not show stale questions while another part loads and supports retry", () => {
    const screen = mount();
    add(screen.root, "i");
    screen.update(success, { ...part, id: "daily_life.habits.p2", part: 2 });
    expect(screen.root.findAllByProps({ "aria-label": "Банк слов" })).toHaveLength(0);
    screen.update({ status: "error", data: null, error: "HTTP 500" });
    const retry = action(screen.root, "Попробовать снова");
    act(() => {
      retry.props.onClick();
    });
    expect(screen.onRetry).toHaveBeenCalledTimes(1);
    screen.update(success);
    expect(action(screen.root, "Проверить").props.disabled).toBe(true);
  });

  it("handles an empty part without showing exercise controls", () => {
    const { root } = mount({ status: "success", data: { ...content, exercises: [] }, error: "" });
    expect(root.findAllByProps({ "aria-label": "Банк слов" })).toHaveLength(0);
    expect(root.findAllByType("button")).toHaveLength(1);
    expect(root.findByProps({ className: "content-state__title" }).props.children).toBe(
      "Материалы скоро появятся"
    );
  });
});
