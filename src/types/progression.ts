/**
 * Shared progression types: rarity, unlock rules, cosmetic definitions and
 * permanent upgrades. Data lives in src/config; logic in src/progression.
 */

export type Rarity = 'normal' | 'rare' | 'epic' | 'legendary';

export const RARITY_ORDER: readonly Rarity[] = ['normal', 'rare', 'epic', 'legendary'];

/**
 * How a cosmetic is obtained. Exactly one rule per item.
 * - default: owned from the start (free starter item)
 * - purchase: bought with coins, optionally only from a minimum level
 * - level: granted automatically on reaching `level` (never sold)
 * - achievement: granted automatically when the achievement unlocks (never sold)
 */
export type UnlockRule =
  | { type: 'default' }
  | { type: 'purchase'; price: number; minLevel?: number }
  | { type: 'level'; level: number }
  | { type: 'achievement'; achievementId: string };

export type CosmeticKind = 'avatar' | 'theme';

interface CosmeticBase {
  /** Stable id saved in player data. Never rename or reuse. */
  id: string;
  name: string;
  description: string;
  rarity: Rarity;
  unlock: UnlockRule;
}

export interface AvatarDefinition extends CosmeticBase {
  kind: 'avatar';
  /**
   * Key into the SVG registry (file name without extension under
   * assets/avatars/). Missing or unknown keys render a rarity-coloured
   * placeholder, so an avatar can be added before its artwork exists.
   */
  art?: string;
}

/** Every colour a theme controls. All values are CSS colour strings. */
export interface ThemePalette {
  /** Screen background and its darker variant. */
  background: string;
  backgroundDeep: string;
  /** Board plate and its border. */
  board: string;
  boardBorder: string;
  /** Tiles at rest. */
  tileFace: string;
  tileShadow: string;
  tileLetter: string;
  /** Tiles while selected. */
  selectedFace: string;
  selectedLetter: string;
  /** Connection line and its glow. */
  line: string;
  lineGlow: string;
  /** Text drawn directly on the theme background (current word). */
  text: string;
  textMuted: string;
  /** Particle colours for word celebrations. */
  celebration: readonly string[];
}

export interface ThemeDefinition extends CosmeticBase {
  kind: 'theme';
  colors: ThemePalette;
  /** Tile corner radius as a fraction of tile size. */
  tileRadiusRatio: number;
  /** Connection-line width as a fraction of tile size. */
  lineWidthRatio: number;
  /** Optional SVG background: key under assets/themes/backgrounds/. */
  background?: string;
  /** Background opacity 0..1 (default 1). */
  backgroundOpacity?: number;
  /** Music key: file name without extension under assets/music/. */
  music: string;
}

export type CosmeticDefinition = AvatarDefinition | ThemeDefinition;

export type UpgradeKind = 'xpBoost' | 'coinBoost';

export interface UpgradeDefinition {
  kind: UpgradeKind;
  name: string;
  description: string;
}

export type PurchaseError =
  | 'not_found'
  | 'already_owned'
  | 'not_purchasable'
  | 'insufficient_coins'
  | 'level_too_low'
  | 'max_tier'
  | 'stale_tier';
