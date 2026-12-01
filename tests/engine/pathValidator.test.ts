import { pathToWord, validatePath } from '../../src/engine/pathValidator';
import { boardA, idx } from '../helpers/fixtures';

describe('validatePath', () => {
  it('accepts a connected path', () => {
    expect(validatePath([idx(0, 0), idx(0, 1), idx(0, 2)], 4)).toEqual({ ok: true });
  });
  it('rejects a jump between non-adjacent tiles', () => {
    expect(validatePath([idx(0, 0), idx(0, 2)], 4)).toEqual({ ok: false, error: 'not_adjacent', atStep: 1 });
  });
  it('rejects reusing a tile', () => {
    expect(validatePath([0, 1, 0], 4)).toEqual({ ok: false, error: 'repeated_tile', atStep: 2 });
  });
  it('rejects empty and out-of-bounds paths', () => {
    expect(validatePath([], 4).ok).toBe(false);
    expect(validatePath([15, 16], 4)).toEqual({ ok: false, error: 'out_of_bounds', atStep: 1 });
  });
});

describe('pathToWord', () => {
  it('spells lower-case words and expands Qu tiles', () => {
    expect(pathToWord(boardA, [idx(0, 0), idx(0, 1), idx(0, 2)])).toBe('cat');
    // Q(2,0) I(2,1) T(2,2) -> "quit"
    expect(pathToWord(boardA, [idx(2, 0), idx(2, 1), idx(2, 2)])).toBe('quit');
  });
});
