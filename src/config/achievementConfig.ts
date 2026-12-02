/**
 * Lifetime achievements (data only). Evaluation: src/progression/achievementEngine.ts.
 * Each unlocks once. Rewards: `rewardCoins` (fixed, never boosted) and/or
 * exclusive cosmetics, which reference the achievement id from
 * avatarConfig/themeConfig (`unlock: { type: 'achievement', ... }`).
 * IDs are saved in player data: never rename or reuse an id.
 */
import type { AchievementDefinition } from '../types/achievements';

export const ACHIEVEMENTS: readonly AchievementDefinition[] = [
  // Total words
  {
    id: 'ach.first_word',
    title: 'First Word',
    description: 'Discover your first word.',
    icon: '✦',
    rewardCoins: 10,
    condition: { type: 'lifetime_words', count: 1 },
  },
  {
    id: 'ach.word_hunter',
    title: 'Word Hunter',
    description: 'Discover 100 words.',
    icon: '◎',
    rewardCoins: 50,
    condition: { type: 'lifetime_words', count: 100 },
  },
  {
    id: 'ach.word_master',
    title: 'Word Master',
    description: 'Discover 1,000 words.',
    icon: '♛',
    rewardCoins: 250,
    condition: { type: 'lifetime_words', count: 1000 },
  },
  {
    id: 'ach.word_legend',
    title: 'Word Legend',
    description: 'Discover 5,000 words.',
    icon: '♜',
    rewardCoins: 500,
    condition: { type: 'lifetime_words', count: 5000 },
  },

  // Word length
  {
    id: 'ach.long_shot',
    title: 'Long Shot',
    description: 'Discover a seven-letter word.',
    icon: '➶',
    rewardCoins: 40,
    condition: { type: 'word_length', length: 7 },
  },
  {
    id: 'ach.eight_wonder',
    title: 'Eighth Wonder',
    description: 'Discover an eight-letter word.',
    icon: '✺',
    rewardCoins: 80,
    condition: { type: 'word_length', length: 8 },
  },
  {
    id: 'ach.word_giant',
    title: 'Word Giant',
    description: 'Discover a nine-letter word.',
    icon: '▲',
    rewardCoins: 120,
    condition: { type: 'word_length', length: 9 },
  },

  // Speed
  {
    id: 'ach.perfect_start',
    title: 'Perfect Start',
    description: 'Discover three words within the first ten seconds.',
    icon: '➤',
    rewardCoins: 30,
    condition: { type: 'words_in_opening', count: 3, windowMs: 10_000 },
  },
  {
    id: 'ach.speed_demon',
    title: 'Speed Demon',
    description: 'Discover five words within ten seconds.',
    icon: '⚡',
    rewardCoins: 40,
    condition: { type: 'words_within_window', count: 5, windowMs: 10_000 },
  },
  {
    id: 'ach.lightning',
    title: 'Lightning',
    description: 'Discover eight words within ten seconds.',
    icon: 'ϟ',
    rewardCoins: 100,
    condition: { type: 'words_within_window', count: 8, windowMs: 10_000 },
  },
  {
    id: 'ach.combo_king',
    title: 'Combo King',
    description: 'Achieve a five-word combo.',
    icon: '✷',
    rewardCoins: 50,
    condition: { type: 'combo', count: 5 },
  },

  // High scores
  {
    id: 'ach.personal_best',
    title: 'Personal Best',
    description: 'Beat a previous personal record.',
    icon: '★',
    rewardCoins: 25,
    condition: { type: 'personal_best' },
  },
  {
    id: 'ach.high_roller',
    title: 'High Roller',
    description: 'Score 5,000 points in Classic mode.',
    icon: '◆',
    rewardCoins: 60,
    condition: { type: 'score_in_mode', mode: 'classic', score: 5000 },
  },
  {
    id: 'ach.blitz_ace',
    title: 'Blitz Ace',
    description: 'Score 3,000 points in Blitz mode.',
    icon: '◈',
    rewardCoins: 100,
    condition: { type: 'score_in_mode', mode: 'blitz', score: 3000 },
  },
  {
    id: 'ach.score_legend',
    title: 'Score Legend',
    description: 'Score 10,000 points in Classic mode.',
    icon: '✪',
    rewardCoins: 200,
    condition: { type: 'score_in_mode', mode: 'classic', score: 10_000 },
  },

  // Games completed
  {
    id: 'ach.regular',
    title: 'Regular',
    description: 'Complete 10 games.',
    icon: '●',
    rewardCoins: 40,
    condition: { type: 'games_played', count: 10 },
  },
  {
    id: 'ach.marathon',
    title: 'Marathon',
    description: 'Complete 50 games.',
    icon: '∞',
    rewardCoins: 100,
    condition: { type: 'games_played', count: 50 },
  },
  {
    id: 'ach.centurion',
    title: 'Centurion',
    description: 'Complete 100 games.',
    icon: 'Ⅽ',
    rewardCoins: 200,
    condition: { type: 'games_played', count: 100 },
  },
  {
    id: 'ach.devoted',
    title: 'Devoted',
    description: 'Complete 500 games.',
    icon: 'Ⅾ',
    rewardCoins: 500,
    condition: { type: 'games_played', count: 500 },
  },

  // Cosmetic collection (starter items do not count)
  {
    id: 'ach.collector',
    title: 'Collector',
    description: 'Collect five avatars or themes.',
    icon: '❖',
    rewardCoins: 50,
    condition: { type: 'items_unlocked', count: 5 },
  },
  {
    id: 'ach.curator',
    title: 'Curator',
    description: 'Collect ten avatars or themes.',
    icon: '❂',
    rewardCoins: 150,
    condition: { type: 'items_unlocked', count: 10 },
  },

  // Quests (counts include daily, weekly and Legendary quests)
  {
    id: 'ach.quest_starter',
    title: 'Quest Starter',
    description: 'Complete your first quest.',
    icon: '✧',
    rewardCoins: 20,
    condition: { type: 'quests_completed', count: 1 },
  },
  {
    id: 'ach.quest_seeker',
    title: 'Quest Seeker',
    description: 'Complete 25 quests.',
    icon: '⚑',
    rewardCoins: 75,
    condition: { type: 'quests_completed', count: 25 },
  },
  {
    id: 'ach.pathfinder',
    title: 'Pathfinder',
    description: 'Complete 100 quests.',
    icon: '⌖',
    rewardCoins: 200,
    condition: { type: 'quests_completed', count: 100 },
  },
  {
    id: 'ach.quest_master',
    title: 'Quest Master',
    description: 'Complete 300 quests.',
    icon: '♞',
    rewardCoins: 400,
    condition: { type: 'quests_completed', count: 300 },
  },
  {
    id: 'ach.legend_hunter',
    title: 'Legend Hunter',
    description: 'Complete a Legendary quest.',
    icon: '✵',
    rewardCoins: 100,
    condition: { type: 'legendary_quests_completed', count: 1 },
  },
  {
    id: 'ach.mythmaker',
    title: 'Mythmaker',
    description: 'Complete 10 Legendary quests.',
    icon: '♅',
    rewardCoins: 300,
    condition: { type: 'legendary_quests_completed', count: 10 },
  },
];
