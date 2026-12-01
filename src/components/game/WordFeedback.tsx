import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeOut,
  ZoomIn,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  Easing,
  type SharedValue,
} from 'react-native-reanimated';
import { useEffect } from 'react';
import { useGameStore } from '../../store/gameStore';
import { durations } from '../../theme/animations';
import { colors } from '../../theme/colors';
import type { CelebrationStyle } from '../../theme/cosmetics';
import { spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { CoinIcon } from '../ui/CoinBalance';

/**
 * Floating verdict above the board. Keyed by event id so every submission
 * restarts its own animation; never intercepts touches.
 */
export function WordFeedback({
  reducedMotion,
  celebration,
}: {
  reducedMotion: boolean;
  celebration: CelebrationStyle;
}) {
  const fb = useGameStore((s) => s.feedback);
  if (!fb) return <View style={styles.area} pointerEvents="none" />;
  const e = fb.event;
  return (
    <View style={styles.area} pointerEvents="none">
      {e.type === 'accepted' ? (
        <Accepted
          key={fb.id}
          word={e.word}
          points={e.points}
          coins={e.coins}
          long={e.isLongWord}
          multiplier={e.multiplier}
          reducedMotion={reducedMotion}
          celebration={celebration}
        />
      ) : e.type === 'duplicate' ? (
        <Message key={fb.id} text="Already found" color={colors.warning} reducedMotion={reducedMotion} />
      ) : e.type === 'rejected' ? (
        <Message key={fb.id} text={e.message} color={colors.danger} reducedMotion={reducedMotion} />
      ) : null}
    </View>
  );
}

function Message({ text, color, reducedMotion }: { text: string; color: string; reducedMotion: boolean }) {
  const opacity = useSharedValue(1);
  useEffect(() => {
    opacity.value = withDelay(durations.wordFeedback - 250, withTiming(0, { duration: 250 }));
  }, [opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View entering={reducedMotion ? undefined : FadeIn.duration(100)} accessibilityLiveRegion="polite">
      <Animated.View style={style}>
        <Text style={[typography.heading, { color }]}>{text}</Text>
      </Animated.View>
    </Animated.View>
  );
}

interface AcceptedProps {
  word: string;
  points: number;
  coins: number;
  long: boolean;
  multiplier: number;
  reducedMotion: boolean;
  celebration: CelebrationStyle;
}

function Accepted({ word, points, coins, long, multiplier, reducedMotion, celebration }: AcceptedProps) {
  const rise = useSharedValue(0);
  useEffect(() => {
    rise.value = withTiming(1, { duration: durations.pointsFloat, easing: Easing.out(Easing.cubic) });
  }, [rise]);
  const floatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: reducedMotion ? 0 : -18 * rise.value }],
    opacity: rise.value < 0.7 ? 1 : 1 - (rise.value - 0.7) / 0.3,
  }));
  return (
    <Animated.View exiting={reducedMotion ? undefined : FadeOut.duration(120)} accessibilityLiveRegion="polite">
      <Animated.View style={[styles.accepted, floatStyle]}>
        <Animated.Text
          entering={reducedMotion ? undefined : ZoomIn.springify().damping(long ? 9 : 14)}
          style={[typography.heading, { color: colors.accent, fontSize: long ? 26 : 20 }]}
        >
          {word.toUpperCase()}
        </Animated.Text>
        <View style={styles.row}>
          <Text style={[typography.number, { color: colors.text, fontSize: long ? 24 : 20 }]}>+{points}</Text>
          {multiplier > 1 && (
            <Text style={[typography.label, { color: colors.warning }]}>×{multiplier.toFixed(1)}</Text>
          )}
          <View style={styles.coins}>
            <CoinIcon size={16} />
            <Text style={[typography.body, { color: colors.coin, fontWeight: '800' }]}>+{coins}</Text>
          </View>
        </View>
        {long && !reducedMotion && <Burst celebration={celebration} />}
      </Animated.View>
    </Animated.View>
  );
}

/** Cosmetic particle burst for long words (style comes from the shop). */
function Burst({ celebration }: { celebration: CelebrationStyle }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withTiming(1, { duration: 700, easing: Easing.out(Easing.quad) });
  }, [t]);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {Array.from({ length: celebration.particleCount }, (_, i) => (
        <Particle
          key={i}
          index={i}
          total={celebration.particleCount}
          color={celebration.colors[i % celebration.colors.length] as string}
          t={t}
        />
      ))}
    </View>
  );
}

function Particle({ index, total, color, t }: { index: number; total: number; color: string; t: SharedValue<number> }) {
  const angle = (index / total) * Math.PI * 2;
  const style = useAnimatedStyle(() => ({
    opacity: 1 - t.value,
    transform: [
      { translateX: Math.cos(angle) * 70 * t.value },
      { translateY: Math.sin(angle) * 40 * t.value },
      { scale: 1 - 0.5 * t.value },
    ],
  }));
  return <Animated.View style={[styles.particle, { backgroundColor: color }, style]} />;
}

const styles = StyleSheet.create({
  area: { height: 64, alignItems: 'center', justifyContent: 'center' },
  accepted: { alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  coins: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  particle: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: 8,
    height: 8,
    borderRadius: 4,
    marginLeft: -4,
    marginTop: -4,
  },
});
