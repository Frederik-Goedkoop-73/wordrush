/**
 * Quests: Daily and Weekly tabs. Data comes from profile.quests; this screen
 * only renders it, refreshes expired sets and plays the one-time Legendary
 * reveal. Progress itself is tracked automatically after every round.
 */
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LegendaryReveal } from '../src/components/quests/LegendaryReveal';
import { LockedLegendaryCard, QuestCard } from '../src/components/quests/QuestCard';
import { QuestCountdown } from '../src/components/quests/QuestCountdown';
import { CoinBalance } from '../src/components/ui/CoinBalance';
import { Header } from '../src/components/ui/Header';
import { Screen } from '../src/components/ui/Screen';
import { useAppLifecycle } from '../src/hooks/useAppLifecycle';
import { completionCount } from '../src/quests/questService';
import { usePlayerStore } from '../src/store/playerStore';
import { useReducedMotion } from '../src/store/settingsStore';
import { colors } from '../src/theme/colors';
import { radius, spacing } from '../src/theme/spacing';
import { typography } from '../src/theme/typography';
import type { QuestPeriod } from '../src/types/quests';
import { formatNumber } from '../src/utils/formatting';

const TABS: { id: QuestPeriod; label: string }[] = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
];

export default function Quests() {
  const quests = usePlayerStore((s) => s.save.profile.quests);
  const reducedMotion = useReducedMotion();
  // Open on Weekly when a freshly unlocked Legendary is waiting to be revealed.
  const [tab, setTab] = useState<QuestPeriod>(() => {
    const w = usePlayerStore.getState().save.profile.quests.weekly;
    return w?.legendary && !w.legendaryRevealedAt ? 'weekly' : 'daily';
  });

  const refresh = useCallback(() => usePlayerStore.getState().refreshQuests(), []);
  useFocusEffect(refresh);
  useAppLifecycle(() => undefined, refresh);
  const markRevealed = useCallback(() => usePlayerStore.getState().markLegendaryRevealed(), []);

  const set = tab === 'daily' ? quests.daily : quests.weekly;
  const count = completionCount(set);
  const weekly = quests.weekly;
  const regularLeft = weekly ? weekly.quests.filter((q) => !q.completedAt).length : 3;

  return (
    <Screen scroll style={styles.screen}>
      <Header title="Quests" right={<CoinBalance />} />
      <View style={styles.tabs} accessibilityRole="tablist">
        {TABS.map((t) => {
          const active = t.id === tab;
          return (
            <Pressable
              key={t.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => setTab(t.id)}
              style={[styles.tab, active && styles.tabActive]}
              testID={`quests-tab-${t.id}`}
            >
              <Text
                style={[
                  typography.label,
                  { color: active ? colors.backgroundDeep : colors.text, textTransform: 'none' },
                ]}
              >
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.summary}>
        <Text
          style={[typography.label, { color: colors.text, textTransform: 'none' }]}
          testID="quests-completed-count"
          accessibilityLabel={`${count.done} of ${count.total} ${tab} quests completed`}
        >
          {count.done}/{count.total} completed
        </Text>
        <QuestCountdown period={tab} onExpire={refresh} />
      </View>

      <View style={styles.list}>
        {set?.quests.map((q) => (
          <QuestCard key={q.id} quest={q} />
        ))}
        {tab === 'weekly' &&
          weekly &&
          (weekly.legendary ? (
            <LegendaryReveal
              key={weekly.legendary.id}
              quest={weekly.legendary}
              play={!weekly.legendaryRevealedAt}
              reducedMotion={reducedMotion}
              onRevealed={markRevealed}
            />
          ) : (
            <LockedLegendaryCard remaining={regularLeft} />
          ))}
      </View>

      <Text style={[typography.body, styles.footer]} testID="quests-lifetime">
        Lifetime: {formatNumber(quests.stats.completed)} {quests.stats.completed === 1 ? 'quest' : 'quests'} completed
        {quests.stats.legendaryCompleted > 0 ? ` · ${formatNumber(quests.stats.legendaryCompleted)} Legendary` : ''}
      </Text>
      <Text style={[typography.body, styles.note]}>
        Progress counts automatically from every round. Daily quests reset at midnight, weekly quests on Monday at
        midnight (your local time). Unfinished quests simply expire, with no penalty.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.md },
  tabs: { flexDirection: 'row', gap: spacing.xs },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    minHeight: 44,
    justifyContent: 'center',
  },
  tabActive: { backgroundColor: colors.accent },
  summary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  list: { gap: spacing.md },
  footer: { color: colors.textMuted, fontSize: 14, textAlign: 'center' },
  note: { color: colors.textSubtle, fontSize: 13, textAlign: 'center' },
});
