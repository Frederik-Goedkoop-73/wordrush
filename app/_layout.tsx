/**
 * App shell: installs device services, loads the save, parses the dictionary
 * and prepares the first board while the native splash screen is still up,
 * so the home screen appears ready to play with no extra loading screen.
 */
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AchievementToastHost } from '../src/components/ui/AchievementToast';
import { loadBundledDictionary } from '../src/dictionary/dictionaryService';
import { useAppLifecycle } from '../src/hooks/useAppLifecycle';
import { services } from '../src/services';
import { installAppServices } from '../src/services/createAppServices';
import { useGameStore } from '../src/store/gameStore';
import { usePlayerStore } from '../src/store/playerStore';
import { bindSettingsToServices, useReducedMotion } from '../src/store/settingsStore';
import { colors } from '../src/theme/colors';
import { createLogger } from '../src/utils/logger';
import { perfMetrics } from '../src/utils/perfMetrics';

const log = createLogger('boot');

installAppServices();
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

async function boot(): Promise<void> {
  const t0 = performance.now();
  await usePlayerStore.getState().init();
  const t1 = performance.now();
  const dict = loadBundledDictionary();
  dict.warmUp();
  const t2 = performance.now();
  useGameStore.getState().prepareNextBoard();
  const t3 = performance.now();
  bindSettingsToServices();
  // Audio preloading continues after the splash hides; sounds are tiny.
  void services().audio.init();
  log.info('boot complete', {
    loadSaveMs: Math.round(t1 - t0),
    dictionaryMs: Math.round(t2 - t1),
    firstBoardMs: Math.round(t3 - t2),
    words: dict.size,
  });
  perfMetrics.boot = { loadSaveMs: t1 - t0, dictionaryMs: t2 - t1, firstBoardMs: t3 - t2 };
}

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    boot()
      .catch((e) => log.error('boot failed', { error: String(e) }))
      .finally(() => {
        setReady(true);
        void SplashScreen.hideAsync().catch(() => undefined);
      });
  }, []);

  useAppLifecycle(
    () => {
      services().audio.setMusicRequested(false);
      void services().saves.flush();
    },
    () => {
      services().audio.setMusicRequested(true);
      // Quests may have expired while the app was in the background.
      usePlayerStore.getState().refreshQuests();
    },
  );

  useEffect(() => {
    if (ready) services().audio.setMusicRequested(true);
  }, [ready]);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        {ready && (
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.background },
              animation: reducedMotion ? 'none' : 'fade',
              animationDuration: 180,
            }}
          >
            <Stack.Screen name="game" options={{ gestureEnabled: false, animation: 'none' }} />
            <Stack.Screen name="results" options={{ gestureEnabled: false }} />
            <Stack.Screen name="quests" />
          </Stack>
        )}
        <AchievementToastHost reducedMotion={reducedMotion} />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: colors.background } });
