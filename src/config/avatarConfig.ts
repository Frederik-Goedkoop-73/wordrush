/**
 * Avatar registry. Data only: adding an avatar = drop an SVG in
 * assets/avatars/, run `npm run assets:build`, add an entry here.
 * See docs/ASSET_GUIDE.md. Ids are saved in player data: never rename or
 * reuse one. Entries without `art` (or with art not yet in the registry)
 * render a rarity-coloured placeholder.
 */
import type { AvatarDefinition } from '../types/progression';

export const DEFAULT_AVATAR_ID = 'avatar.spark';

export const AVATARS: readonly AvatarDefinition[] = [
  // Starter
  {
    id: 'avatar.spark',
    kind: 'avatar',
    name: 'Spark',
    description: 'A bright beginning.',
    rarity: 'normal',
    unlock: { type: 'default' },
    art: 'spark',
  },

  // Coin purchases (kept from v0.1 with their original ids)
  {
    id: 'avatar.comet',
    kind: 'avatar',
    name: 'Comet',
    description: 'Always in a hurry.',
    rarity: 'normal',
    unlock: { type: 'purchase', price: 150 },
    art: 'comet',
  },
  {
    id: 'avatar.leaf',
    kind: 'avatar',
    name: 'Leaf',
    description: 'Calm and growing.',
    rarity: 'normal',
    unlock: { type: 'purchase', price: 200 },
    art: 'leaf',
  },
  {
    id: 'avatar.wave',
    kind: 'avatar',
    name: 'Wave',
    description: 'Goes with the flow.',
    rarity: 'rare',
    unlock: { type: 'purchase', price: 400, minLevel: 5 },
    art: 'wave',
  },
  {
    id: 'avatar.crown',
    kind: 'avatar',
    name: 'Crown',
    description: 'For word royalty.',
    rarity: 'epic',
    unlock: { type: 'purchase', price: 1500, minLevel: 15 },
    art: 'crown',
  },
  {
    id: 'avatar.fox',
    kind: 'avatar',
    name: 'Fox',
    description: 'Quick and clever.',
    rarity: 'rare',
    unlock: { type: 'purchase', price: 700, minLevel: 10 },
  },
  {
    id: 'avatar.phoenix',
    kind: 'avatar',
    name: 'Phoenix',
    description: 'Rises from every round.',
    rarity: 'legendary',
    unlock: { type: 'purchase', price: 5000, minLevel: 30 },
  },

  // Level rewards
  {
    id: 'avatar.owl',
    kind: 'avatar',
    name: 'Owl',
    description: 'Reached level 5.',
    rarity: 'rare',
    unlock: { type: 'level', level: 5 },
  },
  {
    id: 'avatar.rocket',
    kind: 'avatar',
    name: 'Rocket',
    description: 'Reached level 20.',
    rarity: 'epic',
    unlock: { type: 'level', level: 20 },
  },
  {
    id: 'avatar.dragon',
    kind: 'avatar',
    name: 'Dragon',
    description: 'Reached level 40.',
    rarity: 'legendary',
    unlock: { type: 'level', level: 40 },
  },

  // Achievement exclusives (never sold)
  {
    id: 'avatar.giant',
    kind: 'avatar',
    name: 'Giant',
    description: 'Found a nine-letter word.',
    rarity: 'epic',
    unlock: { type: 'achievement', achievementId: 'ach.word_giant' },
  },
  {
    id: 'avatar.lightning',
    kind: 'avatar',
    name: 'Lightning',
    description: 'Eight words in ten seconds.',
    rarity: 'epic',
    unlock: { type: 'achievement', achievementId: 'ach.lightning' },
  },
  {
    id: 'avatar.curator',
    kind: 'avatar',
    name: 'Curator',
    description: 'Collected ten cosmetics.',
    rarity: 'epic',
    unlock: { type: 'achievement', achievementId: 'ach.curator' },
  },
  {
    id: 'avatar.laureate',
    kind: 'avatar',
    name: 'Laureate',
    description: 'Scored 10,000 in Classic.',
    rarity: 'legendary',
    unlock: { type: 'achievement', achievementId: 'ach.score_legend' },
  },

  // Quest exclusives (never sold)
  {
    id: 'avatar.compass',
    kind: 'avatar',
    name: 'Compass',
    description: 'Completed 100 quests.',
    rarity: 'epic',
    unlock: { type: 'achievement', achievementId: 'ach.pathfinder' },
    art: 'compass',
  },
  {
    id: 'avatar.laurel',
    kind: 'avatar',
    name: 'Laurel',
    description: 'Completed a Legendary quest.',
    rarity: 'legendary',
    unlock: { type: 'achievement', achievementId: 'ach.legend_hunter' },
    art: 'laurel',
  },
];
