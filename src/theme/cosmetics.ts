/**
 * Concrete style objects consumed by the game board components. They are
 * derived from the equipped theme (src/config/themeConfig.ts); the board,
 * tiles, connection line and word celebration keep their v0.1 interfaces.
 */
import { DEFAULT_THEME_ID, THEMES } from '../config/themeConfig';
import type { ThemeDefinition } from '../types/progression';

export interface BoardThemeStyle {
  id: string;
  name: string;
  background: string;
  backgroundDeep: string;
  board: string;
  boardBorder: string;
}

export interface TileStyle {
  id: string;
  name: string;
  face: string;
  faceShadow: string;
  letter: string;
  selectedFace: string;
  selectedLetter: string;
  radiusRatio: number;
}

export interface TrailStyle {
  id: string;
  name: string;
  color: string;
  glow: string;
  widthRatio: number;
}

export interface CelebrationStyle {
  id: string;
  name: string;
  colors: string[];
  particleCount: number;
}

export interface ResolvedTheme {
  definition: ThemeDefinition;
  theme: BoardThemeStyle;
  tile: TileStyle;
  trail: TrailStyle;
  celebration: CelebrationStyle;
  text: { primary: string; muted: string };
}

const CELEBRATION_PARTICLES = 8;
const cache = new Map<string, ResolvedTheme>();

export function findTheme(id: string): ThemeDefinition | undefined {
  return THEMES.find((t) => t.id === id);
}

/** Resolve a theme id to style objects (unknown ids fall back to the default theme). */
export function resolveTheme(themeId: string): ResolvedTheme {
  const hit = cache.get(themeId);
  if (hit) return hit;
  const d = findTheme(themeId) ?? (findTheme(DEFAULT_THEME_ID) as ThemeDefinition);
  const c = d.colors;
  const resolved: ResolvedTheme = {
    definition: d,
    theme: {
      id: d.id,
      name: d.name,
      background: c.background,
      backgroundDeep: c.backgroundDeep,
      board: c.board,
      boardBorder: c.boardBorder,
    },
    tile: {
      id: d.id,
      name: d.name,
      face: c.tileFace,
      faceShadow: c.tileShadow,
      letter: c.tileLetter,
      selectedFace: c.selectedFace,
      selectedLetter: c.selectedLetter,
      radiusRatio: d.tileRadiusRatio,
    },
    trail: { id: d.id, name: d.name, color: c.line, glow: c.lineGlow, widthRatio: d.lineWidthRatio },
    celebration: { id: d.id, name: d.name, colors: [...c.celebration], particleCount: CELEBRATION_PARTICLES },
    text: { primary: c.text, muted: c.textMuted },
  };
  cache.set(themeId, resolved);
  return resolved;
}
