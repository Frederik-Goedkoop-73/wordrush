import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useGameStore } from '../../store/gameStore';
import { springs } from '../../theme/animations';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { formatNumber } from '../../utils/formatting';

export function ScoreDisplay({ reducedMotion }: { reducedMotion: boolean }) {
  const score = useGameStore((s) => s.session?.score ?? 0);
  const bump = useSharedValue(1);
  useEffect(() => {
    if (score > 0 && !reducedMotion)
      bump.value = withSequence(withTiming(1.18, { duration: 80 }), withSpring(1, springs.pop));
  }, [score, reducedMotion, bump]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: bump.value }] }));
  return (
    <View style={styles.wrap} accessible accessibilityLabel={`Score ${score}`}>
      <Text style={[typography.label, { color: colors.textMuted }]}>Score</Text>
      <Animated.Text style={[typography.number, styles.value, style]} testID="score">
        {formatNumber(score)}
      </Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'flex-end', minWidth: 90 },
  value: { color: colors.text, fontSize: 28 },
});
