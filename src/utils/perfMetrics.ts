/** Lightweight timing records surfaced in the debug screen's performance panel. */
export interface BootMetrics {
  loadSaveMs: number;
  dictionaryMs: number;
  firstBoardMs: number;
}

export const perfMetrics: { boot: BootMetrics | null } = { boot: null };
