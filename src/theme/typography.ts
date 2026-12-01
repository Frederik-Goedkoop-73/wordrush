import { Platform, type TextStyle } from 'react-native';

/**
 * System fonts (SF Pro on iOS, Roboto on Android): zero load time and full
 * Dynamic Type support. Swap `family` here to ship a custom font later; put
 * the font files in assets/fonts and load them in app/_layout.tsx.
 */
const family = Platform.select({ ios: 'System', android: 'sans-serif', default: 'System' });
const rounded = Platform.select({ ios: 'System', android: 'sans-serif-medium', default: 'System' });

export const typography = {
  display: { fontFamily: rounded, fontSize: 40, fontWeight: '900', letterSpacing: 0.5 } as TextStyle,
  title: { fontFamily: rounded, fontSize: 28, fontWeight: '800' } as TextStyle,
  heading: { fontFamily: family, fontSize: 20, fontWeight: '700' } as TextStyle,
  body: { fontFamily: family, fontSize: 16, fontWeight: '500' } as TextStyle,
  label: {
    fontFamily: family,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  } as TextStyle,
  number: { fontFamily: rounded, fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] } as TextStyle,
  tile: { fontFamily: rounded, fontWeight: '900' } as TextStyle,
} as const;
