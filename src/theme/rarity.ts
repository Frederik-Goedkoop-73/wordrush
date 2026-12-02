import type { Rarity } from '../types/progression';

export const RARITY_LABEL: Record<Rarity, string> = {
  common: 'Common',
  rare: 'Rare',
  epic: 'Epic',
  legendary: 'Legendary',
};

/** Accent colour per rarity (badges, placeholder rings). */
export const RARITY_COLOR: Record<Rarity, string> = {
  common: '#8D9BD0',
  rare: '#5AA9FF',
  epic: '#A98BFF',
  legendary: '#FFD34D',
};
