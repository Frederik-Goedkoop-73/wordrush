import { StyleSheet, Text, View } from 'react-native';
import { Avatar } from '../src/components/ui/Avatar';
import { Card } from '../src/components/ui/Card';
import { CoinBalance } from '../src/components/ui/CoinBalance';
import { Header } from '../src/components/ui/Header';
import { Screen } from '../src/components/ui/Screen';
import { XPBar } from '../src/components/ui/XPBar';
import { ACHIEVEMENTS } from '../src/config/achievementConfig';
import { GAME_MODES, MODE_ORDER } from '../src/config/gameConfig';
import { COSMETICS } from '../src/config/cosmeticConfig';
import { UPGRADES, UPGRADE_ORDER } from '../src/config/upgradeConfig';
import { multiplierFor, upgradeTier } from '../src/progression/upgradeEngine';
import { useCosmetics } from '../src/hooks/useCosmetics';
import { usePlayerStore } from '../src/store/playerStore';
import { colors } from '../src/theme/colors';
import { radius, spacing } from '../src/theme/spacing';
import { typography } from '../src/theme/typography';
import { formatDuration, formatNumber } from '../src/utils/formatting';

export default function Profile() {
  const profile = usePlayerStore((s) => s.save.profile);
  const { avatarId } = useCosmetics();
  const s = profile.stats;
  const owned = profile.unlockedItems.filter((id) => COSMETICS.some((i) => i.id === id)).length;
  return (
    <Screen scroll style={styles.screen}>
      <Header title="Profile" right={<CoinBalance />} />
      <View style={styles.hero}>
        <Avatar avatarId={avatarId} size={88} />
        <View style={{ flex: 1 }}>
          <XPBar xp={profile.xp} />
        </View>
      </View>
      <Card style={styles.gap}>
        <Text style={[typography.label, { color: colors.textMuted }]}>Personal bests</Text>
        <View style={styles.grid}>
          {MODE_ORDER.map((m) => (
            <Stat
              key={m}
              label={GAME_MODES[m].label}
              value={formatNumber(s.bestScores[m])}
              sub={`${s.gamesByMode[m]} ${s.gamesByMode[m] === 1 ? 'game' : 'games'}`}
            />
          ))}
        </View>
      </Card>
      <Card style={styles.gap}>
        <Text style={[typography.label, { color: colors.textMuted }]}>Upgrades</Text>
        <View style={styles.grid}>
          {UPGRADE_ORDER.map((k) => (
            <Stat
              key={k}
              label={UPGRADES[k].name}
              value={`×${multiplierFor(profile, k).toFixed(1)}`}
              sub={`Tier ${upgradeTier(profile, k)}/10`}
            />
          ))}
        </View>
      </Card>
      <Card style={styles.gap}>
        <Text style={[typography.label, { color: colors.textMuted }]}>Lifetime</Text>
        <View style={styles.grid}>
          <Stat label="Words found" value={formatNumber(s.totalWordsFound)} />
          <Stat label="Games played" value={formatNumber(s.totalGamesPlayed)} />
          <Stat label="Play time" value={formatDuration(s.totalPlayTimeMs)} />
          <Stat label="Best combo" value={s.bestCombo ? `×${s.bestCombo}` : '—'} />
          <Stat label="Longest word" value={s.longestWord ? s.longestWord.toUpperCase() : '—'} wide />
          <Stat label="Achievements" value={`${Object.keys(profile.achievements).length}/${ACHIEVEMENTS.length}`} />
          <Stat label="Collection" value={`${owned}/${COSMETICS.length}`} />
        </View>
      </Card>
    </Screen>
  );
}

function Stat({ label, value, sub, wide }: { label: string; value: string; sub?: string; wide?: boolean }) {
  return (
    <View style={[styles.stat, wide && { flexBasis: '100%' }]} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={[typography.label, { color: colors.textSubtle, textTransform: 'none', letterSpacing: 0 }]}>
        {label}
      </Text>
      <Text style={[typography.number, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {sub && <Text style={[typography.label, { color: colors.textSubtle, textTransform: 'none' }]}>{sub}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.lg },
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  gap: { gap: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  stat: {
    flexBasis: '30%',
    flexGrow: 1,
    backgroundColor: colors.backgroundDeep,
    borderRadius: radius.md,
    padding: spacing.sm,
  },
});
