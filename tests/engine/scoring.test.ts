import { baseScore, comboMultiplier, maxPossibleScore, scoreWord } from '../../src/engine/scoring';

describe('scoring table', () => {
  it.each([
    [3, 100, 1],
    [4, 200, 2],
    [5, 400, 3],
    [6, 700, 5],
    [7, 1100, 8],
    [8, 1600, 12],
    [9, 2200, 16],
    [12, 2200, 16],
  ])('length %i -> %i points, %i coins', (len, pts, coins) => {
    expect(baseScore(len)).toEqual({ points: pts, coins });
  });
  it('gives nothing below the minimum length', () => {
    expect(baseScore(2)).toEqual({ points: 0, coins: 0 });
  });
});

describe('combo multipliers', () => {
  it('follows 1.0, 1.1, 1.2, 1.3, 1.4 and caps at 1.4', () => {
    expect([1, 2, 3, 4, 5, 6, 20].map(comboMultiplier)).toEqual([1.0, 1.1, 1.2, 1.3, 1.4, 1.4, 1.4]);
  });
  it('multiplies points but not coins', () => {
    expect(scoreWord(4, 3)).toEqual({ basePoints: 200, points: 240, coins: 2, multiplier: 1.2 });
    expect(scoreWord(3, 2).points).toBe(110);
  });
  it('sums max possible score', () => {
    expect(maxPossibleScore(['cat', 'cats', 'beautiful'])).toBe(100 + 200 + 2200);
  });
});
