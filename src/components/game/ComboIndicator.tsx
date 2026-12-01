import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { COMBO_WINDOW_MS } from '../../config/scoringConfig';
import { comboTimeRemaining } from '../../engine/comboEngine';
import { comboMultiplier } from '../../engine/scoring';
import { useGameStore } from '../../store/gameStore';
import { colors } from '../../theme/colors';
import { radius, spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';

/**
 * Combo chip with a draining bar showing the remaining 3-second window.
 * The drain runs on the UI thread; it re-syncs only when the combo or the
 * pause state changes (not every timer tick).
 */
export function ComboIndicator() {
  const combo = useGameStore((s) => s.session?.combo);
  const status = useGameStore((s) => s.session?.status);
  const left = useSharedValue(0);
  const visible = useSharedValue(0);

  useEffect(() => {
    const s = useGameStore.getState().session;
    if (!s || !combo) return;
    const frac = comboTimeRemaining(combo, s.elapsedMs);
    cancelAnimation(left);
    cancelAnimation(visible);
    const active = frac > 0 && combo.count >= 2;
    left.set(frac);
    visible.set(active ? 1 : 0);
    if (status === 'playing' && active) {
      left.set(withTiming(0, { duration: frac * COMBO_WINDOW_MS, easing: Easing.linear }));
      // Stays solid for most of the window, then fades as it runs out.
      visible.set(withTiming(0, { duration: frac * COMBO_WINDOW_MS, easing: Easing.in(Easing.exp) }));
    }
  }, [combo, status, left, visible]);

  const bar = useAnimatedStyle(() => ({ width: `${left.value * 100}%` }));
  const wrap = useAnimatedStyle(() => ({ opacity: visible.value }));
  const count = combo?.count ?? 0;
  return (
    <Animated.View
      style={[styles.chip, wrap]}
      pointerEvents="none"
      accessibilityLabel={count >= 2 ? `Combo ${count}` : undefined}
    >
      <View style={styles.row}>
        <Text style={[typography.label, { color: colors.warning }]}>Combo {count}</Text>
        <Text style={[typography.label, { color: colors.text }]}>×{comboMultiplier(count).toFixed(1)}</Text>
      </View>
      <View style={styles.track}>
        <Animated.View style={[styles.fill, bar]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  chip: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    minWidth: 130,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  track: { height: 4, borderRadius: 2, backgroundColor: colors.backgroundDeep, marginTop: 4, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.warning },
});
