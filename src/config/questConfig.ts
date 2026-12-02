/**
 * Quest balancing (data only). Logic: src/quests. Docs: docs/QUESTS.md.
 *
 * - Change a reward: edit QUEST_REWARDS. Rewards are fixed: XP/Coin Boost
 *   upgrades never apply to them.
 * - Change difficulty: edit a template's `targets`.
 * - Add a quest: add a template with a new, never-reused id. A template only
 *   appears in the period/rarity pools it lists targets for.
 * - Legendary targets are allowed for weekly only (enforced by the types and
 *   by tests/quests/questConfig.test.ts).
 *
 * Calibration (Classic, per round; docs/ECONOMY_SIMULATION.md): casual ~10
 * words / 1,900 points, regular ~18 / 4,000, expert ~31 / 8,100.
 */
import type { QuestPeriod, QuestRarity, QuestReward, QuestTemplate, RegularQuestRarity } from '../types/quests';

/** Fixed rewards per quest, snapshotted into each quest when it is generated. */
export const QUEST_REWARDS: {
  daily: Record<RegularQuestRarity, QuestReward>;
  weekly: Record<QuestRarity, QuestReward>;
} = {
  daily: {
    common: { xp: 75, coins: 20 },
    hard: { xp: 200, coins: 50 },
  },
  weekly: {
    common: { xp: 300, coins: 75 },
    hard: { xp: 600, coins: 150 },
    legendary: { xp: 1500, coins: 400 },
  },
};

/** Regular slots, in display order. Exactly three per set. */
export const QUEST_SLOTS: Record<QuestPeriod, readonly RegularQuestRarity[]> = {
  daily: ['common', 'common', 'hard'],
  weekly: ['common', 'common', 'hard'],
};

/** Reward-ledger length kept in the save (newest last). */
export const QUEST_HISTORY_LIMIT = 200;

/** Tracked event ids kept for duplicate protection. */
export const QUEST_EVENT_MEMORY = 50;

export const QUEST_TEMPLATES: readonly QuestTemplate[] = [
  // ------------------------------------------------------------ cumulative
  {
    id: 'quest.words',
    title: 'Word Collector',
    text: 'Find {n} words in any mode.',
    objective: { type: 'words_found' },
    targets: {
      daily: { common: [25, 30, 40], hard: [60, 80] },
      weekly: { common: [150, 200], hard: [300, 350], legendary: [400, 500] },
    },
    weight: 2,
  },
  {
    id: 'quest.rounds',
    title: 'Warm Up',
    text: 'Complete {n} rounds.',
    objective: { type: 'rounds_played' },
    targets: {
      daily: { common: [3, 4, 5] },
      weekly: { common: [15, 20], legendary: [30] },
    },
  },
  {
    id: 'quest.score_total',
    title: 'Point Builder',
    text: 'Score {n} points in total.',
    objective: { type: 'total_score' },
    targets: {
      daily: { common: [6_000, 8_000], hard: [15_000, 20_000] },
      weekly: { common: [40_000, 60_000], hard: [90_000], legendary: [100_000] },
    },
  },
  {
    id: 'quest.long5',
    title: 'Stretch Out',
    text: 'Find {n} words of 5+ letters.',
    objective: { type: 'long_words', minLength: 5 },
    targets: {
      daily: { common: [4, 6], hard: [12] },
      weekly: { common: [25, 30], hard: [50] },
    },
  },
  {
    id: 'quest.long6',
    title: 'Big Vocabulary',
    text: 'Find {n} words of 6+ letters.',
    objective: { type: 'long_words', minLength: 6 },
    targets: {
      daily: { hard: [3, 4] },
      weekly: { hard: [15, 20], legendary: [30] },
    },
  },
  {
    id: 'quest.long7',
    title: 'Word Giant',
    text: 'Find {n} words of 7+ letters.',
    objective: { type: 'long_words', minLength: 7 },
    targets: {
      weekly: { hard: [4], legendary: [8] },
    },
  },
  {
    id: 'quest.coins',
    title: 'Coin Gatherer',
    text: 'Earn {n} coins from words.',
    objective: { type: 'coins_earned' },
    targets: {
      daily: { common: [50, 70] },
      weekly: { common: [300, 400], hard: [600] },
    },
  },
  {
    id: 'quest.blitz_rounds',
    title: 'Blitz Run',
    text: 'Complete {n} Blitz rounds.',
    objective: { type: 'rounds_played', mode: 'blitz' },
    targets: {
      daily: { common: [2, 3] },
      weekly: { common: [10], hard: [20] },
    },
  },
  {
    id: 'quest.zen_words',
    title: 'Zen Garden',
    text: 'Find {n} words in Zen mode.',
    objective: { type: 'words_found', mode: 'zen' },
    targets: {
      daily: { common: [20, 25] },
      weekly: { common: [100], hard: [200] },
    },
  },
  {
    id: 'quest.classic_words',
    title: 'Classic Hunter',
    text: 'Find {n} words in Classic mode.',
    objective: { type: 'words_found', mode: 'classic' },
    targets: {
      daily: { common: [25, 30] },
      weekly: { common: [150], hard: [250] },
    },
  },

  // ------------------------------------------------------- one-round bests
  {
    id: 'quest.round_score',
    title: 'Big Round',
    text: 'Score {n} points in one round.',
    objective: { type: 'round_score' },
    targets: {
      daily: { hard: [4_000, 5_000] },
      weekly: { hard: [6_000], legendary: [8_000] },
    },
  },
  {
    id: 'quest.round_words',
    title: 'Word Storm',
    text: 'Find {n} words in one round.',
    objective: { type: 'round_words' },
    targets: {
      daily: { hard: [18, 22] },
      weekly: { hard: [25] },
    },
  },
  {
    id: 'quest.combo',
    title: 'Chain Reaction',
    text: 'Reach a {n}-word combo.',
    objective: { type: 'combo' },
    targets: {
      daily: { hard: [4, 5] },
      weekly: { hard: [6] },
    },
  },
  {
    id: 'quest.blitz_score',
    title: 'Blitz Star',
    text: 'Score {n} points in one Blitz round.',
    objective: { type: 'round_score', mode: 'blitz' },
    targets: {
      daily: { hard: [1_500] },
      weekly: { hard: [2_000] },
    },
  },
];
