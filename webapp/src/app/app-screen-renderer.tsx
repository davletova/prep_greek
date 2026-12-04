import { useLanguage } from "./language-context.ts";
import ContentState from "../components/content-state.tsx";
import DetailScreenHeader from "../components/detail-screen-header.tsx";
import TabBar from "../components/tab-bar.tsx";
import AlphabetScreen from "../screens/alphabet-screen.tsx";
import DiphthongsScreen from "../screens/diphthongs-screen.tsx";
import HomeScreen from "../screens/home-screen.tsx";
import InputPracticeTopicScreen from "../screens/input-practice-topic-screen.tsx";
import ListeningPracticeTopicScreen from "../screens/listening-practice-topic-screen.tsx";
import ListeningPracticeTopicsScreen from "../screens/listening-practice-topics-screen.tsx";
import SingleChoicePracticeTopicScreen from "../screens/single-choice-practice-topic-screen.tsx";
import SingleChoicePracticeTopicsScreen from "../screens/single-choice-practice-topics-screen.tsx";
import SentenceAssemblyCatalogScreen from "../screens/sentence-assembly-catalog-screen.tsx";
import InputPracticeTopicsScreen from "../screens/input-practice-topics-screen.tsx";
import type { Screen, SpeakHandler, TabKey, VoidHandler } from "../types/ui.ts";
import type { PracticeContentState } from "./use-practice-content-state.ts";
import type { TheoryContentState } from "./use-theory-content-state.ts";

interface AppScreenRendererProps {
  screen: Screen;
  isHomeScreen: boolean;
  tab: TabKey;
  onTabChange: (tab: TabKey) => void;
  onOpenSentenceAssembly: VoidHandler;
  theory: TheoryContentState;
  practice: PracticeContentState;
  onExit: VoidHandler;
  onSpeak: SpeakHandler;
}

export default function AppScreenRenderer({
  screen,
  isHomeScreen,
  tab,
  onTabChange,
  onOpenSentenceAssembly,
  theory,
  practice,
  onExit,
  onSpeak,
}: AppScreenRendererProps) {
  const { pack } = useLanguage();
  return (
    <div className={`app ${isHomeScreen ? "" : "app--detail"}`}>
      {isHomeScreen ? (
        <HomeScreen
          tab={tab}
          onOpenAlphabet={theory.openAlphabet}
          onOpenDiphthongs={theory.openDiphthongs}
          onOpenSingleChoiceTopics={practice.openSingleChoiceTopics}
          onOpenInputTopics={practice.openInputTopics}
          onOpenListeningTopics={practice.openListeningTopics}
          onOpenSentenceAssembly={onOpenSentenceAssembly}
        />
      ) : screen === "practice-sentence-assembly" ? (
        <SentenceAssemblyCatalogScreen onExit={onExit} />
      ) : !pack.theory && (screen === "alphabet" || screen === "diphthongs") ? (
        <>
          <DetailScreenHeader title="Теория" onClose={onExit} />
          <main className="app__content">
            <ContentState
              title="Материалы скоро появятся"
              text="Теория для этого языка ещё не добавлена."
            />
          </main>
        </>
      ) : screen === "alphabet" ? (
        <AlphabetScreen
          alphabetState={theory.alphabetState}
          pageIndex={theory.pageIndex}
          onClose={onExit}
          onPrev={theory.prevAlphabetPage}
          onNext={theory.nextAlphabetPage}
          onRetry={theory.retryAlphabet}
          onSpeak={onSpeak}
        />
      ) : screen === "diphthongs" ? (
        <DiphthongsScreen
          diphthongsState={theory.diphthongsState}
          diphthongIndex={theory.diphthongIndex}
          onClose={onExit}
          onPrev={theory.prevDiphthong}
          onNext={theory.nextDiphthong}
          onRetry={theory.retryDiphthongs}
          onSpeak={onSpeak}
        />
      ) : screen === "practice-input-topics" ? (
        <InputPracticeTopicsScreen onClose={onExit} onOpenTopic={practice.openInputTopic} />
      ) : screen === "practice-input-topic" ? (
        <InputPracticeTopicScreen
          title={practice.selectedInputTopicTitle}
          topicState={practice.selectedInputTopicState}
          onClose={practice.closeInputTopic}
          onRetry={practice.retrySelectedInputTopic}
          onSpeak={onSpeak}
        />
      ) : screen === "practice-listening-topics" ? (
        <ListeningPracticeTopicsScreen
          topicsState={practice.listeningTopicListState}
          onClose={onExit}
          onRetry={practice.retryListeningTopics}
          onOpenTopic={practice.openListeningTopic}
        />
      ) : screen === "practice-listening-topic" ? (
        <ListeningPracticeTopicScreen
          title={practice.selectedListeningTopic?.title || "Аудирование"}
          topicState={practice.selectedListeningTopicState}
          onClose={practice.closeListeningTopic}
          onRetry={practice.retrySelectedListeningTopic}
          onSpeak={onSpeak}
        />
      ) : screen === "practice-single-choice-group" ? (
        <SingleChoicePracticeTopicsScreen
          title={practice.selectedSingleChoiceGroup?.title || "Существительные и прилагательные"}
          topicsState={practice.singleChoiceGroupTopicListState}
          onClose={practice.closeSingleChoiceGroup}
          onRetry={practice.retrySingleChoiceGroupTopics}
          onOpenTopic={practice.openSingleChoiceGroupTopic}
        />
      ) : screen === "practice-single-choice-topic" ? (
        <SingleChoicePracticeTopicScreen
          title={practice.selectedSingleChoiceTopic?.title || "Тренировка"}
          topicState={practice.selectedSingleChoiceTopicState}
          onClose={practice.closeSingleChoiceTopic}
          onRetry={practice.retrySelectedSingleChoiceTopic}
          onSpeak={onSpeak}
        />
      ) : (
        <SingleChoicePracticeTopicsScreen
          topicsState={practice.singleChoiceTopicListState}
          onClose={onExit}
          onRetry={practice.retrySingleChoiceTopics}
          onOpenTopic={practice.openSingleChoiceTopic}
        />
      )}

      {isHomeScreen ? <TabBar tab={tab} onChange={onTabChange} /> : null}
    </div>
  );
}
