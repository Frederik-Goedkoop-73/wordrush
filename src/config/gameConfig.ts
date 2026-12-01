/**
 * Core game configuration. Every tunable gameplay value lives in src/config.
 * Source of each value is noted inline; see docs/GAME_BALANCE.md.
 */
import type { GameMode } from '../engine/types';

export const BOARD_SIZE = 4;

/** Minimum letters for a word (spec section 3). A "Qu" tile counts as two letters. */
export const MIN_WORD_LENGTH = 3;

export interface ModeConfig {
  id: GameMode;
  label: string;
  tagline: string;
  /** Round length in ms; null = untimed (Zen). Spec section 3. */
  durationMs: number | null;
}

export const GAME_MODES: Record<GameMode, ModeConfig> = {
  classic: { id: 'classic', label: 'Classic', tagline: '90 seconds', durationMs: 90_000 },
  blitz: { id: 'blitz', label: 'Blitz', tagline: '30 seconds', durationMs: 30_000 },
  zen: { id: 'zen', label: 'Zen', tagline: 'No timer', durationMs: null },
};

export const MODE_ORDER: readonly GameMode[] = ['classic', 'blitz', 'zen'];

/**
 * Original WordRush dice (16 dice x 6 faces = 96 faces).
 * Designed for this game from approximate English letter frequencies, with
 * vowels boosted slightly and each rare letter (K V J X Qu Z) on its own die.
 * Face totals: E10 A7 T7 O6 I6 N6 S6 R6 L5 H4 D4 U4 C3 M3 P3 G2 B2 Y2 W2 F2
 * and one each of K V J X Qu Z. Verified by tests/engine/boardGenerator.test.ts.
 */
export const DICE: readonly (readonly string[])[] = [
  ['E', 'A', 'U', 'T', 'S', 'H'],
  ['E', 'I', 'S', 'L', 'P', 'X'],
  ['A', 'U', 'N', 'L', 'M', 'K'],
  ['E', 'O', 'N', 'R', 'C', 'W'],
  ['A', 'I', 'T', 'R', 'D', 'Y'],
  ['E', 'O', 'T', 'S', 'H', 'G'],
  ['A', 'I', 'S', 'H', 'P', 'QU'],
  ['E', 'O', 'N', 'L', 'M', 'V'],
  ['E', 'I', 'N', 'R', 'C', 'F'],
  ['A', 'U', 'T', 'R', 'D', 'Y'],
  ['E', 'O', 'T', 'S', 'D', 'B'],
  ['A', 'U', 'S', 'H', 'G', 'Z'],
  ['E', 'O', 'N', 'L', 'P', 'J'],
  ['A', 'I', 'N', 'L', 'M', 'F'],
  ['E', 'O', 'T', 'R', 'C', 'W'],
  ['E', 'I', 'T', 'R', 'D', 'B'],
];

/**
 * Board quality gate (spec section 3: avoid boards with very few words).
 * Thresholds were chosen from `npm run boards:analyse` output over 2,000
 * random boards; see docs/GAME_BALANCE.md for the distribution.
 */
export interface BoardQualityConfig {
  minCommonWords: number;
  minLongCommonWords: number;
  maxCommonWords: number;
  maxAttempts: number;
}

export const BOARD_QUALITY: Readonly<BoardQualityConfig> = {
  /** Minimum words from the COMMON dictionary tier. */
  minCommonWords: 40,
  /** Require at least this many common words of 5+ letters. */
  minLongCommonWords: 6,
  /** Reject boards with an absurd number of words too (they feel random). */
  maxCommonWords: 400,
  /** Generation attempts before falling back to the best board seen. */
  maxAttempts: 40,
};

/** Number of missed words shown on the results screen. */
export const MISSED_WORD_EXAMPLES = 6;

/** How many recently accepted words the HUD shows. */
export const RECENT_WORDS_VISIBLE = 3;

/**
 * Board layout and gesture tuning (spec section 4). Ratios are relative to
 * the board side / tile pitch so they scale across screen sizes.
 * Tune on physical devices: see docs/GESTURES.md.
 */
export const BOARD_LAYOUT = {
  /** Board padding as a fraction of the board side. */
  paddingRatio: 0.035,
  /** Gap between tiles as a fraction of the tile size. */
  gapRatio: 0.12,
  /** Drag hit-circle radius as a fraction of tile pitch (must stay < 0.5). */
  hitRadiusRatio: 0.42,
  /** Interpolation sample spacing as a fraction of tile pitch. */
  interpolationStepRatio: 0.2,
  /** Maximum board side in px (keeps tiles reasonable on tablets). */
  maxBoardSide: 520,
} as const;
