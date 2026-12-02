import type { GameMode } from '../engine/types';
import type { UpgradeKind } from './progression';
import type { QuestState } from './quests';

/** Bump when the saved shape changes and add a migration in migrationService. */
export const SCHEMA_VERSION = 3;

export interface Settings {
  haptics: boolean;
  sound: boolean;
  music: boolean;
  /** 0..1, multiplies the base music level. */
  musicVolume: number;
  /** 0..1, multiplies the base sound-effect level. */
  sfxVolume: number;
  /** 'system' follows the OS "Reduce Motion" setting. */
  reducedMotion: 'system' | 'on' | 'off';
}

export interface PlayerStats {
  totalWordsFound: number;
  totalGamesPlayed: number;
  totalPlayTimeMs: number;
  longestWord: string;
  bestCombo: number;
  bestScores: Record<GameMode, number>;
  gamesByMode: Record<GameMode, number>;
}

/** One avatar and one theme equipped at a time. */
export interface EquippedItems {
  avatar: string;
  theme: string;
}

export interface UnlockedAchievement {
  unlockedAt: string;
}

/** Purchased tier (0..10) per permanent upgrade. */
export type UpgradeTiers = Record<UpgradeKind, number>;

/**
 * Fractional reward remainders in hundredths (0..99). A 1.1x boost on 37
 * coins pays 40 and carries 0.70 to the next round, so nothing is lost or
 * rounded in the player's favour.
 */
export interface RewardCarry {
  xp: number;
  coins: number;
}

/** Human-readable record of what a schema migration changed. */
export interface MigrationNote {
  at: string;
  fromVersion: number;
  toVersion: number;
  notes: string[];
}

export interface PlayerProfile {
  /** Random local id; becomes the link key if accounts are added later. */
  id: string;
  createdAt: string;
  xp: number;
  coins: number;
  stats: PlayerStats;
  achievements: Record<string, UnlockedAchievement>;
  /** Owned cosmetic ids (avatars and themes). */
  unlockedItems: string[];
  equipped: EquippedItems;
  upgrades: UpgradeTiers;
  rewardCarry: RewardCarry;
  /** Recently applied round ids: guards against double rewards. */
  processedRounds: string[];
  /** Daily/weekly quests, quest statistics and the quest reward ledger (v3). */
  quests: QuestState;
  migrationLog: MigrationNote[];
}

export interface SaveData {
  schemaVersion: number;
  updatedAt: string;
  profile: PlayerProfile;
  settings: Settings;
}
