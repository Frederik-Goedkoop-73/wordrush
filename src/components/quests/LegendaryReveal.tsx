/**
 * Brief one-time reveal of the Legendary weekly quest (~700 ms): the card
 * flips in from edge-on while a gold ring flares and fades, with a
 * dedicated sound and haptic pattern. Reduced motion: a plain fade, same
 * sound and haptic. Never blocks touches.
 */
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { services } from '../../services';
import { QUEST_RARITY_COLOR } from '../../theme/questRarity';
import { radius } from '../../theme/spacing';
import type { QuestInstance } from '../../types/quests';
import { QuestCard } from './QuestCard';

export const LEGENDARY_REVEAL_MS = 700;

export function LegendaryReveal({
  quest,
  play,
  reducedMotion,
  onRevealed,
}: {
  quest: QuestInstance;
  /** True only the first time the Legendary is shown. */
  play: boolean;
  reducedMotion: boolean;
  onRevealed: () => void;
}) {
  const t = useSharedValue(play ? 0 : 1);
  const ring = useSharedValue(0);
  const started = useRef(false);

  useEffect(() => {
    if (!play || started.current) return;
    started.current = true;
    const sv = services();
    sv.audio.play('legendaryReveal');
    sv.haptics.trigger('legendaryReveal');
    if (reducedMotion) {
      t.value = withTiming(1, { duration: 250 });
    } else {
      t.value = withDelay(80, withSpring(1, { damping: 12, stiffness: 140, mass: 0.8 }));
      ring.value = withSequence(
        withTiming(1, { duration: 380, easing: Easing.out(Easing.cubic) }),
        withTiming(0, { duration: 420 }),
      );
    }
    // Persist immediately: leaving the screen mid-animation must not replay it.
    onRevealed();
  }, [play, reducedMotion, onRevealed, t, ring]);

  const cardStyle = useAnimatedStyle(() =>
    reducedMotion
      ? { opacity: t.value }
      : {
          opacity: Math.min(1, t.value * 1.6),
          transform: [{ perspective: 800 }, { rotateY: `${(1 - t.value) * 90}deg` }, { scale: 0.85 + 0.15 * t.value }],
        },
  );
  const ringStyle = useAnimatedStyle(() => ({
    opacity: ring.value * 0.9,
    transform: [{ scale: 0.96 + 0.08 * ring.value }],
  }));

  return (
    <View testID="quest-legendary">
      {!reducedMotion && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.ring,
            { borderColor: QUEST_RARITY_COLOR.legendary, shadowColor: QUEST_RARITY_COLOR.legendary },
            ringStyle,
          ]}
        />
      )}
      <Animated.View style={cardStyle}>
        <QuestCard quest={quest} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: radius.lg + 4,
    borderWidth: 4,
    margin: -4,
    shadowOpacity: 0.9,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 0 },
  },
});
