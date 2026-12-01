/**
 * WordRush palette: deep navy night sky, warm paper tiles, mint selection.
 * Contrast pairs used for text were checked against WCAG AA (>= 4.5:1);
 * see docs/ARCHITECTURE.md > Accessibility.
 */
export const palette = {
  navy950: '#060B1E',
  navy900: '#0A1230',
  navy800: '#101B44',
  navy700: '#18265A',
  navy600: '#233473',
  navy400: '#5A6BA8',
  navy300: '#8D9BD0',
  paper: '#F5F1E6',
  paperShadow: '#C9C0A8',
  ink: '#121A3A',
  mint: '#3EE8B5',
  mintDeep: '#14B886',
  mintGlow: 'rgba(62, 232, 181, 0.35)',
  amber: '#FFC15E',
  coral: '#FF7A7A',
  gold: '#FFD34D',
  violet: '#A98BFF',
  white: '#FFFFFF',
} as const;

export const colors = {
  background: palette.navy900,
  backgroundDeep: palette.navy950,
  surface: palette.navy800,
  surfaceRaised: palette.navy700,
  border: palette.navy600,
  text: palette.white,
  textMuted: palette.navy300,
  textSubtle: palette.navy400,
  accent: palette.mint,
  accentDeep: palette.mintDeep,
  success: palette.mint,
  warning: palette.amber,
  danger: palette.coral,
  coin: palette.gold,
  xp: palette.violet,
} as const;

export type ColorToken = keyof typeof colors;
