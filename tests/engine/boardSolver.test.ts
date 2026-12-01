import { solveBoard, sortWordsForDisplay } from '../../src/engine/boardSolver';
import { validatePath, pathToWord } from '../../src/engine/pathValidator';
import { boardA, smallDictionary } from '../helpers/fixtures';

describe('solveBoard', () => {
  const solution = solveBoard(boardA, smallDictionary.trie);

  it('finds words along rows, columns and diagonals', () => {
    // CAT (row), ACT? C-A-T only; DOG (row 1), GOD (reverse), TEA? T(0,2)-E(1,3)-A(2,3) diagonal
    expect(solution.has('cat')).toBe(true);
    expect(solution.has('cats')).toBe(true);
    expect(solution.has('dog')).toBe(true);
    expect(solution.has('god')).toBe(true);
    expect(solution.has('tea')).toBe(true);
  });

  it('handles the Qu tile', () => {
    expect(solution.has('quit')).toBe(true);
  });

  it('returns only valid paths that spell their word', () => {
    for (const [word, path] of solution) {
      expect(validatePath(path, 4).ok).toBe(true);
      expect(pathToWord(boardA, path)).toBe(word);
      expect(smallDictionary.has(word)).toBe(true);
    }
  });

  it('never reuses tiles (no "scats" style double use)', () => {
    for (const path of solution.values()) expect(new Set(path).size).toBe(path.length);
  });

  it('sorts longest first then alphabetically', () => {
    expect(sortWordsForDisplay(['cat', 'quiet', 'dogs', 'act'])).toEqual(['quiet', 'dogs', 'act', 'cat']);
  });
});
