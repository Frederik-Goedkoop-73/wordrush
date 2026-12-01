/**
 * Cosmetic ownership, purchase and equipping (avatars and themes).
 * Upgrades are in upgradeEngine; automatic unlocks in unlockEngine.
 */
import { COSMETICS } from '../config/cosmeticConfig';
import type { PlayerProfile } from '../types/player';
import type { CosmeticDefinition, PurchaseError } from '../types/progression';
import { levelForXp } from './xpEngine';

export type PurchaseResult =
  | { ok: true; profile: PlayerProfile; item: CosmeticDefinition }
  | { ok: false; error: PurchaseError; profile: PlayerProfile };

export function isOwned(profile: PlayerProfile, itemId: string): boolean {
  return profile.unlockedItems.includes(itemId);
}

export function isEquipped(profile: PlayerProfile, itemId: string): boolean {
  return profile.equipped.avatar === itemId || profile.equipped.theme === itemId;
}

export function canPurchase(
  profile: PlayerProfile,
  itemId: string,
  catalogue: readonly CosmeticDefinition[] = COSMETICS,
): PurchaseError | null {
  const item = catalogue.find((i) => i.id === itemId);
  if (!item) return 'not_found';
  if (isOwned(profile, itemId)) return 'already_owned';
  // Level and achievement rewards (and starters) are never sold.
  if (item.unlock.type !== 'purchase') return 'not_purchasable';
  if (item.unlock.minLevel && levelForXp(profile.xp) < item.unlock.minLevel) return 'level_too_low';
  if (profile.coins < item.unlock.price) return 'insufficient_coins';
  return null;
}

/** Deducts coins and unlocks the item. Never changes anything on failure. */
export function purchaseItem(
  profile: PlayerProfile,
  itemId: string,
  catalogue: readonly CosmeticDefinition[] = COSMETICS,
): PurchaseResult {
  const error = canPurchase(profile, itemId, catalogue);
  if (error) return { ok: false, error, profile };
  const item = catalogue.find((i) => i.id === itemId) as CosmeticDefinition;
  const price = item.unlock.type === 'purchase' ? item.unlock.price : 0;
  return {
    ok: true,
    item,
    profile: { ...profile, coins: profile.coins - price, unlockedItems: [...profile.unlockedItems, item.id] },
  };
}

/** Equip an owned avatar or theme. Returns the same profile if not allowed. */
export function equipItem(
  profile: PlayerProfile,
  itemId: string,
  catalogue: readonly CosmeticDefinition[] = COSMETICS,
): PlayerProfile {
  const item = catalogue.find((i) => i.id === itemId);
  if (!item || !isOwned(profile, itemId)) return profile;
  if (profile.equipped[item.kind] === itemId) return profile;
  return { ...profile, equipped: { ...profile.equipped, [item.kind]: itemId } };
}

/** Short requirement text for locked items, e.g. "Level 10" or "Achievement: Centurion". */
export function requirementLabel(item: CosmeticDefinition, achievementTitle: (id: string) => string): string {
  const u = item.unlock;
  switch (u.type) {
    case 'default':
      return 'Starter';
    case 'purchase':
      return u.minLevel ? `${u.price} coins · from level ${u.minLevel}` : `${u.price} coins`;
    case 'level':
      return `Reach level ${u.level}`;
    case 'achievement':
      return `Achievement: ${achievementTitle(u.achievementId)}`;
  }
}
