import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCosmetics } from '../../hooks/useCosmetics';
import { spacing } from '../../theme/spacing';

/** Safe-area aware screen shell using the equipped board theme's background. */
export function Screen({
  children,
  scroll = false,
  style,
}: {
  children: ReactNode;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  const { theme } = useCosmetics();
  const pad = {
    paddingTop: insets.top + spacing.sm,
    paddingBottom: insets.bottom + spacing.lg,
    paddingLeft: insets.left + spacing.lg,
    paddingRight: insets.right + spacing.lg,
  };
  if (scroll) {
    return (
      <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={[pad, style]}>
        {children}
      </ScrollView>
    );
  }
  return <View style={[styles.fill, { backgroundColor: theme.background }, pad, style]}>{children}</View>;
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
