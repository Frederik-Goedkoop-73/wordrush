/**
 * Turns a selected path into a verdict. Pure: no side effects, no clocks.
 */
import { MIN_WORD_LENGTH } from '../config/gameConfig';
import type { DictionaryLookup } from '../dictionary/dictionaryService';
import { pathToWord, validatePath } from './pathValidator';
import type { Board, Path, RejectReason } from './types';

export type WordVerdict =
  | { status: 'valid'; word: string }
  | { status: 'duplicate'; word: string }
  | { status: 'rejected'; word: string; reason: RejectReason; message: string }
  | { status: 'ignored'; word: string };

export const REJECTION_MESSAGES: Record<RejectReason, string> = {
  too_short: 'Too short',
  not_a_word: 'Not in word list',
  invalid_path: 'Tiles must connect',
};

export function checkWord(
  board: Board,
  path: Path,
  alreadyFound: ReadonlySet<string>,
  dictionary: DictionaryLookup,
  minLength = MIN_WORD_LENGTH,
): WordVerdict {
  const word = path.length > 0 ? pathToWord(board, path) : '';
  // A tap or a single tile is not an attempt: stay silent.
  if (path.length < 2) return { status: 'ignored', word };
  if (!validatePath(path, board.size).ok) {
    return { status: 'rejected', word, reason: 'invalid_path', message: REJECTION_MESSAGES.invalid_path };
  }
  if (word.length < minLength) {
    return { status: 'rejected', word, reason: 'too_short', message: REJECTION_MESSAGES.too_short };
  }
  if (alreadyFound.has(word)) return { status: 'duplicate', word };
  if (!dictionary.has(word)) {
    return { status: 'rejected', word, reason: 'not_a_word', message: REJECTION_MESSAGES.not_a_word };
  }
  return { status: 'valid', word };
}
