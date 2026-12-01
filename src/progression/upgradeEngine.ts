/**
 * Permanent upgrades: tier lookup, prices, additive multipliers and the
 * fair fractional-reward calculation. Pure functions over the profile.
 */
import { BASE_MULTIPLIER_PERCENT, MAX_UPGRADE_TIER, PERCENT_PER_TIER, UPGRADE_PRICES } from '../config/upgradeConfig';
import type { PlayerProfile } from '../types/player';
import type { PurchaseError, UpgradeKind } from '../types/progression';

export function clampTier(tier: unknown): number {
  return typeof tier === 'number' && Number.isFinite(tier)
    ? Math.max(0, Math.min(MAX_UPGRADE_TIER, Math.floor(tier)))
    : 0;
}

export function upgradeTier(profile: PlayerProfile, kind: UpgradeKind): number {
  return clampTier(profile.upgrades?.[kind]);
}

/** Additive: 100 + 10 x tier (tier 10 = 200 = 2.0x). */
export function multiplierPercent(tier: number): number {
  return BASE_MULTIPLIER_PERCENT + PERCENT_PER_TIER * clampTier(tier);
}

export function multiplierFor(profile: PlayerProfile, kind: UpgradeKind): number {
  return multiplierPercent(upgradeTier(profile, kind)) / 100;
}

/** Price of the next tier, or null at max tier. */
export function nextTierPrice(currentTier: number): number | null {
  const t = clampTier(currentTier);
  return t >= MAX_UPGRADE_TIER ? null : (UPGRADE_PRICES[t] as number);
}

/** Coins needed to buy every remaining tier. */
export function remainingUpgradeCost(currentTier: number): number {
  return UPGRADE_PRICES.slice(clampTier(currentTier)).reduce((a, b) => a + b, 0);
}

/**
 * Apply an integer percentage to an integer reward, carrying the fraction
 * in hundredths. Returns the whole units to pay and the new carry (0..99).
 * Exact integer arithmetic: no float rounding, no lost or invented fractions.
 */
export function applyMultiplier(base: number, percent: number, carry: number): { amount: number; carry: number } {
  const b = Math.max(0, Math.floor(base));
  const c = Math.max(0, Math.min(99, Math.floor(carry)));
  const hundredths = b * percent + c;
  return { amount: Math.floor(hundredths / 100), carry: hundredths % 100 };
}

export function canBuyUpgrade(profile: PlayerProfile, kind: UpgradeKind, expectedTier?: number): PurchaseError | null {
  const tier = upgradeTier(profile, kind);
  // Guards against a double tap: the UI passes the tier it displayed.
  if (expectedTier !== undefined && expectedTier !== tier) return 'stale_tier';
  const price = nextTierPrice(tier);
  if (price === null) return 'max_tier';
  if (profile.coins < price) return 'insufficient_coins';
  return null;
}

export type UpgradePurchaseResult =
  | { ok: true; profile: PlayerProfile; tier: number; price: number }
  | { ok: false; error: PurchaseError; profile: PlayerProfile };

/** Buys exactly one tier. Never changes anything on failure. */
export function buyUpgrade(profile: PlayerProfile, kind: UpgradeKind, expectedTier?: number): UpgradePurchaseResult {
  const error = canBuyUpgrade(profile, kind, expectedTier);
  if (error) return { ok: false, error, profile };
  const tier = upgradeTier(profile, kind);
  const price = nextTierPrice(tier) as number;
  return {
    ok: true,
    tier: tier + 1,
    price,
    profile: {
      ...profile,
      coins: profile.coins - price,
      upgrades: { ...profile.upgrades, [kind]: tier + 1 },
    },
  };
}
