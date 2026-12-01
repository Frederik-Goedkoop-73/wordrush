/**
 * Finds every dictionary word on a board with depth-first search over the
 * dictionary trie. Branches die as soon as the current letters stop being a
 * prefix of any word, so a full 4x4 solve visits only a few thousand nodes.
 */
import type { Trie } from '../dictionary/trie';
import { MIN_WORD_LENGTH } from '../config/gameConfig';
import { neighbourTable } from './adjacency';
import type { Board, Path, Solution } from './types';

export function solveBoard(board: Board, trie: Trie, minLength = MIN_WORD_LENGTH): Map<string, Path> {
  const size = board.size;
  const neighbours = neighbourTable(size);
  const faces = board.tiles.map((t) => t.toLowerCase());
  const found = new Map<string, Path>();
  const path: number[] = [];
  const used = new Uint8Array(size * size);

  const visit = (tile: number, node: number, word: string): void => {
    const next = trie.walk(faces[tile] as string, node);
    if (next === -1) return;
    const spelled = word + faces[tile];
    used[tile] = 1;
    path.push(tile);
    if (spelled.length >= minLength && trie.isWord(next) && !found.has(spelled)) {
      found.set(spelled, path.slice());
    }
    for (const n of neighbours[tile] as readonly number[]) {
      if (!used[n]) visit(n, next, spelled);
    }
    path.pop();
    used[tile] = 0;
  };

  for (let t = 0; t < size * size; t++) visit(t, 0, '');
  return found;
}

/** Words sorted for display: longest first, then alphabetical. */
export function sortWordsForDisplay(words: Iterable<string>): string[] {
  return Array.from(words).sort((a, b) => b.length - a.length || a.localeCompare(b));
}

export function solutionWords(solution: Solution): string[] {
  return sortWordsForDisplay(solution.keys());
}
