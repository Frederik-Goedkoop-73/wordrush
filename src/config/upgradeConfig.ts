/**
 * Permanent upgrades. Each tier adds a fixed number of percentage points to
 * one reward multiplier (additive: tier 3 = 1.0 + 3 x 0.10 = 1.3x, never
 * 1.1^3). Multipliers apply to normal gameplay rewards only (word coins and
 * round XP), never to achievement or level-up bonuses, and never to score.
 */
import type { UpgradeDefinition, UpgradeKind } from '../types/progression';

/** Price of tier 1..10 (index 0 = first tier). Same for both upgrades. */
export const UPGRADE_PRICES: readonly number[] = [100, 175, 300, 500, 800, 1250, 1900, 2800, 4200, 6000];

/** Multipliers are stored as integer percentages to avoid float drift. */
export const BASE_MULTIPLIER_PERCENT = 100;
export const PERCENT_PER_TIER = 10;
export const MAX_UPGRADE_TIER = UPGRADE_PRICES.length;

export const UPGRADES: Record<UpgradeKind, UpgradeDefinition> = {
  xpBoost: {
    kind: 'xpBoost',
    name: 'XP Boost',
    description: 'Earn more XP from every round.',
  },
  coinBoost: {
    kind: 'coinBoost',
    name: 'Coin Boost',
    description: 'Earn more coins from the words you find.',
  },
};

export const UPGRADE_ORDER: readonly UpgradeKind[] = ['xpBoost', 'coinBoost'];
