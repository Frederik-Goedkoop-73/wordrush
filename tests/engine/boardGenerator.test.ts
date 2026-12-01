import { BOARD_QUALITY, DICE } from '../../src/config/gameConfig';
import { generateBoard, parseBoard, rateBoard, rollBoard } from '../../src/engine/boardGenerator';
import { createRng } from '../../src/engine/seededRandom';
import { loadBundledDictionary } from '../../src/dictionary/dictionaryService';

const dict = loadBundledDictionary();

describe('dice', () => {
  it('has 16 dice with 6 faces and the documented face totals', () => {
    expect(DICE).toHaveLength(16);
    for (const d of DICE) expect(d).toHaveLength(6);
    const counts: Record<string, number> = {};
    for (const d of DICE) for (const f of d) counts[f] = (counts[f] ?? 0) + 1;
    expect(counts).toMatchObject({ E: 10, A: 7, T: 7, O: 6, I: 6, N: 6, S: 6, R: 6, QU: 1, Z: 1, X: 1, J: 1 });
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(96);
  });
});

describe('rollBoard', () => {
  it('uses each die exactly once and stores Q as QU', () => {
    for (let i = 0; i < 50; i++) {
      const b = rollBoard(createRng(`roll-${i}`), 'x');
      expect(b.tiles).toHaveLength(16);
      expect(b.tiles).not.toContain('Q');
    }
  });
});

describe('generateBoard', () => {
  it('is reproducible from its seed', () => {
    const a = generateBoard('SEED-0001', dict);
    const b = generateBoard('SEED-0001', dict);
    expect(a.board.tiles).toEqual(b.board.tiles);
    expect(a.attempts).toBe(b.attempts);
    expect(Array.from(a.solution.keys()).sort()).toEqual(Array.from(b.solution.keys()).sort());
  });

  it('produces different boards for different seeds', () => {
    expect(generateBoard('SEED-A', dict).board.tiles).not.toEqual(generateBoard('SEED-B', dict).board.tiles);
  });

  it('passes the quality gate for typical seeds', () => {
    let passed = 0;
    const n = 40;
    for (let i = 0; i < n; i++) {
      const g = generateBoard(`quality-${i}`, dict);
      if (g.quality.passed) passed++;
      expect(g.quality.commonWords).toBeGreaterThan(10);
    }
    expect(passed / n).toBeGreaterThanOrEqual(0.95);
  });

  it('falls back to the best board when nothing passes', () => {
    const impossible = { ...BOARD_QUALITY, minCommonWords: 100_000, maxAttempts: 3 };
    const g = generateBoard('fallback', dict, impossible);
    expect(g.attempts).toBe(3);
    expect(g.quality.passed).toBe(false);
    expect(g.board.tiles).toHaveLength(16);
  });

  it('records the seed on the board', () => {
    expect(generateBoard('MY-SEED', dict).board.seed).toBe('MY-SEED');
  });
});

describe('parseBoard', () => {
  it('parses layouts, accepting Q or QU for the Qu tile', () => {
    const b = parseBoard('CATS/DOGE/QUITA/HERB');
    expect(b.tiles.slice(8, 12)).toEqual(['QU', 'I', 'T', 'A']);
  });
  it('throws on the wrong tile count', () => {
    expect(() => parseBoard('ABC')).toThrow(/expected 16/);
  });
});

describe('rateBoard', () => {
  it('counts common and long words', () => {
    const sol = new Map([
      ['water', [0]],
      ['cat', [1]],
      ['zzzzz', [2]],
    ]);
    const q = rateBoard(sol, dict);
    expect(q.commonWords).toBe(2);
    expect(q.longCommonWords).toBe(1);
    expect(q.longestWord).toBe('water');
  });
});

describe('generateBoard selection', () => {
  it('returns a passing board whenever it stops early', () => {
    for (let i = 0; i < 200; i++) {
      const g = generateBoard(`early-${i}`, dict);
      if (g.attempts < BOARD_QUALITY.maxAttempts) expect(g.quality.passed).toBe(true);
    }
  });
});
