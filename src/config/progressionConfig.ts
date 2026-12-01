/**
 * XP, level curve and fixed level rewards. All values are provisional and
 * were checked with `npm run economy:simulate` (docs/GAME_BALANCE.md).
 */

/** XP for one accepted word: base + perExtraLetter * (length - 3). Unchanged from v0.1. */
export const XP_PER_WORD = { base: 10, perExtraLetter: 5 } as const;

/** Flat XP for finishing a round (any mode), so short rounds still progress. */
export const XP_ROUND_COMPLETE = 25;

/**
 * Hybrid level curve. XP needed to go from `level` to `level + 1`:
 *   level <= flatUntilLevel : flatXp
 *   otherwise               : base + quadratic * (level - flatUntilLevel)^2
 * Defaults: 200 XP for levels 1-5, then 200 + 8 * (level - 5)^2.
 */
export const XP_CURVE = {
  flatUntilLevel: 5,
  flatXp: 200,
  base: 200,
  quadratic: 8,
} as const;

export const MAX_LEVEL = 99;

/**
 * Fixed coins granted on reaching a new level (prize pacing). Not affected
 * by the Coin Boost upgrade.
 */
export function levelUpCoins(newLevel: number): number {
  return 20 + Math.floor(newLevel / 5) * 10;
}

/** How many applied round ids to remember for duplicate-reward protection. */
export const PROCESSED_ROUNDS_MEMORY = 50;
