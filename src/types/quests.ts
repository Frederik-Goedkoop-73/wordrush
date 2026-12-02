/**
 * Quest types. Data lives in src/config/questConfig.ts, logic in src/quests.
 * Quests never touch the game engine: they read finished-round summaries
 * (QuestEvent) and write only `profile.quests`, XP and coins.
 */
import type { GameMode } from '../engine/types';

export type QuestPeriod = 'daily' | 'weekly';

/** Quest difficulty. Legendary exists only in the weekly set. */
export type QuestRarity = 'common' | 'hard' | 'legendary';

/** Rarities a regular slot can have (Legendary is never a regular slot). */
export type RegularQuestRarity = Exclude<QuestRarity, 'legendary'>;

/**
 * What a quest measures. "Cumulative" objectives add up across rounds;
 * "best" objectives (round_score, round_words, combo) are met by one round.
 * `mode` restricts the objective to one game mode; absent = any mode.
 */
export type QuestObjective =
  | { type: 'words_found'; mode?: GameMode }
  | { type: 'long_words'; minLength: number; mode?: GameMode }
  | { type: 'rounds_played'; mode?: GameMode }
  | { type: 'total_score'; mode?: GameMode }
  | { type: 'coins_earned'; mode?: GameMode }
  | { type: 'round_score'; mode?: GameMode }
  | { type: 'round_words'; mode?: GameMode }
  | { type: 'combo'; mode?: GameMode };

export type QuestObjectiveType = QuestObjective['type'];

/** Target pools: one value is picked per generated quest. */
export interface QuestTemplateTargets {
  daily?: Partial<Record<RegularQuestRarity, readonly number[]>>;
  weekly?: Partial<Record<QuestRarity, readonly number[]>>;
}

export interface QuestTemplate {
  /** Stable id, stored in saves. Never rename or reuse. */
  id: string;
  title: string;
  /** Objective text; `{n}` is replaced by the formatted target. */
  text: string;
  objective: QuestObjective;
  targets: QuestTemplateTargets;
  /** Relative pick weight (default 1). */
  weight?: number;
}

export interface QuestReward {
  xp: number;
  coins: number;
}

/** One assigned quest. Everything shown is snapshotted at generation. */
export interface QuestInstance {
  /** `${period}:${periodKey}:${slot}`. Unique forever: the reward-ledger key. */
  id: string;
  templateId: string;
  period: QuestPeriod;
  rarity: QuestRarity;
  /** 0..2 for regular quests, 'L' for the Legendary one. */
  slot: string;
  title: string;
  objectiveText: string;
  objective: QuestObjective;
  target: number;
  progress: number;
  rewardXp: number;
  rewardCoins: number;
  /** When the quest became active (for Legendary: the unlock moment). */
  assignedAt: string;
  completedAt: string | null;
  rewardedAt: string | null;
}

export interface QuestSet {
  /** Local date `YYYY-MM-DD` (daily) or the local date of the week's Monday (weekly). */
  periodKey: string;
  generatedAt: string;
  /** Exactly three regular quests: Common, Common, Hard. */
  quests: QuestInstance[];
}

export interface WeeklyQuestSet extends QuestSet {
  /** Revealed only after all three regular weekly quests are complete. */
  legendary: QuestInstance | null;
  /** Set once the reveal animation has been shown. */
  legendaryRevealedAt: string | null;
}

export interface QuestStats {
  /** All completed quests (daily + weekly + legendary). */
  completed: number;
  dailyCompleted: number;
  weeklyCompleted: number;
  legendaryCompleted: number;
  /** Quests that ended unfinished at a reset (informational, no penalty). */
  expired: number;
  xpEarned: number;
  coinsEarned: number;
}

/** Reward ledger entry. A quest id appears at most once. */
export interface QuestRewardRecord {
  questId: string;
  templateId: string;
  rarity: QuestRarity;
  xp: number;
  coins: number;
  at: string;
}

export interface QuestState {
  daily: QuestSet | null;
  weekly: WeeklyQuestSet | null;
  stats: QuestStats;
  /** Most recent rewards, newest last (bounded). */
  rewardHistory: QuestRewardRecord[];
  /** Recently tracked event ids: an event is never counted twice. */
  processedEvents: string[];
}

/** Gameplay facts quests can track. Only finished rounds today. */
export interface QuestRoundEvent {
  type: 'round_completed';
  /** Round session id (dedup key). */
  id: string;
  mode: GameMode;
  score: number;
  wordsFound: number;
  wordLengths: readonly number[];
  bestCombo: number;
  /** Base word coins from the round (before Coin Boost). */
  coins: number;
}

export type QuestEvent = QuestRoundEvent;
