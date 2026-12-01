import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { services } from '../../services';
import { springs } from '../../theme/animations';
import { colors, palette } from '../../theme/colors';
import { MIN_TOUCH, radius, spacing } from '../../theme/spacing';
import { typography } from '../../theme/typography';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface Props {
  label: string;
  onPress: () => void;
  variant?: Variant;
  size?: 'md' | 'lg';
  icon?: ReactNode;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
  testID?: string;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  disabled,
  style,
  accessibilityHint,
  testID,
}: Props) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const v = VARIANTS[variant];
  return (
    <AnimatedPressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPressIn={() => {
        scale.set(withSpring(0.96, springs.tile));
      }}
      onPressOut={() => {
        scale.set(withSpring(1, springs.tile));
      }}
      onPress={() => {
        services().haptics.trigger('uiTap');
        onPress();
      }}
      style={[
        styles.base,
        size === 'lg' && styles.lg,
        { backgroundColor: v.bg, borderColor: v.border, opacity: disabled ? 0.45 : 1 },
        animated,
        style,
      ]}
    >
      <View style={styles.row}>
        {icon}
        <Text
          style={[size === 'lg' ? typography.title : typography.heading, { color: v.fg }]}
          maxFontSizeMultiplier={1.4}
        >
          {label}
        </Text>
      </View>
    </AnimatedPressable>
  );
}

const VARIANTS: Record<Variant, { bg: string; fg: string; border: string }> = {
  primary: { bg: palette.mint, fg: palette.ink, border: palette.mintDeep },
  secondary: { bg: colors.surfaceRaised, fg: colors.text, border: colors.border },
  ghost: { bg: 'transparent', fg: colors.text, border: colors.border },
  danger: { bg: palette.coral, fg: palette.ink, border: '#D95C5C' },
};

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderBottomWidth: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lg: { minHeight: 68, borderRadius: radius.xl },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
