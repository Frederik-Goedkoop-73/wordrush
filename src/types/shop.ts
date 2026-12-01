export type ShopItemKind = 'avatar' | 'character' | 'theme' | 'tile' | 'trail' | 'celebration';

export interface ShopItem {
  /** Stable id, never renamed once shipped (saved in player data). */
  id: string;
  kind: ShopItemKind;
  name: string;
  description: string;
  /** Coin price; 0 = free starter item. */
  price: number;
  /** Optional minimum player level to purchase. */
  requiresLevel?: number;
  /** Key into the art registry (avatars/characters) or cosmetics tables. */
  artId: string;
  /** Owned from the start. */
  isDefault?: boolean;
}

export type PurchaseError = 'not_found' | 'already_owned' | 'insufficient_coins' | 'level_too_low';
