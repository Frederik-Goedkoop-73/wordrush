/**
 * Quest rarity colours. Common and Legendary reuse the cosmetic rarity
 * colours exactly (Common grey and Legendary gold); Hard is a distinct red.
 */
import type { QuestRarity } from '../types/quests';
import { RARITY_COLOR } from './rarity';

export const QUEST_RARITY_COLOR: Record<QuestRarity, string> = {
  common: RARITY_COLOR.common,
  hard: '#FF5A5F',
  legendary: RARITY_COLOR.legendary,
};

export const QUEST_RARITY_LABEL: Record<QuestRarity, string> = {
  common: 'Common',
  hard: 'Hard',
  legendary: 'Legendary',
};
