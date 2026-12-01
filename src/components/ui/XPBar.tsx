import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { levelInfo } from '../../progression/xpEngine';
import { colors } from '../../theme/colors';
import { radius, spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';

export function XPBar({ xp, compact = false }: { xp: number; compact?: boolean }) {
  const info = levelInfo(xp);
  const progress = useSharedValue(info.progress);
  useEffect(() => {
    progress.value = withTiming(info.progress, { duration: 600 });
  }, [info.progress, progress]);
  const fill = useAnimatedStyle(() => ({ width: `${Math.round(progress.value * 100)}%` }));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Level ${info.level}`}
      accessibilityValue={{ min: 0, max: info.xpForNext, now: info.xpIntoLevel }}
    >
      <View style={styles.row}>
        <Text style={[typography.label, { color: colors.xp }]}>Level {info.level}</Text>
        {!compact && info.xpForNext > 0 && (
          <Text style={[typography.label, { color: colors.textMuted }]}>
            {info.xpIntoLevel} / {info.xpForNext} XP
          </Text>
        )}
      </View>
      <View style={styles.track}>
        <Animated.View style={[styles.fill, fill]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.xs },
  track: { height: 10, backgroundColor: colors.backgroundDeep, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.xp, borderRadius: radius.pill },
});
