import { MAX_UPGRADE_TIER, UPGRADE_PRICES } from '../../src/config/upgradeConfig';
import {
  applyMultiplier,
  buyUpgrade,
  canBuyUpgrade,
  multiplierFor,
  multiplierPercent,
  nextTierPrice,
  remainingUpgradeCost,
} from '../../src/progression/upgradeEngine';
import { profile } from '../helpers/profiles';

describe('upgrade configuration', () => {
  it('uses the ten provisional prices', () => {
    expect(UPGRADE_PRICES).toEqual([100, 175, 300, 500, 800, 1250, 1900, 2800, 4200, 6000]);
    expect(MAX_UPGRADE_TIER).toBe(10);
    expect(remainingUpgradeCost(0)).toBe(18_025);
  });

  it('multipliers are additive: +10 percentage points per tier, 1.0x to 2.0x', () => {
    expect(multiplierPercent(0)).toBe(100);
    expect(multiplierPercent(1)).toBe(110);
    expect(multiplierPercent(3)).toBe(130); // not 1.1^3 = 133.1
    expect(multiplierPercent(10)).toBe(200);
    expect(multiplierPercent(15)).toBe(200); // clamped
    expect(multiplierPercent(-2)).toBe(100);
  });

  it('reads multipliers from the profile', () => {
    const p = profile({ upgrades: { xpBoost: 4, coinBoost: 10 } });
    expect(multiplierFor(p, 'xpBoost')).toBeCloseTo(1.4);
    expect(multiplierFor(p, 'coinBoost')).toBe(2);
  });

  it('prices the next tier and reports max tier', () => {
    expect(nextTierPrice(0)).toBe(100);
    expect(nextTierPrice(9)).toBe(6000);
    expect(nextTierPrice(10)).toBeNull();
  });
});

describe('fractional rewards', () => {
  it('carries fractions exactly instead of rounding', () => {
    // 1.1 x 37 = 40.7 -> pay 40, carry 0.70
    expect(applyMultiplier(37, 110, 0)).toEqual({ amount: 40, carry: 70 });
    // next round 1.1 x 37 + 0.70 = 41.4 -> pay 41, carry 0.40
    expect(applyMultiplier(37, 110, 70)).toEqual({ amount: 41, carry: 40 });
  });

  it('pays exactly base x multiplier over many rounds (no drift, no loss)', () => {
    let carry = 0;
    let paid = 0;
    for (let i = 0; i < 1000; i++) {
      const r = applyMultiplier(13, 130, carry);
      paid += r.amount;
      carry = r.carry;
    }
    expect(paid * 100 + carry).toBe(13 * 130 * 1000);
  });

  it('is exact at 1.0x and handles zero and invalid input', () => {
    expect(applyMultiplier(55, 100, 0)).toEqual({ amount: 55, carry: 0 });
    expect(applyMultiplier(0, 200, 99)).toEqual({ amount: 0, carry: 99 });
    expect(applyMultiplier(-5, 150, 500)).toEqual({ amount: 0, carry: 99 });
  });
});

describe('buying upgrades', () => {
  it('buys one tier and deducts the price', () => {
    const r = buyUpgrade(profile({ coins: 250 }), 'coinBoost');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.profile.coins).toBe(150);
    expect(r.profile.upgrades).toEqual({ xpBoost: 0, coinBoost: 1 });
    expect(r.tier).toBe(1);
  });

  it('refuses without enough coins and changes nothing', () => {
    const p = profile({ coins: 99 });
    expect(buyUpgrade(p, 'xpBoost')).toEqual({ ok: false, error: 'insufficient_coins', profile: p });
  });

  it('refuses beyond the maximum tier', () => {
    const p = profile({ coins: 1e6, upgrades: { xpBoost: 10, coinBoost: 0 } });
    expect(canBuyUpgrade(p, 'xpBoost')).toBe('max_tier');
  });

  it('a double tap cannot buy two tiers (expected-tier guard)', () => {
    const p0 = profile({ coins: 1000 });
    const first = buyUpgrade(p0, 'xpBoost', 0);
    if (!first.ok) throw new Error('first purchase failed');
    const second = buyUpgrade(first.profile, 'xpBoost', 0); // same displayed tier
    expect(second).toMatchObject({ ok: false, error: 'stale_tier' });
    expect(second.profile.coins).toBe(900);
    expect(second.profile.upgrades.xpBoost).toBe(1);
  });

  it('buying all tiers costs the sum of the price list', () => {
    let p = profile({ coins: 18_025 });
    for (let i = 0; i < 10; i++) {
      const r = buyUpgrade(p, 'coinBoost', i);
      if (!r.ok) throw new Error(r.error);
      p = r.profile;
    }
    expect(p.coins).toBe(0);
    expect(multiplierFor(p, 'coinBoost')).toBe(2);
  });
});
