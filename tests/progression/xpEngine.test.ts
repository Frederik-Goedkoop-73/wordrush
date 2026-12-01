import { MAX_LEVEL } from '../../src/config/progressionConfig';
import {
  levelForXp,
  levelInfo,
  totalXpForLevel,
  xpForRound,
  xpForWord,
  xpToNextLevel,
} from '../../src/progression/xpEngine';

describe('xp engine', () => {
  it('awards more XP for longer words', () => {
    expect(xpForWord(3)).toBe(10);
    expect(xpForWord(4)).toBe(15);
    expect(xpForWord(9)).toBe(40);
  });

  it('adds a completion bonus per round', () => {
    expect(xpForRound([])).toBe(25);
    expect(xpForRound([3, 4])).toBe(25 + 10 + 15);
  });

  it('requires a flat 200 XP per level for levels 1 to 5', () => {
    for (let l = 1; l <= 5; l++) expect(xpToNextLevel(l)).toBe(200);
  });

  it('uses 200 + 8 x (level - 5)^2 from level 6', () => {
    expect(xpToNextLevel(6)).toBe(208);
    expect(xpToNextLevel(10)).toBe(400);
    expect(xpToNextLevel(20)).toBe(200 + 8 * 225);
    expect(xpToNextLevel(49)).toBe(200 + 8 * 44 * 44);
  });

  it('accumulates totals consistently with the per-level requirement', () => {
    expect(totalXpForLevel(1)).toBe(0);
    expect(totalXpForLevel(2)).toBe(200);
    expect(totalXpForLevel(6)).toBe(1000);
    expect(totalXpForLevel(10)).toBe(2040);
    expect(totalXpForLevel(50)).toBe(244_760);
    for (let l = 1; l < MAX_LEVEL; l++) expect(totalXpForLevel(l + 1) - totalXpForLevel(l)).toBe(xpToNextLevel(l));
  });

  it('computes level and progress at boundaries', () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(199)).toBe(1);
    expect(levelForXp(200)).toBe(2);
    expect(levelForXp(999)).toBe(5);
    expect(levelForXp(1000)).toBe(6);
    expect(levelForXp(2039)).toBe(9);
    expect(levelForXp(2040)).toBe(10);
    const info = levelInfo(1100);
    expect(info).toMatchObject({ level: 6, xpIntoLevel: 100, xpForNext: 208 });
    expect(info.progress).toBeCloseTo(100 / 208);
  });

  it('treats negative or fractional XP safely', () => {
    expect(levelForXp(-50)).toBe(1);
    expect(levelInfo(200.9)).toMatchObject({ level: 2, xpIntoLevel: 0 });
  });

  it('caps at max level', () => {
    expect(levelInfo(1e12)).toMatchObject({ level: MAX_LEVEL, progress: 1, xpForNext: 0 });
    expect(levelForXp(totalXpForLevel(MAX_LEVEL))).toBe(MAX_LEVEL);
    expect(levelForXp(totalXpForLevel(MAX_LEVEL) - 1)).toBe(MAX_LEVEL - 1);
  });
});
