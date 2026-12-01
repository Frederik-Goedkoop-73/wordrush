/**
 * Board adjacency (8-neighbourhood). Functions marked 'worklet' are also
 * called from the gesture handler on the UI thread.
 */

export function rowOf(index: number, size: number): number {
  'worklet';
  return Math.floor(index / size);
}

export function colOf(index: number, size: number): number {
  'worklet';
  return index % size;
}

export function isInBounds(index: number, size: number): boolean {
  'worklet';
  return Number.isInteger(index) && index >= 0 && index < size * size;
}

/** True when two distinct tiles touch horizontally, vertically or diagonally. */
export function isAdjacent(a: number, b: number, size: number): boolean {
  'worklet';
  if (a === b || !isInBounds(a, size) || !isInBounds(b, size)) return false;
  const dr = Math.abs(Math.floor(a / size) - Math.floor(b / size));
  const dc = Math.abs((a % size) - (b % size));
  return dr <= 1 && dc <= 1;
}

const cache = new Map<number, readonly (readonly number[])[]>();

/** Precomputed neighbour lists, cached per board size. */
export function neighbourTable(size: number): readonly (readonly number[])[] {
  const hit = cache.get(size);
  if (hit) return hit;
  const table: number[][] = [];
  for (let i = 0; i < size * size; i++) {
    const list: number[] = [];
    for (let j = 0; j < size * size; j++) if (isAdjacent(i, j, size)) list.push(j);
    table.push(list);
  }
  cache.set(size, table);
  return table;
}
