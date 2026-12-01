/**
 * Runtime dictionary: O(1) validation through a Set, plus a lazily built trie
 * for the board solver. The bundled word data is parsed at most once per app
 * launch (see loadBundledDictionary).
 */
import { Trie } from './trie';

export type WordTier = 'common' | 'extended';

export interface DictionaryLookup {
  readonly size: number;
  has(word: string): boolean;
  tierOf(word: string): WordTier | null;
  /** Trie containing every accepted word; built on first access. */
  readonly trie: Trie;
}

export class Dictionary implements DictionaryLookup {
  private readonly common: ReadonlySet<string>;
  private readonly extended: ReadonlySet<string>;
  private trieInstance: Trie | null = null;

  constructor(common: Iterable<string>, extended: Iterable<string> = []) {
    this.common = new Set(common);
    const ext = new Set<string>();
    for (const w of extended) if (!this.common.has(w)) ext.add(w);
    this.extended = ext;
  }

  get size(): number {
    return this.common.size + this.extended.size;
  }

  /** Case-insensitive. */
  has(word: string): boolean {
    const w = word.toLowerCase();
    return this.common.has(w) || this.extended.has(w);
  }

  tierOf(word: string): WordTier | null {
    const w = word.toLowerCase();
    if (this.common.has(w)) return 'common';
    if (this.extended.has(w)) return 'extended';
    return null;
  }

  get trie(): Trie {
    if (!this.trieInstance) {
      // ~9 chars per word is a good upper-bound guess for node count growth.
      const trie = new Trie(this.size * 3);
      for (const w of this.common) trie.insert(w);
      for (const w of this.extended) trie.insert(w);
      this.trieInstance = trie;
    }
    return this.trieInstance;
  }

  /** Force trie construction now (call before the player can interact). */
  warmUp(): void {
    void this.trie;
  }
}

function splitWords(data: string): string[] {
  return data.length === 0 ? [] : data.split('\n');
}

let bundled: Dictionary | null = null;

/** The app dictionary, parsed from the generated module on first call. */
export function loadBundledDictionary(): Dictionary {
  if (!bundled) {
    // Required lazily so tests that use small fixture dictionaries never pay
    // for parsing 60k words.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const data = require('./generated/wordData') as typeof import('./generated/wordData');
    bundled = new Dictionary(splitWords(data.COMMON_WORDS), splitWords(data.EXTENDED_WORDS));
  }
  return bundled;
}

/** Test helper: drop the memoised instance. */
export function resetBundledDictionaryForTests(): void {
  bundled = null;
}
