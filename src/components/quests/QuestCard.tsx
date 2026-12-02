/**
 * One quest: rarity-coloured border, title, objective, rarity, progress bar,
 * numeric progress and the fixed XP and coin rewards. Presentational only.
 */
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from '../../theme/colors';
import { QUEST_RARITY_COLOR, QUEST_RARITY_LABEL } from '../../theme/questRarity';
import { radius, spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import type { QuestInstance } from '../../types/quests';
import { formatNumber } from '../../utils/formatting';
import { CoinIcon } from '../ui/CoinBalance';

export function QuestCard({ quest, style }: { quest: QuestInstance; style?: StyleProp<ViewStyle> }) {
  const color = QUEST_RARITY_COLOR[quest.rarity];
  const done = !!quest.completedAt;
  const pct = quest.target ? Math.min(1, quest.progress / quest.target) : 0;
  const rarity = QUEST_RARITY_LABEL[quest.rarity];
  return (
    <View
      style={[styles.card, { borderColor: color }, quest.rarity === 'legendary' && styles.legendary, style]}
      accessible
      accessibilityLabel={
        `${rarity} quest: ${quest.title}. ${quest.objectiveText} ` +
        (done ? 'Completed.' : `Progress ${quest.progress} of ${quest.target}.`) +
        ` Reward ${quest.rewardXp} XP and ${quest.rewardCoins} coins.`
      }
      testID={`quest-${quest.id}`}
    >
      <View style={styles.top}>
        <Text style={[typography.heading, styles.title]} numberOfLines={2}>
          {quest.title}
        </Text>
        <View style={[styles.badge, { borderColor: color }]}>
          <Text style={[typography.label, { color, fontSize: 11 }]} testID={`quest-rarity-${quest.id}`}>
            {rarity}
          </Text>
        </View>
      </View>
      <Text style={[typography.body, styles.objective]}>{quest.objectiveText}</Text>
      <View style={styles.progressRow}>
        <View style={styles.track} accessibilityRole="progressbar">
          <View
            style={[
              styles.fill,
              { width: `${Math.round(pct * 100)}%`, backgroundColor: done ? colors.success : color },
            ]}
          />
        </View>
        <Text style={[typography.label, styles.count]} testID={`quest-progress-${quest.id}`}>
          {formatNumber(quest.progress)}/{formatNumber(quest.target)}
        </Text>
      </View>
      <View style={styles.bottom}>
        <View style={styles.rewards}>
          <Text style={[typography.label, { color: colors.xp, textTransform: 'none' }]}>
            +{formatNumber(quest.rewardXp)} XP
          </Text>
          <View style={styles.coins}>
            <CoinIcon size={16} />
            <Text style={[typography.label, { color: colors.coin, textTransform: 'none' }]}>
              +{formatNumber(quest.rewardCoins)}
            </Text>
          </View>
        </View>
        {done && (
          <Text style={[typography.label, { color: colors.success }]} testID={`quest-done-${quest.id}`}>
            ✓ Complete
          </Text>
        )}
      </View>
    </View>
  );
}

/** Placeholder shown until the Legendary weekly quest is revealed. */
export function LockedLegendaryCard({ remaining }: { remaining: number }) {
  const color = QUEST_RARITY_COLOR.legendary;
  return (
    <View
      style={[styles.card, styles.locked, { borderColor: color }]}
      accessible
      accessibilityLabel={`Legendary quest locked. Complete ${remaining} more weekly ${remaining === 1 ? 'quest' : 'quests'} to reveal it.`}
      testID="quest-legendary-locked"
    >
      <View style={styles.top}>
        <Text style={[typography.heading, { color: colors.textMuted }]}>??? Legendary quest</Text>
        <View style={[styles.badge, { borderColor: color }]}>
          <Text style={[typography.label, { color, fontSize: 11 }]}>Legendary</Text>
        </View>
      </View>
      <Text style={[typography.body, styles.objective]}>
        Complete all three weekly quests to reveal it ({remaining} to go).
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 2,
    padding: spacing.md,
    gap: spacing.xs,
  },
  legendary: { borderWidth: 3, backgroundColor: colors.surfaceRaised },
  locked: { borderStyle: 'dashed', opacity: 0.75 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  title: { color: colors.text, flex: 1 },
  badge: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  objective: { color: colors.textMuted, fontSize: 14 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.backgroundDeep, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  count: { color: colors.text, textTransform: 'none', minWidth: 56, textAlign: 'right' },
  bottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.xs },
  rewards: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  coins: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
