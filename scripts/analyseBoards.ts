/**
 * Board-quality analysis. Generates N raw (un-gated) boards and N gated boards
 * and prints word-count distributions, timing and gate pass rate.
 *
 * Run: npm run boards:analyse -- [count]
 * Runs with tsx (dev dependency); no build step needed.
 */
import { BOARD_QUALITY } from '../src/config/gameConfig';
import { generateBoard, rateBoard, rollBoard } from '../src/engine/boardGenerator';
import { solveBoard } from '../src/engine/boardSolver';
import { createRng } from '../src/engine/seededRandom';
import { Dictionary } from '../src/dictionary/dictionaryService';
import { COMMON_WORDS, EXTENDED_WORDS } from '../src/dictionary/generated/wordData';

const count = Number(process.argv[2] ?? 2000);
const t0 = performance.now();
const dict = new Dictionary(COMMON_WORDS.split('\n'), EXTENDED_WORDS.split('\n'));
const t1 = performance.now();
dict.warmUp();
const t2 = performance.now();

function pct(sorted: number[], p: number): number {
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] as number;
}
function describe(label: string, values: number[]): void {
  const s = values.slice().sort((a, b) => a - b);
  console.log(
    `${label.padEnd(26)} min ${pct(s, 0)}  p5 ${pct(s, 5)}  p25 ${pct(s, 25)}  median ${pct(s, 50)}  p75 ${pct(s, 75)}  p95 ${pct(s, 95)}  max ${s[s.length - 1]}`,
  );
}

const raw = { common: [] as number[], long: [] as number[], total: [] as number[], pass: 0, solveMs: [] as number[] };
for (let i = 0; i < count; i++) {
  const rng = createRng(`raw-${i}`);
  const board = rollBoard(rng, `raw-${i}`);
  const s0 = performance.now();
  const sol = solveBoard(board, dict.trie);
  raw.solveMs.push(performance.now() - s0);
  const q = rateBoard(sol, dict);
  raw.common.push(q.commonWords);
  raw.long.push(q.longCommonWords);
  raw.total.push(q.totalWords);
  if (q.passed) raw.pass++;
}

const gated = { common: [] as number[], attempts: [] as number[], ms: [] as number[], failed: 0 };
for (let i = 0; i < count; i++) {
  const g = generateBoard(`gated-${i}`, dict);
  gated.common.push(g.quality.commonWords);
  gated.attempts.push(g.attempts);
  gated.ms.push(g.elapsedMs);
  if (!g.quality.passed) gated.failed++;
}

console.log(
  `Dictionary: ${dict.size} words, parse ${(t1 - t0).toFixed(0)} ms, trie ${(t2 - t1).toFixed(0)} ms (Node JIT; expect slower on Hermes)`,
);
console.log(`Quality gate: ${JSON.stringify(BOARD_QUALITY)}`);
console.log(`\nRaw boards (${count}): gate pass rate ${((raw.pass / count) * 100).toFixed(1)}%`);
describe('common words', raw.common);
describe('common words 5+ letters', raw.long);
describe('all words', raw.total);
describe(
  'solve ms',
  raw.solveMs.map((x) => Math.round(x * 100) / 100),
);
console.log(`\nGated boards (${count}): ${gated.failed} fell back to best-of-${BOARD_QUALITY.maxAttempts}`);
describe('common words', gated.common);
describe('attempts', gated.attempts);
describe(
  'generate ms',
  gated.ms.map((x) => Math.round(x * 100) / 100),
);
