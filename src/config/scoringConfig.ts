/**
 * Scoring table and combo rules. Source: spec section 8 ("initial scoring table"
 * and "suggested initial combo multipliers"). Change values here only.
 */
export interface ScoreRow {
  points: number;
  coins: number;
}

/** Keyed by word length; lengths above the highest key use the highest row. */
export const SCORE_TABLE: Readonly<Record<number, ScoreRow>> = {
  3: { points: 100, coins: 1 },
  4: { points: 200, coins: 2 },
  5: { points: 400, coins: 3 },
  6: { points: 700, coins: 5 },
  7: { points: 1100, coins: 8 },
  8: { points: 1600, coins: 12 },
  9: { points: 2200, coins: 16 },
};

/** Accepted words within this window (game-clock ms) extend the combo. */
export const COMBO_WINDOW_MS = 3_000;

/** Multiplier by combo position: index 0 = first word in a chain. Last value repeats. */
export const COMBO_MULTIPLIERS: readonly number[] = [1.0, 1.1, 1.2, 1.3, 1.4];

/** Combo counts that trigger a milestone celebration (haptic + sound). */
export const COMBO_MILESTONES: readonly number[] = [3, 5, 8, 12];

/** Words of this length or more get the "long word" celebration. */
export const LONG_WORD_LENGTH = 6;

/**
 * Coins are NOT multiplied by the combo (keeps the economy predictable);
 * points are. Documented in docs/GAME_BALANCE.md.
 */
export const COMBO_APPLIES_TO_COINS = false;
