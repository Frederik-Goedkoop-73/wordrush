/**
 * Shop: three categories only (Upgrades, Avatars, Themes). One tap buys,
 * and a bought cosmetic is equipped straight away; no confirmation screens.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { SVG_BACKGROUNDS } from '../src/assets/generated/svgRegistry';
import { Avatar } from '../src/components/ui/Avatar';
import { Button } from '../src/components/ui/Button';
import { CoinBalance, CoinIcon } from '../src/components/ui/CoinBalance';
import { Header } from '../src/components/ui/Header';
import { Screen } from '../src/components/ui/Screen';
import { ACHIEVEMENTS } from '../src/config/achievementConfig';
import { cosmeticsOfKind } from '../src/config/cosmeticConfig';
import { MAX_UPGRADE_TIER, PERCENT_PER_TIER, UPGRADES, UPGRADE_ORDER } from '../src/config/upgradeConfig';
import { canPurchase, isEquipped, isOwned, requirementLabel } from '../src/progression/shopEngine';
import { canBuyUpgrade, multiplierPercent, nextTierPrice, upgradeTier } from '../src/progression/upgradeEngine';
import { levelForXp } from '../src/progression/xpEngine';
import { services } from '../src/services';
import { usePlayerStore } from '../src/store/playerStore';
import { colors } from '../src/theme/colors';
import { resolveTheme } from '../src/theme/cosmetics';
import { RARITY_COLOR, RARITY_LABEL } from '../src/theme/rarity';
import { radius, spacing } from '../src/theme/spacing';
import { typography } from '../src/theme/typography';
import type { PlayerProfile } from '../src/types/player';
import type { CosmeticDefinition, PurchaseError, UpgradeKind } from '../src/types/progression';
import { formatNumber } from '../src/utils/formatting';

type Tab = 'upgrades' | 'avatar' | 'theme';

const TABS: { id: Tab; label: string }[] = [
  { id: 'upgrades', label: 'Upgrades' },
  { id: 'avatar', label: 'Avatars' },
  { id: 'theme', label: 'Themes' },
];

const ERRORS: Record<PurchaseError, string> = {
  insufficient_coins: 'Not enough coins yet: play a round or two!',
  level_too_low: 'Reach a higher level to unlock this.',
  already_owned: 'You already own this.',
  not_purchasable: 'This one is earned, not bought.',
  not_found: 'Item not available.',
  max_tier: 'Already at the maximum tier.',
  stale_tier: 'Already upgraded.',
};

const achievementTitle = (id: string) => ACHIEVEMENTS.find((a) => a.id === id)?.title ?? id;

function feedback(ok: boolean) {
  const sv = services();
  sv.haptics.trigger(ok ? 'valid' : 'invalid');
  if (ok) sv.audio.play('valid');
}

export default function Shop() {
  const [tab, setTab] = useState<Tab>('upgrades');
  const [message, setMessage] = useState<string | null>(null);
  const profile = usePlayerStore((s) => s.save.profile);

  return (
    <Screen scroll style={styles.screen}>
      <Header title="Shop" right={<CoinBalance />} />
      <View style={styles.tabs} accessibilityRole="tablist">
        {TABS.map((t) => (
          <Pressable
            key={t.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: t.id === tab }}
            onPress={() => {
              setTab(t.id);
              setMessage(null);
            }}
            style={[styles.tab, t.id === tab && styles.tabActive]}
            testID={`shop-tab-${t.id}`}
          >
            <Text
              style={[
                typography.label,
                { color: t.id === tab ? colors.backgroundDeep : colors.text, textTransform: 'none' },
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
      {tab === 'upgrades' ? (
        <View style={styles.list}>
          <Text style={[typography.body, { color: colors.textMuted }]}>
            Permanent boosts to the XP and coins you earn from rounds. Your score is never affected.
          </Text>
          {UPGRADE_ORDER.map((kind) => (
            <UpgradeCard key={kind} kind={kind} profile={profile} onMessage={setMessage} />
          ))}
        </View>
      ) : (
        <View style={styles.grid}>
          {cosmeticsOfKind(tab).map((item) => (
            <CosmeticCard key={item.id} item={item} profile={profile} onMessage={setMessage} />
          ))}
        </View>
      )}
    </Screen>
  );
}

function UpgradeCard({
  kind,
  profile,
  onMessage,
}: {
  kind: UpgradeKind;
  profile: PlayerProfile;
  onMessage: (m: string | null) => void;
}) {
  const def = UPGRADES[kind];
  const tier = upgradeTier(profile, kind);
  const price = nextTierPrice(tier);
  const blocked = canBuyUpgrade(profile, kind, tier);
  const now = multiplierPercent(tier) / 100;
  const next = multiplierPercent(tier + 1) / 100;
  const buy = () => {
    const res = usePlayerStore.getState().purchaseUpgrade(kind, tier);
    feedback(res.ok);
    onMessage(res.ok ? `${def.name} is now ×${next.toFixed(1)}` : ERRORS[res.error]);
  };
  return (
    <View style={styles.card} testID={`upgrade-${kind}`}>
      <View style={styles.between}>
        <Text style={[typography.heading, { color: colors.text }]}>{def.name}</Text>
        <Text style={[typography.number, { color: colors.accent }]}>×{now.toFixed(1)}</Text>
      </View>
      <Text style={[typography.body, { color: colors.textMuted, fontSize: 14 }]}>{def.description}</Text>
      <View
        style={styles.pips}
        accessible
        accessibilityLabel={`Tier ${tier} of ${MAX_UPGRADE_TIER}`}
        accessibilityRole="progressbar"
      >
        {Array.from({ length: MAX_UPGRADE_TIER }, (_, i) => (
          <View key={i} style={[styles.pip, i < tier && styles.pipOn]} />
        ))}
      </View>
      <Text style={[typography.label, { color: colors.textSubtle, textTransform: 'none' }]}>
        Tier {tier}/{MAX_UPGRADE_TIER}
        {price !== null ? ` · next: ×${next.toFixed(1)} (+${PERCENT_PER_TIER}%)` : ' · maximum reached'}
      </Text>
      {price === null ? (
        <Button label="Maxed" variant="ghost" disabled onPress={() => undefined} />
      ) : (
        <Button
          label={formatNumber(price)}
          icon={<CoinIcon size={18} />}
          variant={blocked ? 'ghost' : 'primary'}
          onPress={buy}
          accessibilityHint={`Upgrade ${def.name} to ×${next.toFixed(1)} for ${price} coins`}
          testID={`buy-${kind}`}
        />
      )}
    </View>
  );
}

function CosmeticCard({
  item,
  profile,
  onMessage,
}: {
  item: CosmeticDefinition;
  profile: PlayerProfile;
  onMessage: (m: string | null) => void;
}) {
  const owned = isOwned(profile, item.id);
  const equipped = isEquipped(profile, item.id);
  const blocked = canPurchase(profile, item.id);
  const u = item.unlock;

  const buy = () => {
    const res = usePlayerStore.getState().purchase(item.id);
    feedback(res.ok);
    if (res.ok) {
      usePlayerStore.getState().equip(item.id);
      onMessage(`Unlocked ${item.name}!`);
    } else {
      onMessage(ERRORS[res.error]);
    }
  };

  let action;
  if (owned) {
    action = (
      <Button
        label={equipped ? 'Equipped' : 'Equip'}
        variant={equipped ? 'ghost' : 'secondary'}
        disabled={equipped}
        onPress={() => usePlayerStore.getState().equip(item.id)}
        testID={`equip-${item.id}`}
      />
    );
  } else if (u.type === 'purchase' && blocked !== 'level_too_low') {
    action = (
      <Button
        label={formatNumber(u.price)}
        icon={<CoinIcon size={18} />}
        variant={blocked ? 'ghost' : 'primary'}
        onPress={buy}
        accessibilityHint={`Buy ${item.name} for ${u.price} coins`}
        testID={`buy-${item.id}`}
      />
    );
  } else {
    action = (
      <Text style={[typography.label, styles.requirement]} testID={`locked-${item.id}`}>
        🔒 {requirementLabel(item, achievementTitle)}
        {u.type === 'level' || (u.type === 'purchase' && u.minLevel) ? ` (you: ${levelForXp(profile.xp)})` : ''}
      </Text>
    );
  }

  return (
    <View style={[styles.card, styles.gridCard, equipped && styles.cardEquipped]}>
      <View style={styles.preview}>
        {item.kind === 'avatar' ? (
          <Avatar avatarId={item.id} size={64} dimmed={!owned} />
        ) : (
          <ThemeSwatch id={item.id} />
        )}
      </View>
      <Text style={[typography.heading, { color: colors.text }]} numberOfLines={1}>
        {item.name}
      </Text>
      <Text style={[typography.label, { color: RARITY_COLOR[item.rarity] }]}>{RARITY_LABEL[item.rarity]}</Text>
      <Text style={[typography.body, { color: colors.textMuted, fontSize: 13 }]} numberOfLines={2}>
        {item.description}
      </Text>
      {action}
    </View>
  );
}

/** Mini board preview: background art, board plate, a resting and a selected tile, and the line colour. */
function ThemeSwatch({ id }: { id: string }) {
  const t = resolveTheme(id);
  const art = t.definition.background ? SVG_BACKGROUNDS[t.definition.background] : undefined;
  return (
    <View style={[styles.swatch, { backgroundColor: t.theme.background, borderColor: t.theme.boardBorder }]}>
      {art ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <SvgXml xml={art} width="100%" height="100%" preserveAspectRatio="xMidYMid slice" />
        </View>
      ) : null}
      <View style={[styles.swatchBoard, { backgroundColor: t.theme.board }]}>
        {(['W', 'O'] as const).map((l, i) => (
          <View
            key={l}
            style={[
              styles.miniTile,
              {
                backgroundColor: i === 0 ? t.tile.face : t.tile.selectedFace,
                borderRadius: 26 * t.tile.radiusRatio,
                borderBottomColor: t.tile.faceShadow,
              },
            ]}
          >
            <Text
              allowFontScaling={false}
              style={[typography.tile, { fontSize: 14, color: i === 0 ? t.tile.letter : t.tile.selectedLetter }]}
            >
              {l}
            </Text>
          </View>
        ))}
      </View>
      <View style={[styles.swatchLine, { backgroundColor: t.trail.color }]} />
    </View>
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
  list: { gap: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.xs,
    borderWidth: 2,
    borderColor: colors.border,
  },
  gridCard: { flexBasis: '46%', flexGrow: 1 },
  cardEquipped: { borderColor: colors.accent },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pips: { flexDirection: 'row', gap: 4 },
  pip: { flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.backgroundDeep },
  pipOn: { backgroundColor: colors.accent },
  preview: { height: 84, alignItems: 'center', justifyContent: 'center' },
  requirement: { color: colors.textMuted, textTransform: 'none', minHeight: 44, textAlignVertical: 'center' },
  swatch: {
    width: 84,
    height: 84,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  swatchBoard: { flexDirection: 'row', gap: 4, padding: 5, borderRadius: 8 },
  swatchLine: { position: 'absolute', bottom: 8, width: 44, height: 4, borderRadius: 2 },
  miniTile: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 2 },
});
