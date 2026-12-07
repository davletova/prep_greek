import { useId } from "react";
import type { LanguageId } from "../types/language.ts";
import type {
  SentenceAssemblyRuntimeQuestion,
  SentenceAssemblyTile,
} from "../types/sentence-assembly.ts";

interface Props {
  progress?: { current: number; total: number };
  question: SentenceAssemblyRuntimeQuestion;
  language: LanguageId;
  selectedTiles: readonly SentenceAssemblyTile[];
  bankSlots: readonly { tile: SentenceAssemblyTile; isSelected: boolean }[];
  hasChecked: boolean;
  isCorrect: boolean | null;
  correctAnswer: string | null;
  onSelectTile: (id: string) => void;
  onReturnTile: (id: string) => void;
}

export default function SentenceAssemblyExerciseCard({
  progress,
  question,
  language,
  selectedTiles,
  bankSlots,
  hasChecked,
  isCorrect,
  correctAnswer,
  onSelectTile,
  onReturnTile,
}: Props) {
  const answerLabel = useId();
  const bankLabel = useId();
  return (
    <section
      className="practice-card sentence-assembly-card"
      aria-label="Задание на сборку перевода"
    >
      {progress ? (
        <p
          className="sentence-assembly-card__progress"
          aria-label={`Задание ${progress.current} из ${progress.total}`}
        >
          {progress.current} / {progress.total}
        </p>
      ) : null}
      <div className="sentence-assembly-card__prompt">
        <p className="practice-card__question" lang="ru">
          {question.prompt}
        </p>
      </div>

      <section aria-labelledby={answerLabel}>
        <h2 className="sentence-assembly-card__label" id={answerLabel}>
          {language === "el" ? "Перевод на греческий" : "Перевод на английский"}
        </h2>
        <div
          className={`sentence-assembly-card__answer${hasChecked ? ` sentence-assembly-card__answer--${isCorrect ? "correct" : "wrong"}` : ""}`}
          lang={language}
        >
          {selectedTiles.length ? (
            <ol className="sentence-assembly-card__tiles" aria-label="Собранный ответ">
              {selectedTiles.map((tile) => (
                <li key={tile.id}>
                  <button
                    className="sentence-assembly-tile"
                    type="button"
                    disabled={hasChecked}
                    aria-label={`Убрать слово «${tile.text}» из ответа`}
                    onClick={() => onReturnTile(tile.id)}
                  >
                    {tile.text}
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <p className="sentence-assembly-card__placeholder" lang="ru">
              Нажимайте на слова ниже, чтобы составить перевод.
            </p>
          )}
        </div>
        {hasChecked && correctAnswer ? (
          <div
            className="sentence-assembly-card__correction"
            aria-label="Правильный перевод"
            aria-live="polite"
          >
            <p className="sentence-assembly-card__correct-answer" lang={language}>
              {correctAnswer}
            </p>
          </div>
        ) : null}
      </section>

      <section aria-labelledby={bankLabel}>
        <h2 className="sentence-assembly-card__label" id={bankLabel}>
          Слова
        </h2>
        <ul className="sentence-assembly-card__tiles" lang={language} aria-label="Банк слов">
          {bankSlots.map(({ tile, isSelected }) => (
            <li
              className={`sentence-assembly-slot${isSelected ? " sentence-assembly-slot--used" : ""}`}
              key={tile.id}
            >
              <button
                className={`sentence-assembly-tile${isSelected ? " sentence-assembly-tile--hidden" : ""}`}
                type="button"
                disabled={isSelected || hasChecked}
                aria-hidden={isSelected || undefined}
                aria-label={`Добавить слово «${tile.text}» в ответ`}
                onClick={() => onSelectTile(tile.id)}
              >
                {tile.text}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </section>
  );
}
