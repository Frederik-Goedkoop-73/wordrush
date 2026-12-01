import type { GameMode } from '../engine/types';

/** Bump when the saved shape changes and add a migration in migrationService. */
export const SCHEMA_VERSION = 1;

export interface Settings {
  haptics: boolean;
  sound: boolean;
  music: boolean;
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

export interface EquippedItems {
  avatar: string;
  character: string;
  theme: string;
  tile: string;
  trail: string;
  celebration: string;
}

export interface UnlockedAchievement {
  unlockedAt: string;
}

export interface PlayerProfile {
  /** Random local id; becomes the link key if accounts are added later. */
  id: string;
  createdAt: string;
  xp: number;
  coins: number;
  stats: PlayerStats;
  achievements: Record<string, UnlockedAchievement>;
  unlockedItems: string[];
  equipped: EquippedItems;
  /** Recently applied round ids: guards against double rewards. */
  processedRounds: string[];
}

export interface SaveData {
  schemaVersion: number;
  updatedAt: string;
  profile: PlayerProfile;
  settings: Settings;
}
