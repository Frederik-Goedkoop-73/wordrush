/**
 * Shop catalogue. All items are cosmetic. IDs are stable and saved in player
 * data. `artId` points at src/art (avatars/characters) or src/theme/cosmetics.
 * Prices are initial balancing values (docs/GAME_BALANCE.md): a typical
 * Classic round earns ~25-60 coins.
 */
import type { ShopItem } from '../types/shop';

export const SHOP_ITEMS: readonly ShopItem[] = [
  // Free starter set
  {
    id: 'avatar.spark',
    kind: 'avatar',
    name: 'Spark',
    description: 'A bright beginning.',
    price: 0,
    artId: 'spark',
    isDefault: true,
  },
  {
    id: 'char.pip',
    kind: 'character',
    name: 'Pip',
    description: 'A cheerful letter block.',
    price: 0,
    artId: 'pip',
    isDefault: true,
  },
  {
    id: 'theme.midnight',
    kind: 'theme',
    name: 'Midnight',
    description: 'Deep navy calm.',
    price: 0,
    artId: 'theme.midnight',
    isDefault: true,
  },
  {
    id: 'tile.paper',
    kind: 'tile',
    name: 'Paper Tiles',
    description: 'Warm, classic, readable.',
    price: 0,
    artId: 'tile.paper',
    isDefault: true,
  },
  {
    id: 'trail.mint',
    kind: 'trail',
    name: 'Mint Trail',
    description: 'Fresh and crisp.',
    price: 0,
    artId: 'trail.mint',
    isDefault: true,
  },
  {
    id: 'fx.sparkle',
    kind: 'celebration',
    name: 'Sparkle',
    description: 'A little twinkle.',
    price: 0,
    artId: 'fx.sparkle',
    isDefault: true,
  },

  // Unlockables
  { id: 'avatar.comet', kind: 'avatar', name: 'Comet', description: 'Always in a hurry.', price: 120, artId: 'comet' },
  { id: 'avatar.leaf', kind: 'avatar', name: 'Leaf', description: 'Calm and growing.', price: 150, artId: 'leaf' },
  { id: 'avatar.wave', kind: 'avatar', name: 'Wave', description: 'Goes with the flow.', price: 200, artId: 'wave' },
  {
    id: 'avatar.crown',
    kind: 'avatar',
    name: 'Crown',
    description: 'For word royalty.',
    price: 600,
    requiresLevel: 10,
    artId: 'crown',
  },
  { id: 'char.mo', kind: 'character', name: 'Mo', description: 'A sleepy moon moth.', price: 300, artId: 'mo' },
  {
    id: 'char.tumble',
    kind: 'character',
    name: 'Tumble',
    description: 'A dice with ideas.',
    price: 450,
    requiresLevel: 5,
    artId: 'tumble',
  },
  {
    id: 'theme.aurora',
    kind: 'theme',
    name: 'Aurora',
    description: 'Northern-sky teal.',
    price: 250,
    artId: 'theme.aurora',
  },
  {
    id: 'theme.plum',
    kind: 'theme',
    name: 'Plum Dusk',
    description: 'Violet evening glow.',
    price: 250,
    artId: 'theme.plum',
  },
  {
    id: 'tile.slate',
    kind: 'tile',
    name: 'Slate Tiles',
    description: 'Dark tiles, light letters.',
    price: 200,
    artId: 'tile.slate',
  },
  {
    id: 'tile.candy',
    kind: 'tile',
    name: 'Candy Tiles',
    description: 'Soft and round.',
    price: 300,
    artId: 'tile.candy',
  },
  {
    id: 'trail.sunset',
    kind: 'trail',
    name: 'Sunset Trail',
    description: 'Warm orange glow.',
    price: 150,
    artId: 'trail.sunset',
  },
  {
    id: 'trail.comet',
    kind: 'trail',
    name: 'Comet Trail',
    description: 'Wide icy streak.',
    price: 220,
    artId: 'trail.comet',
  },
  {
    id: 'fx.confetti',
    kind: 'celebration',
    name: 'Confetti',
    description: 'Party for long words.',
    price: 350,
    artId: 'fx.confetti',
  },
];

export const DEFAULT_ITEM_IDS: readonly string[] = SHOP_ITEMS.filter((i) => i.isDefault).map((i) => i.id);

export function findShopItem(id: string): ShopItem | undefined {
  return SHOP_ITEMS.find((i) => i.id === id);
}

export const DEFAULT_EQUIPPED = {
  avatar: 'avatar.spark',
  character: 'char.pip',
  theme: 'theme.midnight',
  tile: 'tile.paper',
  trail: 'trail.mint',
  celebration: 'fx.sparkle',
} as const;
