import { useCallback } from "react";
import AppScreenRenderer from "./app/app-screen-renderer.tsx";
import LanguageProvider from "./app/language-provider.tsx";
import { useLanguage } from "./app/language-context.ts";
import { homeTabForScreen } from "./app/screen-hash-router.ts";
import { useHomeNavigation } from "./app/use-home-navigation.ts";
import { usePracticeContentState } from "./app/use-practice-content-state.ts";
import { useScreenNavigation } from "./app/use-screen-navigation.ts";
import { useTelegramTheme } from "./app/use-telegram-theme.ts";
import { useTelegramWebAppReady } from "./app/use-telegram-web-app-ready.ts";
import { useTheoryContentState } from "./app/use-theory-content-state.ts";
import { speakText } from "./lib/speech.ts";
import type { SpeechOptions, TabKey } from "./types/ui.ts";

function AppSession({ tab, setTab }: { tab: TabKey; setTab: (tab: TabKey) => void }) {
  const { pack } = useLanguage();
  const { screen, setScreen, isHomeScreen, exitToHome: handleExit } = useScreenNavigation();
  const theory = useTheoryContentState(screen, setScreen);
  const practice = usePracticeContentState(screen, setScreen);
  const onSpeak = useCallback(
    (text: string, options?: SpeechOptions) =>
      speakText(text, options?.lang ?? pack.speechLocale, options),
    [pack.speechLocale]
  );

  const handleExitWithHomeTab = () => {
    setTab(homeTabForScreen(screen));
    handleExit();
  };

  return (
    <AppScreenRenderer
      screen={screen}
      isHomeScreen={isHomeScreen}
      tab={tab}
      onTabChange={setTab}
      onOpenSentenceAssembly={() => setScreen("practice-sentence-assembly")}
      theory={theory}
      practice={practice}
      onExit={handleExitWithHomeTab}
      onSpeak={onSpeak}
    />
  );
}

function LanguageApp() {
  const { pack } = useLanguage();
  const { tab, setTab } = useHomeNavigation();
  return <AppSession key={pack.id} tab={tab} setTab={setTab} />;
}

export default function App() {
  useTelegramTheme();
  useTelegramWebAppReady();
  return (
    <LanguageProvider>
      <LanguageApp />
    </LanguageProvider>
  );
}
