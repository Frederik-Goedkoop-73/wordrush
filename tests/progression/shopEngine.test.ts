import { AVATARS } from '../../src/config/avatarConfig';
import { COSMETICS, DEFAULT_COSMETIC_IDS } from '../../src/config/cosmeticConfig';
import { THEMES } from '../../src/config/themeConfig';
import { canPurchase, equipItem, isEquipped, purchaseItem, requirementLabel } from '../../src/progression/shopEngine';
import { totalXpForLevel } from '../../src/progression/xpEngine';
import { profile } from '../helpers/profiles';

const priceOf = (id: string) => {
  const c = COSMETICS.find((x) => x.id === id);
  return c?.unlock.type === 'purchase' ? c.unlock.price : NaN;
};

describe('cosmetic shop', () => {
  it('starts with one free default avatar and one free default theme', () => {
    expect(DEFAULT_COSMETIC_IDS).toEqual(['avatar.cat', 'theme.midnight']);
    expect(profile().equipped).toEqual({ avatar: 'avatar.cat', theme: 'theme.midnight' });
  });

  it('purchases an item and deducts coins', () => {
    const r = purchaseItem(profile({ coins: 500 }), 'avatar.dog');
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.profile.coins).toBe(500 - priceOf('avatar.dog'));
      expect(r.profile.unlockedItems).toContain('avatar.dog');
    }
  });

  it('refuses with insufficient coins and changes nothing', () => {
    const p = profile({ coins: 50 });
    expect(purchaseItem(p, 'avatar.dog')).toEqual({ ok: false, error: 'insufficient_coins', profile: p });
  });

  it('refuses already owned, unknown and level-locked items; a second purchase cannot charge twice', () => {
    const p = profile({ coins: 10_000 });
    expect(canPurchase(p, 'avatar.cat')).toBe('already_owned');
    expect(canPurchase(p, 'nope')).toBe('not_found');
    expect(canPurchase(p, 'avatar.robot')).toBe('level_too_low');
    expect(canPurchase({ ...p, xp: totalXpForLevel(15) }, 'avatar.robot')).toBeNull();
    const first = purchaseItem(p, 'avatar.frog');
    if (!first.ok) throw new Error(first.error);
    const again = purchaseItem(first.profile, 'avatar.frog');
    expect(again).toMatchObject({ ok: false, error: 'already_owned' });
    expect(again.profile.coins).toBe(first.profile.coins);
  });

  it('level rewards and achievement exclusives can never be bought', () => {
    const rich = profile({ coins: 1e6, xp: totalXpForLevel(99) });
    for (const c of COSMETICS.filter((x) => x.unlock.type === 'level' || x.unlock.type === 'achievement')) {
      expect(canPurchase(rich, c.id)).toBe('not_purchasable');
      expect(purchaseItem(rich, c.id).ok).toBe(false);
    }
  });

  it('equips only owned items, into the right slot', () => {
    let p = profile({ coins: 1000 });
    expect(equipItem(p, 'theme.sage')).toBe(p);
    const bought = purchaseItem(p, 'theme.sage');
    if (!bought.ok) throw new Error('purchase failed');
    p = equipItem(bought.profile, 'theme.sage');
    expect(p.equipped).toEqual({ avatar: 'avatar.cat', theme: 'theme.sage' });
    expect(isEquipped(p, 'theme.sage')).toBe(true);
    expect(isEquipped(p, 'theme.midnight')).toBe(false);
  });

  it('describes unlock requirements', () => {
    const t = (id: string) => (id === 'ach.centurion' ? 'Centurion' : id);
    const find = (id: string) => COSMETICS.find((c) => c.id === id)!;
    expect(requirementLabel(find('avatar.owl'), t)).toBe('Reach level 5');
    expect(requirementLabel(find('theme.celestial'), t)).toBe('Achievement: Centurion');
    expect(requirementLabel(find('avatar.robot'), t)).toMatch(/from level 15/);
  });

  it('has all four rarities and all three acquisition methods for both kinds', () => {
    for (const list of [AVATARS, THEMES]) {
      const types = new Set(list.map((c) => c.unlock.type));
      expect(types).toEqual(new Set(['default', 'purchase', 'level', 'achievement']));
    }
    expect(new Set(COSMETICS.map((c) => c.rarity))).toEqual(new Set(['common', 'rare', 'epic', 'legendary']));
  });
});
