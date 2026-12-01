import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { ComboIndicator } from '../src/components/game/ComboIndicator';
import { CurrentWord } from '../src/components/game/CurrentWord';
import { FoundWords } from '../src/components/game/FoundWords';
import { GameBoard, type GameBoardHandle } from '../src/components/game/GameBoard';
import { GameTimer } from '../src/components/game/GameTimer';
import { ScoreDisplay } from '../src/components/game/ScoreDisplay';
import { WordFeedback } from '../src/components/game/WordFeedback';
import { Avatar } from '../src/components/ui/Avatar';
import { Button } from '../src/components/ui/Button';
import { NavIcon } from '../src/components/ui/NavIcon';
import { Screen } from '../src/components/ui/Screen';
import { GAME_MODES } from '../src/config/gameConfig';
import { useCosmetics } from '../src/hooks/useCosmetics';
import { useGameSession } from '../src/hooks/useGameSession';
import { useGameStore } from '../src/store/gameStore';
import { useReducedMotion } from '../src/store/settingsStore';
import { colors } from '../src/theme/colors';
import { MIN_TOUCH, radius, spacing } from '../src/theme/spacing';
import { typography } from '../src/theme/typography';
import { debugFlags } from '../src/utils/debugFlags';

export default function GameScreen() {
  const board = useGameStore((s) => s.session?.board);
  const mode = useGameStore((s) => s.session?.mode);
  const boardRef = useRef<GameBoardHandle>(null);
  const { theme, tile, trail, celebration, avatarId } = useCosmetics();
  const reducedMotion = useReducedMotion();
  const session = useGameSession(boardRef);

  // Deep link / restored route without a session: go home.
  useEffect(() => {
    if (!board) router.replace('/');
  }, [board]);
  if (!board || !mode) return <View style={{ flex: 1, backgroundColor: theme.background }} />;

  const playing = session.status === 'playing';
  return (
    <Screen style={styles.screen}>
      <View style={styles.hud}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Pause"
          onPress={session.pause}
          style={styles.iconBtn}
          hitSlop={8}
          testID="pause-button"
        >
          <NavIcon name="pause" />
        </Pressable>
        <GameTimer reducedMotion={reducedMotion} />
        <ScoreDisplay reducedMotion={reducedMotion} />
      </View>

      <View style={styles.row}>
        <FoundWords reducedMotion={reducedMotion} />
        <ComboIndicator />
      </View>

      <View style={styles.play}>
        <View style={styles.center}>
          <CurrentWord />
          <WordFeedback reducedMotion={reducedMotion} celebration={celebration} />
        </View>

        <GameBoard
          ref={boardRef}
          board={board}
          enabled={playing}
          theme={theme}
          tileStyle={tile}
          trail={trail}
          reducedMotion={reducedMotion}
          showHitboxes={debugFlags.showHitboxes}
          onPathChange={session.onPathChange}
          onSubmit={session.onSubmit}
          onCancel={session.onCancel}
        />
      </View>

      {debugFlags.showPathInspector && <PathInspector />}

      <View style={styles.footer}>
        <Avatar avatarId={avatarId} size={32} />
        {mode === 'zen' ? (
          <Button label="Finish round" variant="secondary" onPress={session.endRound} />
        ) : (
          <Text style={[typography.label, { color: colors.textSubtle }]}>
            {GAME_MODES[mode].label} · Swipe to connect letters
          </Text>
        )}
      </View>

      {session.status === 'paused' && (
        <Animated.View
          entering={reducedMotion ? undefined : FadeIn.duration(150)}
          exiting={reducedMotion ? undefined : FadeOut.duration(120)}
          style={styles.overlay}
        >
          <View style={styles.pauseCard} accessibilityViewIsModal>
            <Text style={[typography.title, { color: colors.text }]} accessibilityRole="header">
              Paused
            </Text>
            <Button label="Resume" onPress={session.resume} size="lg" testID="resume-button" />
            <Button
              label="End round"
              variant="secondary"
              onPress={session.endRound}
              accessibilityHint="Ends the round and keeps your rewards"
            />
            <Button
              label="Quit to home"
              variant="ghost"
              onPress={session.quit}
              accessibilityHint="Leaves without rewards for this round"
            />
          </View>
        </Animated.View>
      )}
    </Screen>
  );
}

/** Debug-only readout of the live selection path (tile indices). */
function PathInspector() {
  const path = useGameStore((s) => s.debugPath);
  const word = useGameStore((s) => s.currentWord);
  return (
    <Text style={[typography.label, { color: colors.warning, textTransform: 'none' }]}>
      path [{path.join(', ')}] {word ? `= ${word}` : ''}
    </Text>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.sm },
  hud: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconBtn: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.sm },
  play: { flex: 1, justifyContent: 'center', gap: spacing.xs },
  center: { alignItems: 'center' },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: spacing.sm, minHeight: 56 },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(3,6,18,0.82)',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  pauseCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
