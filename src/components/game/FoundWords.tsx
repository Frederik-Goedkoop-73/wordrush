import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInLeft, LinearTransition } from 'react-native-reanimated';
import { RECENT_WORDS_VISIBLE } from '../../config/gameConfig';
import { useGameStore } from '../../store/gameStore';
import { colors } from '../../theme/colors';
import { radius, spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';

/** Accepted-word counter plus the most recent words as chips (newest first). */
export function FoundWords({ reducedMotion }: { reducedMotion: boolean }) {
  const found = useGameStore((s) => s.session?.found);
  const total = useGameStore((s) => s.session?.solution.size ?? 0);
  const list = found ?? [];
  const recent = list.slice(-RECENT_WORDS_VISIBLE).reverse();
  return (
    <View style={styles.wrap}>
      <Text style={[typography.label, styles.count]} accessibilityLabel={`${list.length} words found`}>
        {list.length} {list.length === 1 ? 'word' : 'words'}
        <Text style={{ color: colors.textSubtle }}> / {total}</Text>
      </Text>
      <View style={styles.chips}>
        {recent.map((f) => (
          <Animated.View
            key={f.word}
            entering={reducedMotion ? undefined : FadeInLeft.duration(180)}
            layout={reducedMotion ? undefined : LinearTransition.duration(160)}
            style={styles.chip}
          >
            <Text style={[typography.body, styles.chipText]}>{f.word.toUpperCase()}</Text>
          </Animated.View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, minHeight: 64, gap: spacing.xs, overflow: 'hidden' },
  count: { color: colors.textMuted },
  chips: { flexDirection: 'row', flexWrap: 'nowrap', gap: spacing.xs, overflow: 'hidden' },
  chip: {
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipText: { color: colors.text, fontSize: 14, fontWeight: '700' },
});
