import { cellAt, computeGeometry, tileAt, tileCenter } from '../../src/gestures/hitTesting';

// 400px board, no padding-ratio surprises: padding 14, gap 12% of tile.
const g = computeGeometry(400, 4, 0.035, 0.12, 0.42);
const pitch = g.tileSize + g.gap;

describe('geometry', () => {
  it('fits 4 tiles and 3 gaps inside the padding', () => {
    expect(g.padding * 2 + g.tileSize * 4 + g.gap * 3).toBeCloseTo(400);
  });
  it('places tile centres on a regular grid', () => {
    const c0 = tileCenter(0, g);
    const c5 = tileCenter(5, g);
    expect(c5.x - c0.x).toBeCloseTo(pitch);
    expect(c5.y - c0.y).toBeCloseTo(pitch);
  });
});

describe('hit testing', () => {
  it('hits the tile under its centre', () => {
    for (let i = 0; i < 16; i++) {
      const c = tileCenter(i, g);
      expect(tileAt(c.x, c.y, g)).toBe(i);
      expect(cellAt(c.x, c.y, g)).toBe(i);
    }
  });

  it('first-touch cell is generous: tile corners and gaps still count', () => {
    const c = tileCenter(5, g);
    const nearCorner = c.x + g.tileSize / 2 - 1;
    expect(cellAt(nearCorner, nearCorner, g)).toBe(5);
    expect(tileAt(nearCorner, nearCorner, g)).toBe(-1); // strict drag circle excludes the corner
  });

  it('selects nothing at the point where four tiles meet', () => {
    const a = tileCenter(0, g);
    const b = tileCenter(5, g);
    expect(tileAt((a.x + b.x) / 2, (a.y + b.y) / 2, g)).toBe(-1);
  });

  it('returns -1 outside the board', () => {
    expect(cellAt(-5, 10, g)).toBe(-1);
    expect(cellAt(10, 405, g)).toBe(-1);
    expect(tileAt(399, 399, g)).toBe(-1);
  });
});
