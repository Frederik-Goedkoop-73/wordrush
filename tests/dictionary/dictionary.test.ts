import { explainWord } from '../../src/dictionary/dictionaryMetadata';
import { loadBundledDictionary } from '../../src/dictionary/dictionaryService';

const dict = loadBundledDictionary();

describe('bundled dictionary', () => {
  it('contains tens of thousands of words', () => {
    expect(dict.size).toBeGreaterThan(50_000);
  });

  it.each(['cat', 'dog', 'run', 'running', 'apple', 'star', 'water', 'house', 'beautiful'])(
    'accepts the spec example "%s"',
    (w) => expect(dict.has(w)).toBe(true),
  );

  it.each(['ump', 'qat', 'xu', 'zzz', 'usa', 'nasa', 'etc', 'london', 'paris', 'mrs'])(
    'rejects obscure words, abbreviations and names: "%s"',
    (w) => expect(dict.has(w)).toBe(false),
  );

  it('is case-insensitive', () => {
    expect(dict.has('CAT')).toBe(true);
    expect(dict.has('Beautiful')).toBe(true);
  });

  it('accepts common plurals and inflections', () => {
    for (const w of ['cats', 'houses', 'runs', 'ran', 'jumped', 'jumping', 'happier', 'happiest', 'stars']) {
      expect(dict.has(w)).toBe(true);
    }
  });

  it('accepts British and American spellings', () => {
    for (const w of ['colour', 'color', 'centre', 'center', 'favourite', 'favorite']) expect(dict.has(w)).toBe(true);
  });

  it('only accepts curated three-letter words', () => {
    // Accepted everyday 3-letter words
    for (const w of ['cat', 'sun', 'egg', 'zoo', 'fox']) expect(dict.has(w)).toBe(true);
    // Real-but-obscure SCOWL 3-letter words that are filtered out
    for (const w of ['ump', 'auk', 'thy', 'sic', 'qua', 'nth', 'pyx', 'hes']) expect(dict.has(w)).toBe(false);
  });

  it('builds a trie that agrees with the set', () => {
    const trie = dict.trie;
    for (const w of ['cat', 'beautiful', 'quiet']) expect(trie.has(w)).toBe(true);
    expect(trie.has('ump')).toBe(false);
  });

  it('classifies tiers', () => {
    expect(dict.tierOf('water')).toBe('common');
    expect(dict.tierOf('zzz')).toBeNull();
  });
});

describe('explainWord', () => {
  it('explains acceptance and rejection', () => {
    expect(explainWord('cat', dict).accepted).toBe(true);
    expect(explainWord('ab', dict).reason).toMatch(/at least 3/);
    expect(explainWord('ump', dict).reason).toMatch(/curated/);
    expect(explainWord('qat', dict).reason).toMatch(/Q without U/);
    expect(explainWord('xyzzyq', dict).accepted).toBe(false);
    expect(explainWord('c4t', dict).reason).toMatch(/A-Z/);
  });
});
