/**
 * Achievement definitions (data only). The evaluation logic lives in
 * src/progression/achievementEngine.ts. IDs are stable and saved in player
 * data: never rename or reuse an id; to retire one, keep the definition.
 */
import type { AchievementDefinition } from '../types/achievements';

export const ACHIEVEMENTS: readonly AchievementDefinition[] = [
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
    id: 'ach.long_shot',
    title: 'Long Shot',
    description: 'Discover a seven-letter word.',
    icon: '➶',
    rewardCoins: 40,
    condition: { type: 'word_length', length: 7 },
  },
  {
    id: 'ach.word_giant',
    title: 'Word Giant',
    description: 'Discover a nine-letter word.',
    icon: '▲',
    rewardCoins: 120,
    condition: { type: 'word_length', length: 9 },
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
    id: 'ach.combo_king',
    title: 'Combo King',
    description: 'Achieve a five-word combo.',
    icon: '✷',
    rewardCoins: 50,
    condition: { type: 'combo', count: 5 },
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
    id: 'ach.marathon',
    title: 'Marathon',
    description: 'Complete 50 games.',
    icon: '∞',
    rewardCoins: 100,
    condition: { type: 'games_played', count: 50 },
  },
  {
    id: 'ach.collector',
    title: 'Collector',
    description: 'Unlock five shop items.',
    icon: '❖',
    rewardCoins: 50,
    condition: { type: 'items_unlocked', count: 5 },
  },
  {
    id: 'ach.perfect_start',
    title: 'Perfect Start',
    description: 'Discover three words within the first ten seconds.',
    icon: '➤',
    rewardCoins: 30,
    condition: { type: 'words_in_opening', count: 3, windowMs: 10_000 },
  },
  {
    id: 'ach.personal_best',
    title: 'Personal Best',
    description: 'Beat a previous personal record.',
    icon: '★',
    rewardCoins: 25,
    condition: { type: 'personal_best' },
  },
];
