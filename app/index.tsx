import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { Avatar } from '../src/components/ui/Avatar';
import { Button } from '../src/components/ui/Button';
import { CoinBalance } from '../src/components/ui/CoinBalance';
import { NavIcon, type NavIconName } from '../src/components/ui/NavIcon';
import { Screen } from '../src/components/ui/Screen';
import { XPBar } from '../src/components/ui/XPBar';
import { GAME_MODES, MODE_ORDER } from '../src/config/gameConfig';
import type { GameMode } from '../src/engine/types';
import { useCosmetics } from '../src/hooks/useCosmetics';
import { useGameStore } from '../src/store/gameStore';
import { usePlayerStore } from '../src/store/playerStore';
import { useReducedMotion } from '../src/store/settingsStore';
import { colors } from '../src/theme/colors';
import { QUEST_RARITY_COLOR } from '../src/theme/questRarity';
import { radius, spacing, MIN_TOUCH } from '../src/theme/spacing';
import { typography } from '../src/theme/typography';
import { formatNumber } from '../src/utils/formatting';
import { showAchievementToast } from '../src/components/ui/AchievementToast';

let lastMode: GameMode = 'classic';

export default function Home() {
  const profile = usePlayerStore((s) => s.save.profile);
  const pending = usePlayerStore((s) => s.pendingToasts.length);
  const legendaryWaiting = usePlayerStore((s) => {
    const w = s.save.profile.quests.weekly;
    return !!w?.legendary && !w.legendaryRevealedAt;
  });
  const { avatarId } = useCosmetics();
  const reducedMotion = useReducedMotion();
  const [mode, setMode] = useState<GameMode>(lastMode);

  useEffect(() => {
    if (pending) showAchievementToast(usePlayerStore.getState().consumeToasts());
  }, [pending]);

  const bob = useSharedValue(0);
  useEffect(() => {
    if (!reducedMotion)
      bob.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
      );
  }, [bob, reducedMotion]);
  const bobStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -6 * bob.value }] }));

  const play = () => {
    lastMode = mode;
    useGameStore.getState().startGame(mode);
    router.push('/game');
  };

  return (
    <Screen style={styles.screen}>
      <View style={styles.top}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Your avatar, open profile"
          onPress={() => router.push('/profile')}
          style={styles.avatar}
        >
          <Avatar avatarId={avatarId} size={52} />
        </Pressable>
        <View style={styles.flex}>
          <XPBar xp={profile.xp} compact />
        </View>
        <CoinBalance />
      </View>

      <View style={styles.hero}>
        <Text style={[typography.display, styles.logo]} accessibilityRole="header">
          Word<Text style={{ color: colors.accent }}>Rush</Text>
        </Text>
        {/* The equipped avatar replaces the retired mascot as the home hero. */}
        <Animated.View style={bobStyle}>
          <Avatar avatarId={avatarId} size={120} />
        </Animated.View>
        <Text style={[typography.body, { color: colors.textMuted }]}>
          Best {GAME_MODES[mode].label}:{' '}
          <Text style={{ color: colors.text, fontWeight: '800' }}>{formatNumber(profile.stats.bestScores[mode])}</Text>
        </Text>
      </View>

      <View style={styles.modes} accessibilityRole="radiogroup">
        {MODE_ORDER.map((m) => {
          const active = m === mode;
          return (
            <Pressable
              key={m}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${GAME_MODES[m].label}, ${GAME_MODES[m].tagline}`}
              onPress={() => setMode(m)}
              style={[styles.mode, active && styles.modeActive]}
              testID={`mode-${m}`}
            >
              <Text style={[typography.heading, { color: active ? colors.backgroundDeep : colors.text }]}>
                {GAME_MODES[m].label}
              </Text>
              <Text
                style={[
                  typography.label,
                  { color: active ? colors.backgroundDeep : colors.textMuted, textTransform: 'none' },
                ]}
              >
                {GAME_MODES[m].tagline}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Button
        label="Play"
        size="lg"
        onPress={play}
        testID="play-button"
        accessibilityHint={`Starts a ${GAME_MODES[mode].label} round`}
      />

      <View style={styles.nav}>
        {(
          [
            ['trophy', 'Awards', '/achievements'],
            ['quests', 'Quests', '/quests'],
            ['shop', 'Shop', '/shop'],
            ['profile', 'Profile', '/profile'],
            ['settings', 'Settings', '/settings'],
          ] as const
        ).map(([icon, label, href]) => (
          <NavButton
            key={href}
            icon={icon}
            label={label}
            onPress={() => router.push(href)}
            badge={href === '/quests' && legendaryWaiting}
          />
        ))}
        {__DEV__ && <NavButton icon="debug" label="Debug" onPress={() => router.push('/debug')} />}
      </View>
    </Screen>
  );
}

function NavButton({
  icon,
  label,
  onPress,
  badge = false,
}: {
  icon: NavIconName;
  label: string;
  onPress: () => void;
  badge?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={badge ? `${label}, new Legendary quest` : label}
      onPress={onPress}
      style={styles.navBtn}
      testID={`nav-${label.toLowerCase()}`}
    >
      <View>
        <NavIcon name={icon} />
        {badge && <View style={styles.badge} />}
      </View>
      <Text style={[typography.label, { color: colors.textMuted, textTransform: 'none', letterSpacing: 0 }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { justifyContent: 'space-between' },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  hero: { alignItems: 'center', gap: spacing.md },
  logo: { color: colors.text, fontSize: 48 },
  modes: { flexDirection: 'row', gap: spacing.sm },
  mode: {
    flex: 1,
    minHeight: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.sm,
  },
  modeActive: { backgroundColor: colors.accent, borderColor: colors.accentDeep },
  nav: { flexDirection: 'row', justifyContent: 'space-around' },
  navBtn: { alignItems: 'center', gap: 4, minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: -2,
    right: -4,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: QUEST_RARITY_COLOR.legendary,
  },
});
