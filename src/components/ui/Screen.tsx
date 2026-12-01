import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { SVG_BACKGROUNDS } from '../../assets/generated/svgRegistry';
import { useCosmetics } from '../../hooks/useCosmetics';
import { spacing } from '../../theme/spacing';

/** Optional SVG artwork of the equipped theme, drawn behind the content. */
function ThemeBackdrop() {
  const { themeDefinition } = useCosmetics();
  const xml = themeDefinition.background ? SVG_BACKGROUNDS[themeDefinition.background] : undefined;
  if (!xml) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: themeDefinition.backgroundOpacity ?? 1 }]}>
      <SvgXml xml={xml} width="100%" height="100%" preserveAspectRatio="xMidYMid slice" />
    </View>
  );
}

/** Safe-area aware screen shell using the equipped theme's background. */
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
      <View style={[styles.fill, { backgroundColor: theme.background }]}>
        <ThemeBackdrop />
        <ScrollView contentContainerStyle={[pad, style]}>{children}</ScrollView>
      </View>
    );
  }
  return (
    <View style={[styles.fill, { backgroundColor: theme.background }]}>
      <ThemeBackdrop />
      <View style={[styles.fill, pad, style]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
