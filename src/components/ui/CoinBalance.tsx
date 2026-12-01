import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { usePlayerStore, selectCoins } from '../../store/playerStore';
import { colors } from '../../theme/colors';
import { radius, spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { formatNumber } from '../../utils/formatting';

export function CoinIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={11} fill="#FFD34D" />
      <Circle cx={12} cy={12} r={8} fill="#FFC21A" />
      <Path
        d="M12 7 L13.6 10.4 L17 11 L14.5 13.3 L15.1 17 L12 15.2 L8.9 17 L9.5 13.3 L7 11 L10.4 10.4 Z"
        fill="#FFF3C4"
      />
    </Svg>
  );
}

/** Coin balance pill; pass `amount` to show a fixed number instead of the live balance. */
export function CoinBalance({ amount }: { amount?: number }) {
  const live = usePlayerStore(selectCoins);
  const value = amount ?? live;
  return (
    <View style={styles.pill} accessible accessibilityLabel={`${value} coins`}>
      <CoinIcon />
      <Text style={[typography.number, styles.text]}>{formatNumber(value)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
  },
  text: { color: colors.coin, fontSize: 18 },
});
