import { computeGeometry, tileCenter } from '../../src/gestures/hitTesting';
import { interpolatePoints, tilesAlongSegment } from '../../src/gestures/pathInterpolation';
import { applyTiles } from '../../src/gestures/pathReducer';

const g = computeGeometry(400, 4, 0.035, 0.12, 0.42);
const STEP = 0.2;

describe('interpolatePoints', () => {
  it('ends exactly at the target and excludes the start', () => {
    const pts = interpolatePoints(0, 0, 100, 0, 10);
    expect(pts).toHaveLength(10);
    expect(pts[0]).toEqual({ x: 10, y: 0 });
    expect(pts[pts.length - 1]).toEqual({ x: 100, y: 0 });
  });
  it('always yields at least one point', () => {
    expect(interpolatePoints(5, 5, 5, 5, 10)).toEqual([{ x: 5, y: 5 }]);
  });
});

describe('rapid swipe interpolation', () => {
  it('catches every tile when one touch event jumps across the whole row', () => {
    const a = tileCenter(0, g);
    const d = tileCenter(3, g);
    // A single event from tile 0 to tile 3 (a very fast swipe)
    expect(tilesAlongSegment(a.x, a.y, d.x, d.y, g, STEP)).toEqual([0, 1, 2, 3]);
    const u = applyTiles([0], tilesAlongSegment(a.x, a.y, d.x, d.y, g, STEP), 4);
    expect(u.path).toEqual([0, 1, 2, 3]);
  });

  it('follows a fast diagonal without picking up side tiles', () => {
    const a = tileCenter(0, g);
    const b = tileCenter(15, g);
    expect(tilesAlongSegment(a.x, a.y, b.x, b.y, g, STEP)).toEqual([0, 5, 10, 15]);
  });

  it('supports an immediate backtrack inside one event', () => {
    const c1 = tileCenter(1, g);
    const c0 = tileCenter(0, g);
    const tiles = tilesAlongSegment(c1.x, c1.y, c0.x, c0.y, g, STEP);
    expect(applyTiles([0, 1], tiles, 4).path).toEqual([0]);
  });

  it('a skipped-over gap between non-adjacent tiles does not create a jump', () => {
    // From tile 0 straight to tile 8 (two rows down): passes 4 then 8 -> legal chain.
    const a = tileCenter(0, g);
    const b = tileCenter(8, g);
    expect(applyTiles([0], tilesAlongSegment(a.x, a.y, b.x, b.y, g, STEP), 4).path).toEqual([0, 4, 8]);
  });

  it('a knight-move swipe never creates a non-adjacent link', () => {
    // 0 -> 9 passes between tiles 4 and 5 (outside both hit circles) and lands
    // on 9, which is not adjacent to 0: the selection must stay valid.
    const a = tileCenter(0, g);
    const b = tileCenter(9, g);
    const path = applyTiles([0], tilesAlongSegment(a.x, a.y, b.x, b.y, g, STEP), 4).path;
    for (let i = 1; i < path.length; i++) {
      const p = path[i - 1] as number;
      const q = path[i] as number;
      expect(Math.abs(Math.floor(p / 4) - Math.floor(q / 4))).toBeLessThanOrEqual(1);
      expect(Math.abs((p % 4) - (q % 4))).toBeLessThanOrEqual(1);
    }
    expect(path).toEqual([0]);
  });
});
