import { useCallback } from "react";
import { useLanguage } from "../app/language-context.ts";
import {
  resolveSentenceAssemblyPath,
  sentenceAssemblyGroups,
  sentenceAssemblyParentPath,
} from "../app/sentence-assembly-navigation.ts";
import { useSentenceAssemblyNavigation } from "../app/use-sentence-assembly-navigation.ts";
import ContentState from "../components/content-state.tsx";
import DetailScreenHeader from "../components/detail-screen-header.tsx";
import TopicListScreen from "../components/topic-list-screen.tsx";
import { useLoadableContent } from "../hooks/use-loadable-content.ts";
import {
  loadSentenceAssemblyCatalog,
  loadSentenceAssemblyPart,
} from "../services/content/sentence-assembly-content-service.ts";
import type { VoidHandler } from "../types/ui.ts";
import SentenceAssemblyPracticeScreen from "./sentence-assembly-practice-screen.tsx";

export default function SentenceAssemblyCatalogScreen({ onExit }: { onExit: VoidHandler }) {
  const { pack } = useLanguage();
  const config = pack.practice.sentenceAssembly;
  const { path, navigate } = useSentenceAssemblyNavigation();
  const loadCatalog = useCallback(() => loadSentenceAssemblyCatalog(config), [config]);
  const { state, retry } = useLoadableContent(true, loadCatalog, pack.id);
  const resolved = state.data ? resolveSentenceAssemblyPath(state.data, path) : null;
  const current = resolved?.current;
  const showGroups = !current || current.kind === "domain" || current.kind === "block";
  const groups = state.data ? sentenceAssemblyGroups(state.data) : [];
  const part = current?.kind === "part" ? current : null;
  const loadPart = useCallback(() => {
    if (!part) return Promise.reject(new Error("Часть не выбрана."));
    return loadSentenceAssemblyPart(config, part);
  }, [config, part]);
  const { state: partState, retry: retryPart } = useLoadableContent(
    Boolean(part),
    loadPart,
    `${pack.id}:${part?.id ?? ""}`
  );
  const back = () => {
    if (showGroups || !state.data) onExit();
    else navigate(sentenceAssemblyParentPath(state.data, path), true);
  };

  if (state.status === "success" && !resolved) {
    return (
      <>
        <DetailScreenHeader title="Собери перевод" onClose={onExit} />
        <main className="app__content">
          <ContentState
            title="Раздел не найден"
            text="Возможно, каталог обновился. Выберите раздел заново."
            actionLabel="К каталогу"
            onAction={() => navigate([], true)}
          />
        </main>
      </>
    );
  }
  if (part) {
    return (
      <SentenceAssemblyPracticeScreen
        key={`${pack.id}:${part.id}`}
        part={part}
        state={partState}
        onClose={back}
        onRetry={retryPart}
      />
    );
  }
  return (
    <TopicListScreen
      title={showGroups ? "Собери перевод" : (current?.title ?? "Собери перевод")}
      topics={showGroups ? groups.map(({ group }) => group) : (resolved?.entries ?? [])}
      status={state.status === "idle" ? "loading" : state.status}
      error={state.error}
      onClose={back}
      onOpenTopic={(id) => {
        if (showGroups) {
          const selected = groups.find(({ group }) => group.id === id);
          if (selected) navigate(selected.path);
        } else navigate([...path, id]);
      }}
      onRetry={retry}
      loadingText="Подготавливаем каталог «Собери перевод»."
      emptyTitle="Материалы скоро появятся"
      emptyText="Для этого языка или раздела пока нет доступных заданий."
    />
  );
}
