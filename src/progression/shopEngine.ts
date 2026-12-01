import { findShopItem, SHOP_ITEMS } from '../config/shopConfig';
import type { PlayerProfile, EquippedItems } from '../types/player';
import type { PurchaseError, ShopItem, ShopItemKind } from '../types/shop';
import { levelForXp } from './xpEngine';

export type PurchaseResult =
  { ok: true; profile: PlayerProfile; item: ShopItem } | { ok: false; error: PurchaseError; profile: PlayerProfile };

const EQUIP_SLOT: Record<ShopItemKind, keyof EquippedItems> = {
  avatar: 'avatar',
  character: 'character',
  theme: 'theme',
  tile: 'tile',
  trail: 'trail',
  celebration: 'celebration',
};

export function isOwned(profile: PlayerProfile, itemId: string): boolean {
  return profile.unlockedItems.includes(itemId);
}

export function canPurchase(
  profile: PlayerProfile,
  itemId: string,
  catalogue: readonly ShopItem[] = SHOP_ITEMS,
): PurchaseError | null {
  const item = catalogue.find((i) => i.id === itemId);
  if (!item) return 'not_found';
  if (isOwned(profile, itemId)) return 'already_owned';
  if (item.requiresLevel && levelForXp(profile.xp) < item.requiresLevel) return 'level_too_low';
  if (profile.coins < item.price) return 'insufficient_coins';
  return null;
}

/** Deducts coins and unlocks the item. Never changes anything on failure. */
export function purchaseItem(
  profile: PlayerProfile,
  itemId: string,
  catalogue: readonly ShopItem[] = SHOP_ITEMS,
): PurchaseResult {
  const error = canPurchase(profile, itemId, catalogue);
  if (error) return { ok: false, error, profile };
  const item = catalogue.find((i) => i.id === itemId) as ShopItem;
  return {
    ok: true,
    item,
    profile: { ...profile, coins: profile.coins - item.price, unlockedItems: [...profile.unlockedItems, item.id] },
  };
}

/** Equip an owned item into its slot. Returns the same profile if not allowed. */
export function equipItem(profile: PlayerProfile, itemId: string): PlayerProfile {
  const item = findShopItem(itemId);
  if (!item || !isOwned(profile, itemId)) return profile;
  const slot = EQUIP_SLOT[item.kind];
  if (profile.equipped[slot] === itemId) return profile;
  return { ...profile, equipped: { ...profile.equipped, [slot]: itemId } };
}

export function isEquipped(profile: PlayerProfile, itemId: string): boolean {
  return Object.values(profile.equipped).includes(itemId);
}
