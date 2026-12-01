/**
 * Seeded board generation with a quality gate.
 *
 * generateBoard(seed) is fully deterministic: the same seed and dictionary
 * always yield the same board, so any reported board can be reproduced in
 * the debug screen. Each attempt rolls the dice from the same RNG stream;
 * the first board that passes BOARD_QUALITY wins, otherwise the best one seen.
 */
import { BOARD_QUALITY, BOARD_SIZE, DICE, type BoardQualityConfig } from '../config/gameConfig';
import { LONG_WORD_LENGTH } from '../config/scoringConfig';
import type { DictionaryLookup } from '../dictionary/dictionaryService';
import { solveBoard } from './boardSolver';
import { maxPossibleScore } from './scoring';
import { createRng, type Rng } from './seededRandom';
import type { Board, BoardQuality, Path } from './types';

export interface GeneratedBoard {
  board: Board;
  solution: Map<string, Path>;
  quality: BoardQuality;
  attempts: number;
  elapsedMs: number;
}

type QualityConfig = Readonly<BoardQualityConfig>;

export function rollBoard(rng: Rng, seed: string, dice: readonly (readonly string[])[] = DICE): Board {
  const order = rng.shuffle(dice);
  const tiles = order.map((die) => die[rng.int(die.length)] as string);
  return { size: BOARD_SIZE, tiles, seed };
}

export function rateBoard(
  solution: ReadonlyMap<string, Path>,
  dictionary: DictionaryLookup,
  config: QualityConfig = BOARD_QUALITY,
): BoardQuality {
  let commonWords = 0;
  let longCommonWords = 0;
  let longestWord = '';
  for (const word of solution.keys()) {
    if (word.length > longestWord.length || (word.length === longestWord.length && word < longestWord)) {
      longestWord = word;
    }
    if (dictionary.tierOf(word) === 'common') {
      commonWords++;
      if (word.length >= 5) longCommonWords++;
    }
  }
  const passed =
    commonWords >= config.minCommonWords &&
    commonWords <= config.maxCommonWords &&
    longCommonWords >= config.minLongCommonWords;
  return {
    totalWords: solution.size,
    commonWords,
    longCommonWords,
    longestWord,
    maxPossibleScore: maxPossibleScore(solution.keys()),
    passed,
  };
}

/** Score used to pick the best fallback board when none pass the gate. */
function desirability(q: BoardQuality): number {
  return q.commonWords + q.longCommonWords * 3;
}

export function generateBoard(
  seed: string,
  dictionary: DictionaryLookup,
  config: QualityConfig = BOARD_QUALITY,
  now: () => number = defaultNow,
): GeneratedBoard {
  const started = now();
  const rng = createRng(seed);
  const trie = dictionary.trie;
  let best: Omit<GeneratedBoard, 'attempts' | 'elapsedMs'> | null = null;
  let attempts = 0;
  for (let i = 0; i < config.maxAttempts; i++) {
    attempts++;
    const board = rollBoard(rng, seed);
    const solution = solveBoard(board, trie);
    const quality = rateBoard(solution, dictionary, config);
    if (quality.passed) {
      best = { board, solution, quality };
      break;
    }
    if (!best || desirability(quality) > desirability(best.quality)) best = { board, solution, quality };
  }
  // maxAttempts >= 1 so best is always set.
  const chosen = best as Omit<GeneratedBoard, 'attempts' | 'elapsedMs'>;
  return { ...chosen, attempts, elapsedMs: now() - started };
}

/**
 * Build a board from a readable layout such as "CATS/DOGE/QUIT/HERB" or
 * "C A T S D O G E ...". "Q" is always stored as "QU". Used by tests and
 * the debug screen's predefined boards.
 */
export function parseBoard(layout: string, seed = `fixed:${layout}`): Board {
  const tiles: string[] = [];
  const cleaned = layout.toUpperCase().replace(/[^A-Z]/g, '');
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i] as string;
    if (ch === 'Q') {
      tiles.push('QU');
      if (cleaned[i + 1] === 'U') i++;
    } else {
      tiles.push(ch);
    }
  }
  if (tiles.length !== BOARD_SIZE * BOARD_SIZE) {
    throw new Error(`parseBoard: expected ${BOARD_SIZE * BOARD_SIZE} tiles, got ${tiles.length}`);
  }
  return { size: BOARD_SIZE, tiles, seed };
}

export function isLongWord(word: string): boolean {
  return word.length >= LONG_WORD_LENGTH;
}

function defaultNow(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}
