import { router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Avatar } from '../src/components/ui/Avatar';
import { Button } from '../src/components/ui/Button';
import { Card } from '../src/components/ui/Card';
import { CoinIcon } from '../src/components/ui/CoinBalance';
import { Screen } from '../src/components/ui/Screen';
import { XPBar } from '../src/components/ui/XPBar';
import { GAME_MODES } from '../src/config/gameConfig';
import { useCosmetics } from '../src/hooks/useCosmetics';
import { services } from '../src/services';
import { useGameStore } from '../src/store/gameStore';
import { usePlayerStore } from '../src/store/playerStore';
import { useReducedMotion } from '../src/store/settingsStore';
import { colors } from '../src/theme/colors';
import { QUEST_RARITY_COLOR } from '../src/theme/questRarity';
import { radius, spacing } from '../src/theme/spacing';
import { typography } from '../src/theme/typography';
import { formatNumber } from '../src/utils/formatting';

export default function Results() {
  const lastRound = useGameStore((s) => s.lastRound);
  const xp = usePlayerStore((s) => s.save.profile.xp);
  const reducedMotion = useReducedMotion();
  const { avatarId } = useCosmetics();

  const rewards = lastRound?.rewards ?? null;
  const questOutcome = usePlayerStore((s) =>
    s.lastQuestOutcome && lastRound && s.lastQuestOutcome.roundId === lastRound.summary.sessionId
      ? s.lastQuestOutcome.outcome
      : null,
  );
  useEffect(() => {
    if (!rewards) return;
    const sv = services();
    const timers: ReturnType<typeof setTimeout>[] = [];
    const levelUp = rewards.levelAfter > rewards.levelBefore;
    if (levelUp) {
      timers.push(
        setTimeout(() => {
          sv.haptics.trigger('levelUp');
          sv.audio.play('levelUp');
        }, 450),
      );
    }
    if (questOutcome && questOutcome.completed.length > 0) {
      timers.push(
        setTimeout(
          () => {
            sv.haptics.trigger('questComplete');
            sv.audio.play('questComplete');
          },
          levelUp ? 1300 : 700,
        ),
      );
    }
    return () => timers.forEach(clearTimeout);
  }, [rewards, questOutcome]);

  if (!lastRound) {
    return (
      <Screen style={styles.empty}>
        <Button label="Home" onPress={() => router.replace('/')} />
      </Screen>
    );
  }
  const { summary } = lastRound;
  const enter = (i: number) => (reducedMotion ? undefined : FadeInDown.delay(60 * i).duration(260));

  const playAgain = () => {
    useGameStore.getState().startGame(summary.mode);
    router.replace('/game');
  };

  return (
    <Screen scroll style={styles.screen}>
      <Animated.View entering={enter(0)} style={styles.header}>
        <Avatar avatarId={avatarId} size={56} />
        <Text style={[typography.label, { color: colors.textMuted }]}>
          {GAME_MODES[summary.mode].label} · Round over
        </Text>
        <Text
          style={[typography.display, styles.score]}
          testID="final-score"
          accessibilityLabel={`Final score ${summary.score}`}
        >
          {formatNumber(summary.score)}
        </Text>
        {rewards?.isPersonalBest ? (
          <View style={styles.pb}>
            <Text style={[typography.label, { color: colors.backgroundDeep }]}>New personal best!</Text>
          </View>
        ) : (
          <Text style={[typography.body, { color: colors.textMuted }]}>
            Personal best: {formatNumber(rewards?.previousBest ?? 0)}
          </Text>
        )}
      </Animated.View>

      <Animated.View entering={enter(1)}>
        <Button label="Play again" size="lg" onPress={playAgain} testID="play-again" />
      </Animated.View>

      <Animated.View entering={enter(2)} style={styles.grid}>
        <Stat label="Words" value={`${summary.wordsFound}`} sub={`of ${summary.totalPossibleWords}`} />
        <Stat label="Longest" value={summary.longestWord ? summary.longestWord.toUpperCase() : '—'} />
        <Stat label="Best combo" value={summary.bestCombo ? `×${summary.bestCombo}` : '—'} />
        <Stat
          label="Coins"
          value={`+${rewards?.totalCoins ?? summary.coinsFromWords}`}
          icon={<CoinIcon size={18} />}
          color={colors.coin}
        />
      </Animated.View>

      <Animated.View entering={enter(3)}>
        <Card style={styles.gap}>
          <View style={styles.between}>
            <Text style={[typography.heading, { color: colors.text }]}>+{rewards?.xpEarned ?? 0} XP</Text>
            {rewards && rewards.levelAfter > rewards.levelBefore && (
              <Text style={[typography.heading, { color: colors.xp }]}>Level up! {rewards.levelAfter}</Text>
            )}
          </View>
          <XPBar xp={xp} />
          {rewards && rewards.xpBonus > 0 && (
            <Text style={[typography.body, { color: colors.textMuted }]}>
              {rewards.xpBase} XP + {rewards.xpBonus} XP Boost (×{rewards.xpMultiplier.toFixed(1)})
            </Text>
          )}
          {rewards &&
            (rewards.coinsFromAchievements > 0 || rewards.coinsFromLevelUps > 0 || rewards.coinsBonus > 0) && (
              <Text style={[typography.body, { color: colors.textMuted }]}>
                Words {rewards.coinsBase}
                {rewards.coinsBonus > 0 ? ` + ${rewards.coinsBonus} Coin Boost` : ''} · Achievements{' '}
                {rewards.coinsFromAchievements} · Level bonus {rewards.coinsFromLevelUps}
              </Text>
            )}
        </Card>
      </Animated.View>

      {questOutcome && (questOutcome.completed.length > 0 || questOutcome.legendaryUnlocked) && (
        <Animated.View entering={enter(4)}>
          <Card style={[styles.gap, styles.questCard]}>
            <Text style={[typography.label, { color: colors.accent }]}>Quests complete</Text>
            {questOutcome.completed.map((q) => (
              <View key={q.id} style={styles.between} testID={`results-quest-${q.id}`}>
                <Text style={[typography.body, { color: QUEST_RARITY_COLOR[q.rarity], flex: 1 }]} numberOfLines={1}>
                  {q.title}
                </Text>
                <Text style={[typography.body, { color: colors.textMuted }]}>
                  +{q.rewardXp} XP · <Text style={{ color: colors.coin }}>+{q.rewardCoins}</Text>
                </Text>
              </View>
            ))}
            {questOutcome.levelUpCoins > 0 && (
              <Text style={[typography.body, { color: colors.textMuted }]}>
                Level bonus from quest XP: +{questOutcome.levelUpCoins}
              </Text>
            )}
            {questOutcome.legendaryUnlocked && (
              <Text style={[typography.heading, { color: QUEST_RARITY_COLOR.legendary }]} testID="results-legendary">
                Legendary quest unlocked!
              </Text>
            )}
            <Button label="Open quests" variant="secondary" onPress={() => router.push('/quests')} />
          </Card>
        </Animated.View>
      )}

      {rewards && rewards.newAchievements.length > 0 && (
        <Animated.View entering={enter(4)}>
          <Card style={styles.gap}>
            <Text style={[typography.label, { color: colors.accent }]}>Achievements unlocked</Text>
            {rewards.newAchievements.map((a) => (
              <View key={a.id} style={styles.achievement}>
                <Text style={styles.icon}>{a.icon}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[typography.heading, { color: colors.text }]}>{a.title}</Text>
                  <Text style={[typography.body, { color: colors.textMuted }]}>{a.description}</Text>
                </View>
                <Text style={[typography.body, { color: colors.coin }]}>+{a.rewardCoins}</Text>
              </View>
            ))}
          </Card>
        </Animated.View>
      )}

      {rewards && rewards.newCosmetics.length > 0 && (
        <Animated.View entering={enter(4)}>
          <Card style={styles.gap}>
            <Text style={[typography.label, { color: colors.accent }]}>New in your collection</Text>
            <Text style={[typography.body, { color: colors.text }]}>
              {rewards.newCosmetics.map((c) => `${c.name} (${c.kind})`).join(', ')}
            </Text>
            <Button label="Open shop to equip" variant="secondary" onPress={() => router.push('/shop')} />
          </Card>
        </Animated.View>
      )}

      {summary.missedExamples.length > 0 && (
        <Animated.View entering={enter(5)}>
          <Card style={styles.gap}>
            <Text style={[typography.label, { color: colors.textMuted }]}>Words you missed</Text>
            <View style={styles.missed}>
              {summary.missedExamples.map((w) => (
                <View key={w} style={styles.chip}>
                  <Text style={[typography.body, { color: colors.text, fontWeight: '700' }]}>{w.toUpperCase()}</Text>
                </View>
              ))}
            </View>
          </Card>
        </Animated.View>
      )}

      <Button label="Home" variant="ghost" onPress={() => router.replace('/')} />
      <Text style={[typography.label, styles.seed]} selectable>
        Board seed {summary.seed}
      </Text>
    </Screen>
  );
}

function Stat({
  label,
  value,
  sub,
  icon,
  color = colors.text,
}: {
  label: string;
  value: string;
  sub?: string;
  icon?: React.ReactNode;
  color?: string;
}) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}${sub ? ` ${sub}` : ''}`}>
      <Text style={[typography.label, { color: colors.textMuted }]}>{label}</Text>
      <View style={styles.statRow}>
        {icon}
        <Text style={[typography.number, { color }]} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
      </View>
      {sub && <Text style={[typography.label, { color: colors.textSubtle, textTransform: 'none' }]}>{sub}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { justifyContent: 'center' },
  screen: { gap: spacing.lg },
  questCard: { borderColor: colors.accentDeep },
  header: { alignItems: 'center', gap: spacing.xs, marginTop: spacing.lg },
  score: { color: colors.text, fontSize: 64 },
  pb: { backgroundColor: colors.warning, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  stat: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  gap: { gap: spacing.sm },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  achievement: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: { fontSize: 24, color: colors.coin, width: 32, textAlign: 'center' },
  missed: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: {
    backgroundColor: colors.backgroundDeep,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
  },
  seed: { color: colors.textSubtle, textAlign: 'center', textTransform: 'none' },
});
