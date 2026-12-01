import { StyleSheet, Text, View } from 'react-native';
import { Header } from '../src/components/ui/Header';
import { Screen } from '../src/components/ui/Screen';
import { ACHIEVEMENTS } from '../src/config/achievementConfig';
import { cosmeticRewardsFor } from '../src/config/cosmeticConfig';
import { achievementProgress } from '../src/progression/achievementEngine';
import { usePlayerStore } from '../src/store/playerStore';
import { colors } from '../src/theme/colors';
import { radius, spacing } from '../src/theme/spacing';
import { typography } from '../src/theme/typography';
import { formatNumber } from '../src/utils/formatting';

export default function Achievements() {
  const profile = usePlayerStore((s) => s.save.profile);
  const unlocked = ACHIEVEMENTS.filter((a) => profile.achievements[a.id]);
  const locked = ACHIEVEMENTS.filter((a) => !profile.achievements[a.id]);
  return (
    <Screen scroll style={styles.screen}>
      <Header title="Achievements" />
      <Text style={[typography.body, { color: colors.textMuted }]}>
        {unlocked.length} of {ACHIEVEMENTS.length} unlocked
      </Text>
      {[...unlocked, ...locked].map((a) => {
        const done = !!profile.achievements[a.id];
        const p = achievementProgress(a, profile);
        const pct = p.target ? p.current / p.target : 0;
        const exclusive = cosmeticRewardsFor(a.id);
        return (
          <View
            key={a.id}
            style={[styles.row, done && styles.rowDone]}
            accessible
            accessibilityLabel={`${a.title}. ${a.description}. ${done ? 'Unlocked' : `Progress ${p.current} of ${p.target}`}`}
          >
            <View style={[styles.badge, done && styles.badgeDone]}>
              <Text style={[styles.icon, { color: done ? colors.backgroundDeep : colors.textSubtle }]}>{a.icon}</Text>
            </View>
            <View style={styles.body}>
              <Text style={[typography.heading, { color: done ? colors.text : colors.textMuted }]}>{a.title}</Text>
              <Text style={[typography.body, { color: colors.textMuted, fontSize: 14 }]}>{a.description}</Text>
              {exclusive.length > 0 && (
                <Text style={[typography.label, { color: colors.xp, textTransform: 'none' }]}>
                  Exclusive {exclusive.map((c) => `${c.kind} “${c.name}”`).join(', ')}
                </Text>
              )}
              {!done && p.target > 1 && (
                <View style={styles.progressRow}>
                  <View style={styles.track}>
                    <View style={[styles.fill, { width: `${Math.round(pct * 100)}%` }]} />
                  </View>
                  <Text style={[typography.label, { color: colors.textSubtle, textTransform: 'none' }]}>
                    {formatNumber(p.current)}/{formatNumber(p.target)}
                  </Text>
                </View>
              )}
            </View>
            {a.rewardCoins > 0 && <Text style={[typography.label, { color: colors.coin }]}>+{a.rewardCoins}</Text>}
          </View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    opacity: 0.85,
  },
  rowDone: { opacity: 1, borderColor: colors.accentDeep },
  badge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.backgroundDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeDone: { backgroundColor: colors.accent },
  icon: { fontSize: 22 },
  body: { flex: 1, gap: 2 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 4 },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.backgroundDeep, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.accent },
});
