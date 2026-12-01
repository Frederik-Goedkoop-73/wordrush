import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { renderAvatar, renderCharacter } from '../src/art/avatars';
import { Button } from '../src/components/ui/Button';
import { CoinBalance, CoinIcon } from '../src/components/ui/CoinBalance';
import { Header } from '../src/components/ui/Header';
import { Screen } from '../src/components/ui/Screen';
import { SHOP_ITEMS } from '../src/config/shopConfig';
import { canPurchase, isEquipped, isOwned } from '../src/progression/shopEngine';
import { services } from '../src/services';
import { usePlayerStore } from '../src/store/playerStore';
import { BOARD_THEMES, CELEBRATIONS, TILE_STYLES, TRAIL_STYLES } from '../src/theme/cosmetics';
import { colors } from '../src/theme/colors';
import { radius, spacing } from '../src/theme/spacing';
import { typography } from '../src/theme/typography';
import type { PurchaseError, ShopItem, ShopItemKind } from '../src/types/shop';

const TABS: { kind: ShopItemKind; label: string }[] = [
  { kind: 'avatar', label: 'Avatars' },
  { kind: 'character', label: 'Mascots' },
  { kind: 'theme', label: 'Themes' },
  { kind: 'tile', label: 'Tiles' },
  { kind: 'trail', label: 'Trails' },
  { kind: 'celebration', label: 'Effects' },
];

const ERRORS: Record<PurchaseError, string> = {
  insufficient_coins: 'Not enough coins yet: play a round or two!',
  level_too_low: 'Reach a higher level to unlock this.',
  already_owned: 'You already own this.',
  not_found: 'Item not available.',
};

export default function Shop() {
  const [tab, setTab] = useState<ShopItemKind>('avatar');
  const [message, setMessage] = useState<string | null>(null);
  const profile = usePlayerStore((s) => s.save.profile);
  const items = SHOP_ITEMS.filter((i) => i.kind === tab);

  return (
    <Screen scroll style={styles.screen}>
      <Header title="Shop" right={<CoinBalance />} />
      <Text style={[typography.body, { color: colors.textMuted }]}>
        Everything here is cosmetic. Earn coins by playing.
      </Text>
      <View style={styles.tabs}>
        {TABS.map((t) => (
          <Pressable
            key={t.kind}
            accessibilityRole="tab"
            accessibilityState={{ selected: t.kind === tab }}
            onPress={() => {
              setTab(t.kind);
              setMessage(null);
            }}
            style={[styles.tab, t.kind === tab && styles.tabActive]}
          >
            <Text
              style={[
                typography.label,
                { color: t.kind === tab ? colors.backgroundDeep : colors.text, textTransform: 'none' },
              ]}
            >
              {t.label}
            </Text>
          </Pressable>
        ))}
      </View>
      {message && (
        <Text style={[typography.body, { color: colors.warning }]} accessibilityLiveRegion="polite">
          {message}
        </Text>
      )}
      <View style={styles.grid}>
        {items.map((item) => (
          <ShopCard
            key={item.id}
            item={item}
            owned={isOwned(profile, item.id)}
            equipped={isEquipped(profile, item.id)}
            blocked={canPurchase(profile, item.id)}
            onMessage={setMessage}
          />
        ))}
      </View>
    </Screen>
  );
}

function ShopCard({
  item,
  owned,
  equipped,
  blocked,
  onMessage,
}: {
  item: ShopItem;
  owned: boolean;
  equipped: boolean;
  blocked: PurchaseError | null;
  onMessage: (m: string | null) => void;
}) {
  const shake = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));
  const buy = () => {
    const res = usePlayerStore.getState().purchase(item.id);
    if (res.ok) {
      services().haptics.trigger('valid');
      services().audio.play('valid');
      usePlayerStore.getState().equip(item.id);
      onMessage(`Unlocked ${item.name}!`);
    } else {
      services().haptics.trigger('invalid');
      shake.set(
        withSequence(
          withTiming(-6, { duration: 50 }),
          withTiming(6, { duration: 50 }),
          withTiming(-4, { duration: 50 }),
          withTiming(0, { duration: 50 }),
        ),
      );
      onMessage(ERRORS[res.error]);
    }
  };
  return (
    <Animated.View style={[styles.card, equipped && styles.cardEquipped, style]}>
      <View style={styles.preview}>
        <Preview item={item} />
      </View>
      <Text style={[typography.heading, { color: colors.text }]} numberOfLines={1}>
        {item.name}
      </Text>
      <Text style={[typography.body, { color: colors.textMuted, fontSize: 13 }]} numberOfLines={2}>
        {item.description}
      </Text>
      {owned ? (
        <Button
          label={equipped ? 'Equipped' : 'Equip'}
          variant={equipped ? 'ghost' : 'secondary'}
          disabled={equipped}
          onPress={() => usePlayerStore.getState().equip(item.id)}
        />
      ) : (
        <Button
          label={blocked === 'level_too_low' ? `Level ${item.requiresLevel}` : `${item.price}`}
          icon={blocked === 'level_too_low' ? undefined : <CoinIcon size={18} />}
          variant={blocked ? 'ghost' : 'primary'}
          onPress={buy}
          accessibilityHint={`Buy ${item.name} for ${item.price} coins`}
        />
      )}
    </Animated.View>
  );
}

/** Small live preview for each item kind. */
function Preview({ item }: { item: ShopItem }) {
  switch (item.kind) {
    case 'avatar':
      return renderAvatar(item.artId, 64);
    case 'character':
      return renderCharacter(item.artId, 72);
    case 'theme': {
      const t = BOARD_THEMES[item.artId];
      return (
        <View style={[styles.swatch, { backgroundColor: t?.background, borderColor: t?.boardBorder }]}>
          <View style={[styles.swatchInner, { backgroundColor: t?.board }]} />
        </View>
      );
    }
    case 'tile': {
      const t = TILE_STYLES[item.artId];
      return (
        <View style={styles.tilesRow}>
          {['W', 'O'].map((l, i) => (
            <View
              key={l}
              style={[
                styles.miniTile,
                {
                  backgroundColor: i === 0 ? t?.face : t?.selectedFace,
                  borderRadius: 40 * (t?.radiusRatio ?? 0.2),
                  borderBottomColor: t?.faceShadow,
                },
              ]}
            >
              <Text style={[typography.tile, { fontSize: 20, color: i === 0 ? t?.letter : t?.selectedLetter }]}>
                {l}
              </Text>
            </View>
          ))}
        </View>
      );
    }
    case 'trail': {
      const t = TRAIL_STYLES[item.artId];
      return (
        <Svg width={90} height={60} viewBox="0 0 90 60">
          <Path
            d="M10 45 L40 15 L80 40"
            stroke={t?.glow}
            strokeWidth={18 * (t?.widthRatio ?? 0.2) * 2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <Path
            d="M10 45 L40 15 L80 40"
            stroke={t?.color}
            strokeWidth={18 * (t?.widthRatio ?? 0.2) * 2}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </Svg>
      );
    }
    case 'celebration': {
      const c = CELEBRATIONS[item.artId];
      return (
        <Svg width={80} height={60} viewBox="0 0 80 60">
          {Array.from({ length: c?.particleCount ?? 6 }, (_, i) => {
            const a = (i / (c?.particleCount ?? 6)) * Math.PI * 2;
            return (
              <Circle
                key={i}
                cx={40 + Math.cos(a) * 24}
                cy={30 + Math.sin(a) * 18}
                r={4}
                fill={c?.colors[i % (c?.colors.length ?? 1)]}
              />
            );
          })}
        </Svg>
      );
    }
  }
}

const styles = StyleSheet.create({
  screen: { gap: spacing.md },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  tab: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    minHeight: 40,
    justifyContent: 'center',
  },
  tabActive: { backgroundColor: colors.accent },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  card: {
    flexBasis: '46%',
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.xs,
    borderWidth: 2,
    borderColor: colors.border,
  },
  cardEquipped: { borderColor: colors.accent },
  preview: { height: 84, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 72, height: 72, borderRadius: 16, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  swatchInner: { width: 40, height: 40, borderRadius: 8 },
  tilesRow: { flexDirection: 'row', gap: 6 },
  miniTile: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3 },
});
