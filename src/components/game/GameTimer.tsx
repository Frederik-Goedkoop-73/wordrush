import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useGameStore } from '../../store/gameStore';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { formatClock } from '../../utils/formatting';

/** Whole seconds remaining; re-renders at most once per second. */
export function useRemainingSeconds(): number | null {
  return useGameStore((s) => {
    const sess = s.session;
    if (!sess || sess.durationMs === null) return null;
    return Math.ceil(Math.max(0, sess.durationMs - sess.elapsedMs) / 1000);
  });
}

export function GameTimer({ reducedMotion }: { reducedMotion: boolean }) {
  const secs = useRemainingSeconds();
  const elapsedSecs = useGameStore((s) =>
    s.session?.durationMs === null ? Math.floor((s.session?.elapsedMs ?? 0) / 1000) : 0,
  );
  const urgent = secs !== null && secs <= 10;
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (urgent && !reducedMotion)
      pulse.value = withSequence(withTiming(1.15, { duration: 90 }), withTiming(1, { duration: 200 }));
  }, [secs, urgent, reducedMotion, pulse]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  const label = secs === null ? formatClock(elapsedSecs * 1000) : formatClock(secs * 1000);
  return (
    <View
      style={styles.wrap}
      accessible
      accessibilityRole="timer"
      accessibilityLabel={secs === null ? `Zen mode, ${elapsedSecs} seconds played` : `${secs} seconds left`}
    >
      <Text style={[typography.label, { color: colors.textMuted }]}>{secs === null ? 'Zen' : 'Time'}</Text>
      <Animated.Text
        style={[typography.number, styles.value, { color: urgent ? colors.danger : colors.text }, style]}
        testID="game-timer"
      >
        {label}
      </Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', minWidth: 80 },
  value: { fontSize: 28 },
});
