import { MAX_LEVEL, XP_CURVE, XP_PER_WORD, XP_ROUND_COMPLETE } from '../config/progressionConfig';

export function xpForWord(length: number): number {
  return XP_PER_WORD.base + XP_PER_WORD.perExtraLetter * Math.max(0, length - 3);
}

/** Base (un-boosted) XP for a round. */
export function xpForRound(wordLengths: readonly number[]): number {
  return XP_ROUND_COMPLETE + wordLengths.reduce((sum, len) => sum + xpForWord(len), 0);
}

/** XP needed to advance from `level` to `level + 1` (hybrid curve, see progressionConfig). */
export function xpToNextLevel(level: number, curve = XP_CURVE): number {
  if (level <= curve.flatUntilLevel) return curve.flatXp;
  const d = level - curve.flatUntilLevel;
  return curve.base + curve.quadratic * d * d;
}

/** Cumulative XP to reach each level; index = level (index 0 unused). */
const CUMULATIVE: number[] = (() => {
  const t = [0, 0];
  for (let l = 2; l <= MAX_LEVEL; l++) t[l] = (t[l - 1] as number) + xpToNextLevel(l - 1);
  return t;
})();

/** Total XP required to *reach* `level` (level 1 = 0). */
export function totalXpForLevel(level: number): number {
  const l = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  return CUMULATIVE[l] as number;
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
  // Binary search over the cumulative table.
  let lo = 1;
  let hi = MAX_LEVEL;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (xp >= (CUMULATIVE[mid] as number)) lo = mid;
    else hi = mid - 1;
  }
  const level = lo;
  if (level >= MAX_LEVEL) return { level: MAX_LEVEL, xpIntoLevel: 0, xpForNext: 0, progress: 1 };
  const into = xp - totalXpForLevel(level);
  const need = xpToNextLevel(level);
  return { level, xpIntoLevel: into, xpForNext: need, progress: into / need };
}

export function levelForXp(totalXp: number): number {
  return levelInfo(totalXp).level;
}
