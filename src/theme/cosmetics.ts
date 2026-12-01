/**
 * Visual definitions for cosmetic items. Shop items (src/config/shopConfig.ts)
 * reference these by stable id. Adding a theme = add an entry here + a shop item.
 */
import { palette } from './colors';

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

export const BOARD_THEMES: Record<string, BoardThemeStyle> = {
  'theme.midnight': {
    id: 'theme.midnight',
    name: 'Midnight',
    background: palette.navy900,
    backgroundDeep: palette.navy950,
    board: palette.navy800,
    boardBorder: palette.navy600,
  },
  'theme.aurora': {
    id: 'theme.aurora',
    name: 'Aurora',
    background: '#0B1A2E',
    backgroundDeep: '#06101D',
    board: '#10283F',
    boardBorder: '#1E4A63',
  },
  'theme.plum': {
    id: 'theme.plum',
    name: 'Plum Dusk',
    background: '#1A1030',
    backgroundDeep: '#100A20',
    board: '#251845',
    boardBorder: '#3D2A6B',
  },
};

export const TILE_STYLES: Record<string, TileStyle> = {
  'tile.paper': {
    id: 'tile.paper',
    name: 'Paper',
    face: palette.paper,
    faceShadow: palette.paperShadow,
    letter: palette.ink,
    selectedFace: palette.mint,
    selectedLetter: palette.ink,
    radiusRatio: 0.22,
  },
  'tile.slate': {
    id: 'tile.slate',
    name: 'Slate',
    face: '#2C3A6E',
    faceShadow: '#1A244A',
    letter: '#F5F1E6',
    selectedFace: palette.mint,
    selectedLetter: palette.ink,
    radiusRatio: 0.26,
  },
  'tile.candy': {
    id: 'tile.candy',
    name: 'Candy',
    face: '#FFE3EC',
    faceShadow: '#E8A9BD',
    letter: '#5A1A3A',
    selectedFace: '#FFD34D',
    selectedLetter: '#3A1A00',
    radiusRatio: 0.34,
  },
};

export const TRAIL_STYLES: Record<string, TrailStyle> = {
  'trail.mint': { id: 'trail.mint', name: 'Mint', color: palette.mint, glow: palette.mintGlow, widthRatio: 0.2 },
  'trail.sunset': {
    id: 'trail.sunset',
    name: 'Sunset',
    color: '#FF9F5A',
    glow: 'rgba(255,159,90,0.35)',
    widthRatio: 0.2,
  },
  'trail.comet': {
    id: 'trail.comet',
    name: 'Comet',
    color: '#9EC9FF',
    glow: 'rgba(158,201,255,0.4)',
    widthRatio: 0.26,
  },
};

export const CELEBRATIONS: Record<string, CelebrationStyle> = {
  'fx.sparkle': { id: 'fx.sparkle', name: 'Sparkle', colors: [palette.mint, palette.white], particleCount: 8 },
  'fx.confetti': {
    id: 'fx.confetti',
    name: 'Confetti',
    colors: [palette.gold, palette.coral, palette.violet, palette.mint],
    particleCount: 14,
  },
};

export const DEFAULT_COSMETICS = {
  theme: 'theme.midnight',
  tile: 'tile.paper',
  trail: 'trail.mint',
  celebration: 'fx.sparkle',
} as const;
