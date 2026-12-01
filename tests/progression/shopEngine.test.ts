import { SHOP_ITEMS } from '../../src/config/shopConfig';
import { evaluateAchievements } from '../../src/progression/achievementEngine';
import { ACHIEVEMENTS } from '../../src/config/achievementConfig';
import { canPurchase, equipItem, isEquipped, purchaseItem } from '../../src/progression/shopEngine';
import { totalXpForLevel } from '../../src/progression/xpEngine';
import { profile } from '../helpers/profiles';

describe('shop', () => {
  it('has at least eight paid unlockables and a free default avatar', () => {
    expect(SHOP_ITEMS.filter((i) => i.price > 0).length).toBeGreaterThanOrEqual(8);
    expect(SHOP_ITEMS.find((i) => i.kind === 'avatar' && i.isDefault && i.price === 0)).toBeTruthy();
    expect(new Set(SHOP_ITEMS.map((i) => i.id)).size).toBe(SHOP_ITEMS.length);
  });

  it('purchases an item and deducts coins', () => {
    const r = purchaseItem(profile({ coins: 500 }), 'avatar.comet');
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.profile.coins).toBe(380);
      expect(r.profile.unlockedItems).toContain('avatar.comet');
    }
  });

  it('refuses with insufficient coins and changes nothing', () => {
    const p = profile({ coins: 50 });
    const r = purchaseItem(p, 'avatar.comet');
    expect(r).toEqual({ ok: false, error: 'insufficient_coins', profile: p });
  });

  it('refuses already owned, unknown and level-locked items', () => {
    const p = profile({ coins: 10_000 });
    expect(canPurchase(p, 'avatar.spark')).toBe('already_owned');
    expect(canPurchase(p, 'nope')).toBe('not_found');
    expect(canPurchase(p, 'avatar.crown')).toBe('level_too_low');
    expect(canPurchase({ ...p, xp: totalXpForLevel(10) }, 'avatar.crown')).toBeNull();
  });

  it('equips only owned items, into the right slot', () => {
    let p = profile({ coins: 1000 });
    expect(equipItem(p, 'theme.aurora')).toBe(p);
    const bought = purchaseItem(p, 'theme.aurora');
    if (!bought.ok) throw new Error('purchase failed');
    p = equipItem(bought.profile, 'theme.aurora');
    expect(p.equipped.theme).toBe('theme.aurora');
    expect(p.equipped.avatar).toBe('avatar.spark');
    expect(isEquipped(p, 'theme.aurora')).toBe(true);
  });

  it('Collector unlocks after five purchases (starter items do not count)', () => {
    let p = profile({ coins: 100_000 });
    const toBuy = ['avatar.comet', 'avatar.leaf', 'avatar.wave', 'theme.aurora', 'theme.plum'];
    for (const [i, id] of toBuy.entries()) {
      const r = purchaseItem(p, id);
      if (!r.ok) throw new Error(r.error);
      p = r.profile;
      const unlocked = evaluateAchievements(ACHIEVEMENTS, { profile: p }).map((a) => a.id);
      expect(unlocked.includes('ach.collector')).toBe(i === 4);
    }
  });
});
