/**
 * Avatar registry. Data only: adding an avatar = drop an SVG in
 * assets/avatars/<rarity>/, run `npm run assets:build`, add an entry here.
 * Rarity comes from the art's folder (common, rare, epic, legendary), so it
 * is not repeated here. See docs/ASSET_GUIDE.md.
 *
 * Ids are saved in player data: never rename or reuse one. Ids retired in
 * 0.4.0 are listed in V3_RETIRED_COSMETICS (src/services/migrationService.ts).
 */
import { SVG_AVATAR_RARITY } from '../assets/generated/svgRegistry';
import type { AvatarDefinition } from '../types/progression';

export const DEFAULT_AVATAR_ID = 'avatar.cat';

type AvatarEntry = Omit<AvatarDefinition, 'kind' | 'rarity' | 'art'> & { art: string };

/** Fills in kind and the folder rarity (unknown art falls back to common). */
const avatar = (a: AvatarEntry): AvatarDefinition => ({
  kind: 'avatar',
  ...a,
  rarity: SVG_AVATAR_RARITY[a.art] ?? 'common',
});

export const AVATARS: readonly AvatarDefinition[] = [
  // Common: starter + cheap coin purchases
  avatar({
    id: 'avatar.cat',
    name: 'Cat',
    description: 'Curious about every letter.',
    unlock: { type: 'default' },
    art: 'cat',
  }),
  avatar({
    id: 'avatar.dog',
    name: 'Dog',
    description: 'Fetches words all day.',
    unlock: { type: 'purchase', price: 150 },
    art: 'dog',
  }),
  avatar({
    id: 'avatar.frog',
    name: 'Frog',
    description: 'Hops from tile to tile.',
    unlock: { type: 'purchase', price: 200 },
    art: 'frog',
  }),
  avatar({
    id: 'avatar.rabbit',
    name: 'Rabbit',
    description: 'Quick on the draw.',
    unlock: { type: 'purchase', price: 250 },
    art: 'rabbit',
  }),
  avatar({
    id: 'avatar.bear',
    name: 'Bear',
    description: 'Big words, big hugs.',
    unlock: { type: 'purchase', price: 300 },
    art: 'bear',
  }),
  avatar({
    id: 'avatar.panda',
    name: 'Panda',
    description: 'Calm under the clock.',
    unlock: { type: 'purchase', price: 350 },
    art: 'panda',
  }),

  // Rare
  avatar({
    id: 'avatar.owl',
    name: 'Owl',
    description: 'Reached level 5.',
    unlock: { type: 'level', level: 5 },
    art: 'owl',
  }),
  avatar({
    id: 'avatar.penguin',
    name: 'Penguin',
    description: 'Cool, calm, collected.',
    unlock: { type: 'purchase', price: 400, minLevel: 5 },
    art: 'penguin',
  }),
  avatar({
    id: 'avatar.koala',
    name: 'Koala',
    description: 'Hangs on to every streak.',
    unlock: { type: 'purchase', price: 550, minLevel: 8 },
    art: 'koala',
  }),
  avatar({
    id: 'avatar.fox',
    name: 'Fox',
    description: 'Quick and clever.',
    unlock: { type: 'purchase', price: 700, minLevel: 10 },
    art: 'fox',
  }),
  avatar({
    id: 'avatar.raccoon',
    name: 'Raccoon',
    description: 'Reached level 10.',
    unlock: { type: 'level', level: 10 },
    art: 'raccoon',
  }),
  avatar({
    id: 'avatar.axolotl',
    name: 'Axolotl',
    description: 'Always smiling.',
    unlock: { type: 'purchase', price: 900, minLevel: 12 },
    art: 'axolotl',
  }),

  // Epic
  avatar({
    id: 'avatar.robot',
    name: 'Robot',
    description: 'Computes every path.',
    unlock: { type: 'purchase', price: 1500, minLevel: 15 },
    art: 'robot',
  }),
  avatar({
    id: 'avatar.astronaut',
    name: 'Astronaut',
    description: 'Reached level 20.',
    unlock: { type: 'level', level: 20 },
    art: 'astronaut',
  }),
  avatar({
    id: 'avatar.wizard',
    name: 'Wizard',
    description: 'Found a nine-letter word.',
    unlock: { type: 'achievement', achievementId: 'ach.word_giant' },
    art: 'wizard',
  }),
  avatar({
    id: 'avatar.ninja',
    name: 'Ninja',
    description: 'Eight words in ten seconds.',
    unlock: { type: 'achievement', achievementId: 'ach.lightning' },
    art: 'ninja',
  }),
  avatar({
    id: 'avatar.ghost',
    name: 'Ghost',
    description: 'Collected ten cosmetics.',
    unlock: { type: 'achievement', achievementId: 'ach.curator' },
    art: 'ghost',
  }),
  avatar({
    id: 'avatar.alien',
    name: 'Alien',
    description: 'Completed 100 quests.',
    unlock: { type: 'achievement', achievementId: 'ach.pathfinder' },
    art: 'alien',
  }),

  // Legendary
  avatar({
    id: 'avatar.phoenix',
    name: 'Phoenix',
    description: 'Rises from every round.',
    unlock: { type: 'purchase', price: 5000, minLevel: 30 },
    art: 'phoenix',
  }),
  avatar({
    id: 'avatar.sun_guardian',
    name: 'Sun Guardian',
    description: 'Keeper of the daylight words.',
    unlock: { type: 'purchase', price: 8000, minLevel: 35 },
    art: 'sun-guardian',
  }),
  avatar({
    id: 'avatar.dragon',
    name: 'Dragon',
    description: 'Reached level 40.',
    unlock: { type: 'level', level: 40 },
    art: 'dragon',
  }),
  avatar({
    id: 'avatar.moon_guardian',
    name: 'Moon Guardian',
    description: 'Reached level 50.',
    unlock: { type: 'level', level: 50 },
    art: 'moon-guardian',
  }),
  avatar({
    id: 'avatar.unicorn',
    name: 'Unicorn',
    description: 'Scored 10,000 in Classic.',
    unlock: { type: 'achievement', achievementId: 'ach.score_legend' },
    art: 'unicorn',
  }),
  avatar({
    id: 'avatar.kraken',
    name: 'Kraken',
    description: 'Completed a Legendary quest.',
    unlock: { type: 'achievement', achievementId: 'ach.legend_hunter' },
    art: 'kraken',
  }),
];
