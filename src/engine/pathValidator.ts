import { isAdjacent, isInBounds } from './adjacency';
import type { Board, Path } from './types';

export type PathError = 'empty' | 'out_of_bounds' | 'not_adjacent' | 'repeated_tile';

export type PathCheck = { ok: true } | { ok: false; error: PathError; atStep: number };

/** Structural check of a path: in bounds, each step adjacent, no tile reused. */
export function validatePath(path: Path, size: number): PathCheck {
  if (path.length === 0) return { ok: false, error: 'empty', atStep: 0 };
  const seen = new Set<number>();
  for (let i = 0; i < path.length; i++) {
    const tile = path[i] as number;
    if (!isInBounds(tile, size)) return { ok: false, error: 'out_of_bounds', atStep: i };
    if (seen.has(tile)) return { ok: false, error: 'repeated_tile', atStep: i };
    if (i > 0 && !isAdjacent(path[i - 1] as number, tile, size)) {
      return { ok: false, error: 'not_adjacent', atStep: i };
    }
    seen.add(tile);
  }
  return { ok: true };
}

/** Lower-case word spelled by a path ("QU" tiles contribute "qu"). */
export function pathToWord(board: Board, path: Path): string {
  let word = '';
  for (const index of path) word += (board.tiles[index] ?? '').toLowerCase();
  return word;
}
