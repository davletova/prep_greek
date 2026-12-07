import { useLanguage } from "../app/language-context.ts";
import type { VoidHandler } from "../types/ui";

interface PracticeHomeScreenProps {
  onOpenSingleChoiceTopics: VoidHandler;
  onOpenInputTopics: VoidHandler;
  onOpenListeningTopics: VoidHandler;
  onOpenSentenceAssembly: VoidHandler;
}

export default function PracticeHomeScreen({
  onOpenSingleChoiceTopics,
  onOpenInputTopics,
  onOpenListeningTopics,
  onOpenSentenceAssembly,
}: PracticeHomeScreenProps) {
  const { pack } = useLanguage();
  const available = (mode: "singleChoice" | "input" | "listening" | "sentenceAssembly") =>
    !pack.practice.availableModes || pack.practice.availableModes.includes(mode);
  return (
    <>
      <header className="app__header">
        <h1 className="app__title">Практика</h1>
      </header>

      <main className="app__content app__content--profile">
        {available("singleChoice") ? (
          <button className="card-button" type="button" onClick={onOpenSingleChoiceTopics}>
            <div className="card-button__text">
              <span className="card-button__title">Тесты</span>
              <span className="card-button__subtitle">Выберите правильный ответ</span>
            </div>
            <span className="card-button__chevron">›</span>
          </button>
        ) : null}

        {available("input") ? (
          <button className="card-button" type="button" onClick={onOpenInputTopics}>
            <div className="card-button__text">
              <span className="card-button__title">
                {pack.id === "el" ? "Напиши на греческом" : "Напиши на английском"}
              </span>
              <span className="card-button__subtitle">Введите ответ самостоятельно</span>
            </div>
            <span className="card-button__chevron">›</span>
          </button>
        ) : null}

        {available("sentenceAssembly") ? (
          <button className="card-button" type="button" onClick={onOpenSentenceAssembly}>
            <div className="card-button__text">
              <span className="card-button__title">Собери перевод</span>
              <span className="card-button__subtitle">Составьте перевод из предложенных слов</span>
            </div>
            <span className="card-button__chevron">›</span>
          </button>
        ) : null}

        {available("listening") ? (
          <button className="card-button" type="button" onClick={onOpenListeningTopics}>
            <div className="card-button__text">
              <span className="card-button__title">Аудирование</span>
              <span className="card-button__subtitle">Слушайте речь и выбирайте ответ</span>
            </div>
            <span className="card-button__chevron">›</span>
          </button>
        ) : null}
      </main>
    </>
  );
}
