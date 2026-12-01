/**
 * Pure geometry for mapping a finger position to a tile. All functions are
 * worklets so the gesture handler can call them on the UI thread.
 *
 * Hitbox model:
 *  - First touch: the whole cell (tile + half the gap around it) counts, so a
 *    slightly off-centre first touch still starts a word.
 *  - While dragging: only a circle of radius `hitRadiusRatio * pitch` around
 *    each tile centre counts. Moving diagonally passes through the corner
 *    where four tiles meet; that corner is ~0.71 pitch from every centre, so
 *    with a ratio below ~0.5 it selects nothing and the diagonal stays clean.
 */

export interface BoardGeometry {
  /** Board size in tiles per side. */
  size: number;
  /** Padding between the board edge and the first tile, px. */
  padding: number;
  /** Tile side length, px. */
  tileSize: number;
  /** Gap between tiles, px. */
  gap: number;
  /** Drag hit-circle radius as a fraction of the pitch (tileSize + gap). */
  hitRadiusRatio: number;
}

export function pitchOf(g: BoardGeometry): number {
  'worklet';
  return g.tileSize + g.gap;
}

export function tileCenter(index: number, g: BoardGeometry): { x: number; y: number } {
  'worklet';
  const p = g.tileSize + g.gap;
  const col = index % g.size;
  const row = Math.floor(index / g.size);
  return { x: g.padding + col * p + g.tileSize / 2, y: g.padding + row * p + g.tileSize / 2 };
}

/** Cell under the point (generous; used for the first touch). -1 if outside the grid. */
export function cellAt(x: number, y: number, g: BoardGeometry): number {
  'worklet';
  const p = g.tileSize + g.gap;
  const lx = x - g.padding + g.gap / 2;
  const ly = y - g.padding + g.gap / 2;
  if (lx < 0 || ly < 0) return -1;
  const col = Math.floor(lx / p);
  const row = Math.floor(ly / p);
  if (col >= g.size || row >= g.size) return -1;
  return row * g.size + col;
}

/** Tile whose hit circle contains the point (strict; used while dragging). -1 if none. */
export function tileAt(x: number, y: number, g: BoardGeometry): number {
  'worklet';
  const cell = cellAt(x, y, g);
  if (cell === -1) return -1;
  const p = g.tileSize + g.gap;
  const col = cell % g.size;
  const row = Math.floor(cell / g.size);
  const cx = g.padding + col * p + g.tileSize / 2;
  const cy = g.padding + row * p + g.tileSize / 2;
  const dx = x - cx;
  const dy = y - cy;
  const r = g.hitRadiusRatio * p;
  return dx * dx + dy * dy <= r * r ? cell : -1;
}

/**
 * Compute geometry for a square board of `boardSide` px.
 * Ratios come from src/config/gameConfig.ts (BOARD_LAYOUT).
 */
export function computeGeometry(
  boardSide: number,
  size: number,
  paddingRatio: number,
  gapRatio: number,
  hitRadiusRatio: number,
): BoardGeometry {
  'worklet';
  const padding = boardSide * paddingRatio;
  const inner = boardSide - padding * 2;
  // inner = size * tile + (size - 1) * gap, with gap = tile * gapRatio
  const tileSize = inner / (size + (size - 1) * gapRatio);
  return { size, padding, tileSize, gap: tileSize * gapRatio, hitRadiusRatio };
}
