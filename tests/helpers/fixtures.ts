import { parseBoard } from '../../src/engine/boardGenerator';
import { Dictionary } from '../../src/dictionary/dictionaryService';

/** Small hand-written dictionary so engine tests are fast and explicit. */
export const smallDictionary = new Dictionary(
  [
    'cat',
    'cats',
    'act',
    'acts',
    'scat',
    'dog',
    'dogs',
    'god',
    'gods',
    'quit',
    'quits',
    'quiet',
    'suit',
    'tea',
    'eat',
    'eats',
    'seat',
    'east',
    'star',
    'rats',
    'arts',
    'tar',
    'tars',
  ],
  ['taco', 'tacos'],
);

/**
 * C A T S
 * D O G E
 * Q I T A
 * H E R B
 */
export const boardA = parseBoard('CATS/DOGE/QITA/HERB');

export const idx = (row: number, col: number): number => row * 4 + col;
