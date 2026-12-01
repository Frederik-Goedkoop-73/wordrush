/**
 * Fast swipes can move the finger more than a whole tile between two touch
 * events (a 60 Hz digitizer at ~1.5 m/s moves ~25 px per frame). To avoid
 * skipping tiles we sample the straight segment between the previous and the
 * current point every `stepRatio * pitch` px and hit-test each sample.
 */
import { tileAt, type BoardGeometry } from './hitTesting';

/** Points on the segment (excluding the start, including the end). */
export function interpolatePoints(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  step: number,
): { x: number; y: number }[] {
  'worklet';
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const n = Math.max(1, Math.ceil(dist / Math.max(step, 0.5)));
  const out: { x: number; y: number }[] = [];
  for (let i = 1; i <= n; i++) out.push({ x: x0 + (dx * i) / n, y: y0 + (dy * i) / n });
  return out;
}

/** Ordered list of distinct tiles crossed by the segment (consecutive duplicates removed). */
export function tilesAlongSegment(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  g: BoardGeometry,
  stepRatio: number,
): number[] {
  'worklet';
  const step = (g.tileSize + g.gap) * stepRatio;
  const pts = interpolatePoints(x0, y0, x1, y1, step);
  const tiles: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i] as { x: number; y: number };
    const t = tileAt(p.x, p.y, g);
    if (t !== -1 && tiles[tiles.length - 1] !== t) tiles.push(t);
  }
  return tiles;
}
