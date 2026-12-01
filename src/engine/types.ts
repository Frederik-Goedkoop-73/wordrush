/** Shared engine types. Pure data, no React Native imports. */

export type GameMode = 'classic' | 'blitz' | 'zen';

/** Index of a tile on the board, row-major (0 = top-left). */
export type TileIndex = number;

/** Ordered list of tile indices forming a word. */
export type Path = readonly TileIndex[];

export interface Board {
  size: number;
  /** Upper-case face for each tile, row-major. A Q die face is stored as "QU". */
  tiles: readonly string[];
  /** Seed that reproduces this board with generateBoard(seed). */
  seed: string;
}

export interface BoardQuality {
  totalWords: number;
  commonWords: number;
  longCommonWords: number;
  longestWord: string;
  maxPossibleScore: number;
  passed: boolean;
}

/** word -> one path that spells it. */
export type Solution = ReadonlyMap<string, Path>;

export type RejectReason = 'too_short' | 'not_a_word' | 'invalid_path';

export interface FoundWord {
  word: string;
  path: Path;
  points: number;
  coins: number;
  multiplier: number;
  comboCount: number;
  /** Game-clock time (ms since round start) when accepted. */
  atMs: number;
}

export type SubmitEvent =
  | {
      type: 'accepted';
      word: string;
      path: Path;
      points: number;
      basePoints: number;
      coins: number;
      multiplier: number;
      comboCount: number;
      isLongWord: boolean;
      comboMilestone: boolean;
    }
  | { type: 'duplicate'; word: string; path: Path }
  | { type: 'rejected'; word: string; path: Path; reason: RejectReason; message: string }
  /** Taps, single tiles and submissions after the round ended give no feedback. */
  | { type: 'ignored'; word: string; path: Path };
