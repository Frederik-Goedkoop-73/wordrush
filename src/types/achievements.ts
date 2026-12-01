import type { GameMode } from '../engine/types';

export type AchievementCondition =
  | { type: 'lifetime_words'; count: number }
  | { type: 'word_length'; length: number }
  | { type: 'words_within_window'; count: number; windowMs: number }
  | { type: 'words_in_opening'; count: number; windowMs: number }
  | { type: 'combo'; count: number }
  | { type: 'score_in_mode'; mode: GameMode; score: number }
  | { type: 'games_played'; count: number }
  | { type: 'items_unlocked'; count: number }
  | { type: 'personal_best' };

export interface AchievementDefinition {
  /** Stable id, never renamed once shipped. */
  id: string;
  title: string;
  description: string;
  /** Glyph shown in the badge (placeholder art, replaceable). */
  icon: string;
  rewardCoins: number;
  condition: AchievementCondition;
}

export interface AchievementProgress {
  current: number;
  target: number;
}
