import { LEVEL_BASE_XP, LEVEL_STEP_XP, MAX_LEVEL, XP_PER_WORD, XP_ROUND_COMPLETE } from '../config/progressionConfig';

export function xpForWord(length: number): number {
  return XP_PER_WORD.base + XP_PER_WORD.perExtraLetter * Math.max(0, length - 3);
}

export function xpForRound(wordLengths: readonly number[]): number {
  return XP_ROUND_COMPLETE + wordLengths.reduce((sum, len) => sum + xpForWord(len), 0);
}

/** XP needed to advance from `level` to `level + 1`. */
export function xpToNextLevel(level: number): number {
  return LEVEL_BASE_XP + LEVEL_STEP_XP * (level - 1);
}

/** Total XP required to *reach* `level` (level 1 = 0). */
export function totalXpForLevel(level: number): number {
  const n = level - 1;
  return n * LEVEL_BASE_XP + (LEVEL_STEP_XP * n * (n - 1)) / 2;
}

export interface LevelInfo {
  level: number;
  xpIntoLevel: number;
  xpForNext: number;
  /** 0..1 progress towards the next level (1 at max level). */
  progress: number;
}

export function levelInfo(totalXp: number): LevelInfo {
  const xp = Math.max(0, Math.floor(totalXp));
  let level = 1;
  while (level < MAX_LEVEL && xp >= totalXpForLevel(level + 1)) level++;
  if (level >= MAX_LEVEL) return { level: MAX_LEVEL, xpIntoLevel: 0, xpForNext: 0, progress: 1 };
  const into = xp - totalXpForLevel(level);
  const need = xpToNextLevel(level);
  return { level, xpIntoLevel: into, xpForNext: need, progress: into / need };
}

export function levelForXp(totalXp: number): number {
  return levelInfo(totalXp).level;
}
