/**
 * Selection rules applied every time the finger enters a tile. Worklet-safe
 * and allocation-light: returns the SAME array when nothing changes so the
 * caller can skip work with a reference check.
 *
 *   - empty path: the tile starts the word
 *   - tile == second-to-last: backtrack (drop the last tile)
 *   - tile == last: no-op
 *   - tile already used: ignored (no repeats)
 *   - tile not adjacent to last: ignored (prevents accidental jumps)
 *   - otherwise: appended
 */
import { isAdjacent } from '../engine/adjacency';

export type PathChange = 'none' | 'start' | 'extend' | 'backtrack';

export interface PathUpdate {
  path: number[];
  change: PathChange;
}

export function applyTile(path: number[], tile: number, size: number): PathUpdate {
  'worklet';
  const n = path.length;
  if (tile < 0) return { path, change: 'none' };
  if (n === 0) return { path: [tile], change: 'start' };
  const last = path[n - 1] as number;
  if (tile === last) return { path, change: 'none' };
  if (n >= 2 && tile === path[n - 2]) return { path: path.slice(0, n - 1), change: 'backtrack' };
  for (let i = 0; i < n; i++) if (path[i] === tile) return { path, change: 'none' };
  if (!isAdjacent(last, tile, size)) return { path, change: 'none' };
  const next = path.slice();
  next.push(tile);
  return { path: next, change: 'extend' };
}

/** Apply a sequence of tiles; reports the last non-trivial change. */
export function applyTiles(path: number[], tiles: number[], size: number): PathUpdate {
  'worklet';
  let current = path;
  let change: PathChange = 'none';
  for (let i = 0; i < tiles.length; i++) {
    const u = applyTile(current, tiles[i] as number, size);
    if (u.change !== 'none') {
      current = u.path;
      change = u.change;
    }
  }
  return { path: current, change };
}
