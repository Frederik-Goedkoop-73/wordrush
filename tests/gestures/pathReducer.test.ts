import { applyTile, applyTiles } from '../../src/gestures/pathReducer';

describe('applyTile (selection rules)', () => {
  it('starts a word on the first tile', () => {
    expect(applyTile([], 5, 4)).toEqual({ path: [5], change: 'start' });
  });
  it('ignores negative (no tile) hits', () => {
    const p = [5];
    expect(applyTile(p, -1, 4).path).toBe(p);
  });
  it('extends with adjacent tiles including diagonals', () => {
    expect(applyTile([5], 6, 4)).toEqual({ path: [5, 6], change: 'extend' });
    expect(applyTile([5], 10, 4)).toEqual({ path: [5, 10], change: 'extend' });
    expect(applyTile([5], 0, 4)).toEqual({ path: [5, 0], change: 'extend' });
  });
  it('rejects non-adjacent tiles without changing the path', () => {
    const p = [0];
    const u = applyTile(p, 2, 4);
    expect(u.change).toBe('none');
    expect(u.path).toBe(p);
  });
  it('prevents reusing a tile', () => {
    const p = [0, 1, 5, 4];
    expect(applyTile(p, 0, 4).change).toBe('none');
  });
  it('backtracks to the immediately preceding tile', () => {
    expect(applyTile([0, 1, 2], 1, 4)).toEqual({ path: [0, 1], change: 'backtrack' });
  });
  it('can backtrack repeatedly and then go a new way', () => {
    let u = applyTiles([0, 1, 2], [1, 0], 4);
    expect(u).toEqual({ path: [0], change: 'backtrack' });
    u = applyTile(u.path, 4, 4);
    expect(u.path).toEqual([0, 4]);
  });
  it('re-entering the last tile is a no-op', () => {
    expect(applyTile([0, 1], 1, 4).change).toBe('none');
  });
});
