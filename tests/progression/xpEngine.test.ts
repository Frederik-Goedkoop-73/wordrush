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
  it('follows the configured curve', () => {
    expect(xpToNextLevel(1)).toBe(200);
    expect(xpToNextLevel(2)).toBe(275);
    expect(totalXpForLevel(1)).toBe(0);
    expect(totalXpForLevel(2)).toBe(200);
    expect(totalXpForLevel(3)).toBe(475);
  });
  it('computes level and progress', () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(199)).toBe(1);
    expect(levelForXp(200)).toBe(2);
    expect(levelForXp(475)).toBe(3);
    const info = levelInfo(300);
    expect(info).toMatchObject({ level: 2, xpIntoLevel: 100, xpForNext: 275 });
    expect(info.progress).toBeCloseTo(100 / 275);
  });
  it('caps at max level', () => {
    expect(levelInfo(10_000_000)).toMatchObject({ level: 99, progress: 1 });
  });
});
