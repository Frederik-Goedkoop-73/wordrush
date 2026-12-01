/** Small runtime guards shared by persistence and debug tools. */
export const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export function isValidSeed(seed: string): boolean {
  return /^[A-Za-z0-9:_-]{1,40}$/.test(seed.trim());
}

/** "CATSDOGE..." or "CATS/DOGE/..." with 16 tiles (Q may be written Q or QU). */
export function isValidBoardLayout(layout: string): boolean {
  const cleaned = layout
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .replace(/QU/g, 'Q');
  return cleaned.length === 16;
}
