/**
 * Non-blocking achievement banner. A global queue (showAchievementToast)
 * feeds a single host mounted in app/_layout.tsx; toasts slide in at the top,
 * never intercept touches, and play one after another.
 */
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { services } from '../../services';
import { durations } from '../../theme/animations';
import { colors } from '../../theme/colors';
import { radius, spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import type { AchievementDefinition } from '../../types/achievements';
import { CoinIcon } from './CoinBalance';

type Listener = () => void;
const queue: AchievementDefinition[] = [];
const listeners = new Set<Listener>();

export function showAchievementToast(defs: AchievementDefinition | AchievementDefinition[]): void {
  queue.push(...(Array.isArray(defs) ? defs : [defs]));
  listeners.forEach((l) => l());
}

export function AchievementToastHost({ reducedMotion }: { reducedMotion: boolean }) {
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState<AchievementDefinition | null>(null);

  useEffect(() => {
    const pump = () => setCurrent((c) => c ?? queue.shift() ?? null);
    listeners.add(pump);
    pump();
    return () => {
      listeners.delete(pump);
    };
  }, []);

  useEffect(() => {
    if (!current) return;
    services().haptics.trigger('achievement');
    services().audio.play('achievement');
    const t = setTimeout(() => setCurrent(queue.shift() ?? null), durations.toast);
    return () => clearTimeout(t);
  }, [current]);

  if (!current) return null;
  return (
    <View pointerEvents="none" style={[styles.host, { top: insets.top + spacing.sm }]}>
      <Animated.View
        key={current.id}
        entering={reducedMotion ? undefined : FadeInUp.springify().damping(16)}
        exiting={reducedMotion ? undefined : FadeOutUp.duration(200)}
        style={styles.toast}
        accessibilityLiveRegion="polite"
        accessibilityLabel={`Achievement unlocked: ${current.title}`}
      >
        <View style={styles.badge}>
          <Text style={styles.icon}>{current.icon}</Text>
        </View>
        <View style={styles.flex}>
          <Text style={[typography.label, { color: colors.accent }]}>Achievement unlocked</Text>
          <Text style={[typography.heading, { color: colors.text }]}>{current.title}</Text>
        </View>
        {current.rewardCoins > 0 && (
          <View style={styles.reward}>
            <CoinIcon size={16} />
            <Text style={[typography.body, { color: colors.coin }]}>+{current.rewardCoins}</Text>
          </View>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: spacing.lg, right: spacing.lg, zIndex: 100, elevation: 100 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.accentDeep,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  badge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.backgroundDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: { fontSize: 22, color: colors.coin },
  flex: { flex: 1 },
  reward: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
