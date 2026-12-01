import { createRng, hashSeed, randomSeed } from '../../src/engine/seededRandom';

describe('seededRandom', () => {
  it('is reproducible for the same seed', () => {
    const a = createRng('ABCD-1234');
    const b = createRng('ABCD-1234');
    const seqA = Array.from({ length: 20 }, () => a.next());
    const seqB = Array.from({ length: 20 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });
  it('differs between seeds', () => {
    expect(createRng('a').next()).not.toEqual(createRng('b').next());
    expect(hashSeed('a')).not.toEqual(hashSeed('b'));
  });
  it('produces values in [0,1) and ints in range', () => {
    const r = createRng('range');
    for (let i = 0; i < 1000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      const n = r.int(6);
      expect(Number.isInteger(n) && n >= 0 && n < 6).toBe(true);
    }
  });
  it('shuffle is a permutation and does not mutate input', () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const out = createRng('s').shuffle(input);
    expect(out.slice().sort()).toEqual(input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
  it('randomSeed has the readable XXXX-XXXX format', () => {
    expect(randomSeed()).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  });
});
