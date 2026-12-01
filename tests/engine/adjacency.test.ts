import { isAdjacent, neighbourTable } from '../../src/engine/adjacency';
import { idx } from '../helpers/fixtures';

describe('adjacency', () => {
  it('accepts horizontal, vertical and diagonal neighbours', () => {
    expect(isAdjacent(idx(1, 1), idx(1, 2), 4)).toBe(true); // horizontal
    expect(isAdjacent(idx(1, 1), idx(2, 1), 4)).toBe(true); // vertical
    expect(isAdjacent(idx(1, 1), idx(2, 2), 4)).toBe(true); // diagonal down-right
    expect(isAdjacent(idx(1, 1), idx(0, 0), 4)).toBe(true); // diagonal up-left
    expect(isAdjacent(idx(1, 2), idx(2, 1), 4)).toBe(true); // anti-diagonal
  });

  it('rejects non-adjacent, identical and out-of-bounds tiles', () => {
    expect(isAdjacent(idx(0, 0), idx(0, 2), 4)).toBe(false);
    expect(isAdjacent(idx(0, 0), idx(2, 0), 4)).toBe(false);
    expect(isAdjacent(idx(0, 0), idx(2, 2), 4)).toBe(false);
    expect(isAdjacent(5, 5, 4)).toBe(false);
    expect(isAdjacent(15, 16, 4)).toBe(false);
    expect(isAdjacent(-1, 0, 4)).toBe(false);
  });

  it('does not wrap around row edges', () => {
    expect(isAdjacent(idx(0, 3), idx(1, 0), 4)).toBe(false);
    expect(isAdjacent(idx(1, 3), idx(1, 0), 4)).toBe(false);
  });

  it('has 3, 5 and 8 neighbours for corner, edge and centre tiles', () => {
    const t = neighbourTable(4);
    expect(t[0]).toHaveLength(3);
    expect(t[1]).toHaveLength(5);
    expect(t[5]).toHaveLength(8);
  });
});
