/**
 * XP and level curve. Values are initial balancing guesses (spec section 8
 * asks for a "configurable progression curve"); see docs/GAME_BALANCE.md.
 */

/** XP for one accepted word: base + perExtraLetter * (length - 3). */
export const XP_PER_WORD = { base: 10, perExtraLetter: 5 } as const;

/** Flat XP for finishing a round (any mode), so short rounds still progress. */
export const XP_ROUND_COMPLETE = 25;

/**
 * XP needed to go from level n to n+1 = LEVEL_BASE_XP + LEVEL_STEP_XP * (n - 1).
 * Level 1->2: 200 XP (~1 Classic round), 10->11: 875 XP, 30->31: 2375 XP.
 */
export const LEVEL_BASE_XP = 200;
export const LEVEL_STEP_XP = 75;
export const MAX_LEVEL = 99;

/** Coins granted on reaching a new level. */
export function levelUpCoins(newLevel: number): number {
  return 20 + Math.floor(newLevel / 5) * 10;
}

/** How many applied round ids to remember for duplicate-reward protection. */
export const PROCESSED_ROUNDS_MEMORY = 50;
