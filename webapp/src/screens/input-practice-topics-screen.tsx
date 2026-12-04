import TopicListScreen from "../components/topic-list-screen.tsx";
import { useLanguage } from "../app/language-context.ts";
import type { VoidHandler } from "../types/ui";

interface InputPracticeTopicsScreenProps {
  onClose: VoidHandler;
  onOpenTopic: (topicId: string) => void;
}

export default function InputPracticeTopicsScreen({
  onClose,
  onOpenTopic,
}: InputPracticeTopicsScreenProps) {
  const { pack } = useLanguage();
  return (
    <TopicListScreen
      title="Выбор темы"
      topics={pack.practice.inputTopicList}
      emptyTitle="Материалы скоро появятся"
      emptyText="Мы постепенно добавляем упражнения для этого языка."
      onClose={onClose}
      onOpenTopic={onOpenTopic}
    />
  );
}
