import { Trie } from '../../src/dictionary/trie';

describe('Trie', () => {
  const trie = Trie.fromWords(['cat', 'cats', 'car', 'dog', 'quit'], 4);

  it('finds inserted words and prefixes', () => {
    expect(trie.has('cat')).toBe(true);
    expect(trie.has('cats')).toBe(true);
    expect(trie.has('ca')).toBe(false);
    expect(trie.hasPrefix('ca')).toBe(true);
    expect(trie.hasPrefix('qu')).toBe(true);
    expect(trie.hasPrefix('x')).toBe(false);
  });

  it('grows beyond its initial capacity', () => {
    expect(trie.nodeCount).toBeGreaterThan(4);
    const big = Trie.fromWords(
      Array.from({ length: 500 }, (_, i) => `w${i.toString(36)}x`),
      2,
    );
    expect(big.has('w0x')).toBe(true);
    expect(big.has(`w${(499).toString(36)}x`)).toBe(true);
  });

  it('walks multi-character tiles from a node', () => {
    const q = trie.walk('qu');
    expect(q).not.toBe(-1);
    expect(trie.isWord(trie.walk('it', q))).toBe(true);
  });
});
