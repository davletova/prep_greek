import { useLanguage } from "../app/language-context.ts";
import ContentState from "../components/content-state.tsx";
import PracticeScreenShell from "../components/practice-screen-shell.tsx";
import SentenceAssemblyExerciseCard from "../components/sentence-assembly-exercise-card.tsx";
import { useDelayedLoading } from "../hooks/use-delayed-loading.ts";
import { useSentenceAssemblyPracticeState } from "../hooks/use-sentence-assembly-practice-state.ts";
import type { SentenceAssemblyPartDefinition } from "../types/sentence-assembly-catalog.ts";
import type {
  SentenceAssemblyExercise,
  SentenceAssemblyPackage,
} from "../types/sentence-assembly.ts";
import type { LoadableState, VoidHandler } from "../types/ui.ts";

interface Props {
  part: SentenceAssemblyPartDefinition;
  state: LoadableState<SentenceAssemblyPackage>;
  onClose: VoidHandler;
  onRetry: VoidHandler;
}
const EMPTY_EXERCISES: readonly SentenceAssemblyExercise[] = [];

export default function SentenceAssemblyPracticeScreen({ part, state, onClose, onRetry }: Props) {
  const { pack } = useLanguage();
  // While a different part is loading, never render the previous package's questions.
  const content =
    state.status === "success" &&
    state.data?.subtopic_id === part.subtopic_id &&
    state.data.part === part.part
      ? state.data
      : null;
  const loading =
    state.status === "idle" ||
    state.status === "loading" ||
    (state.status === "success" && !content);
  const showLoading = useDelayedLoading(loading);
  const practice = useSentenceAssemblyPracticeState(
    content?.exercises ?? EMPTY_EXERCISES,
    `${pack.id}:${part.id}`
  );
  return (
    <PracticeScreenShell
      title="Собери перевод"
      mainClassName="sentence-assembly-flow"
      onClose={onClose}
    >
      {loading ? (
        showLoading ? (
          <ContentState title="Загружаем задания…" />
        ) : null
      ) : state.status === "error" ? (
        <ContentState
          title="Не удалось загрузить часть"
          text={state.error}
          tone="error"
          actionLabel="Попробовать снова"
          onAction={onRetry}
        />
      ) : !practice.question ? (
        <ContentState
          title="Материалы скоро появятся"
          text="В этой части пока нет доступных заданий."
        />
      ) : (
        <>
          <div className="sentence-assembly-flow__heading">
            <p className="sentence-assembly-flow__part">{part.title}</p>
            <p
              className="sentence-assembly-flow__progress"
              aria-label={`Задание ${practice.currentIndex + 1} из ${practice.exerciseCount}`}
            >
              {practice.currentIndex + 1} / {practice.exerciseCount}
            </p>
          </div>
          <SentenceAssemblyExerciseCard
            question={practice.question}
            language={pack.id}
            selectedTiles={practice.selectedTiles}
            bankSlots={practice.bankSlots}
            hasChecked={practice.hasChecked}
            isCorrect={practice.isCorrect}
            correctAnswer={practice.correctAnswer}
            onSelectTile={practice.selectTile}
            onReturnTile={practice.returnTile}
          />
          <div className="sentence-assembly-flow__actions">
            <button
              className={`nav-button ${practice.hasChecked ? `sentence-assembly-flow__next--${practice.isCorrect ? "correct" : "wrong"}` : "nav-button--primary"}`}
              type="button"
              disabled={practice.hasChecked ? !practice.canNext : !practice.canCheck}
              onClick={practice.hasChecked ? practice.nextQuestion : practice.checkAnswer}
            >
              {practice.hasChecked ? "Дальше" : "Проверить"}
            </button>
          </div>
        </>
      )}
    </PracticeScreenShell>
  );
}
