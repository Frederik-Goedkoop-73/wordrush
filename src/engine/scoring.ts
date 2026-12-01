import { COMBO_APPLIES_TO_COINS, COMBO_MULTIPLIERS, SCORE_TABLE, type ScoreRow } from '../config/scoringConfig';

const LENGTHS = Object.keys(SCORE_TABLE)
  .map(Number)
  .sort((a, b) => a - b);
const MIN_SCORED = LENGTHS[0] as number;
const MAX_SCORED = LENGTHS[LENGTHS.length - 1] as number;

/** Base points/coins for a word length (9+ uses the 9 row). */
export function baseScore(length: number): ScoreRow {
  if (length < MIN_SCORED) return { points: 0, coins: 0 };
  const key = Math.min(length, MAX_SCORED);
  return SCORE_TABLE[key] as ScoreRow;
}

/** Multiplier for the n-th word of a combo chain (1-based). */
export function comboMultiplier(comboCount: number): number {
  if (comboCount <= 0) return 1;
  const idx = Math.min(comboCount, COMBO_MULTIPLIERS.length) - 1;
  return COMBO_MULTIPLIERS[idx] as number;
}

export interface WordScore {
  basePoints: number;
  points: number;
  coins: number;
  multiplier: number;
}

/** Points are rounded to the nearest 10 so the HUD shows tidy numbers. */
export function scoreWord(length: number, comboCount: number): WordScore {
  const base = baseScore(length);
  const multiplier = comboMultiplier(comboCount);
  const points = Math.round((base.points * multiplier) / 10) * 10;
  const coins = COMBO_APPLIES_TO_COINS ? Math.round(base.coins * multiplier) : base.coins;
  return { basePoints: base.points, points, coins, multiplier };
}

/** Sum of base points for a set of words (used for "max possible" stats). */
export function maxPossibleScore(words: Iterable<string>): number {
  let total = 0;
  for (const w of words) total += baseScore(w.length).points;
  return total;
}
