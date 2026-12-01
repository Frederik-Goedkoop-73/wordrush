/**
 * Game session state machine. Pure and immutable: every function returns a
 * new session, so it can be driven by a store, a test, or a future server
 * replaying a log of submissions.
 *
 * Time is a *game clock* (`elapsedMs`) advanced explicitly by the caller.
 * Pausing simply stops advancing it, which also freezes combo windows.
 */
import { GAME_MODES, MISSED_WORD_EXAMPLES } from '../config/gameConfig';
import { LONG_WORD_LENGTH } from '../config/scoringConfig';
import type { DictionaryLookup } from '../dictionary/dictionaryService';
import { sortWordsForDisplay } from './boardSolver';
import { currentCombo, EMPTY_COMBO, isComboMilestone, registerAccepted, type ComboState } from './comboEngine';
import { scoreWord } from './scoring';
import type { Board, FoundWord, GameMode, Path, Solution, SubmitEvent } from './types';
import { checkWord } from './wordValidator';

export type SessionStatus = 'ready' | 'playing' | 'paused' | 'finished';

export interface GameSession {
  id: string;
  mode: GameMode;
  board: Board;
  solution: Solution;
  durationMs: number | null;
  elapsedMs: number;
  status: SessionStatus;
  found: readonly FoundWord[];
  foundSet: ReadonlySet<string>;
  score: number;
  coins: number;
  combo: ComboState;
  bestCombo: number;
  invalidCount: number;
  duplicateCount: number;
}

export interface CreateSessionInput {
  id: string;
  mode: GameMode;
  board: Board;
  solution: Solution;
}

export function createSession({ id, mode, board, solution }: CreateSessionInput): GameSession {
  return {
    id,
    mode,
    board,
    solution,
    durationMs: GAME_MODES[mode].durationMs,
    elapsedMs: 0,
    status: 'ready',
    found: [],
    foundSet: new Set(),
    score: 0,
    coins: 0,
    combo: EMPTY_COMBO,
    bestCombo: 0,
    invalidCount: 0,
    duplicateCount: 0,
  };
}

export function startSession(s: GameSession): GameSession {
  return s.status === 'ready' ? { ...s, status: 'playing' } : s;
}

export function pauseSession(s: GameSession): GameSession {
  return s.status === 'playing' ? { ...s, status: 'paused' } : s;
}

export function resumeSession(s: GameSession): GameSession {
  return s.status === 'paused' ? { ...s, status: 'playing' } : s;
}

export function finishSession(s: GameSession): GameSession {
  return s.status === 'finished' ? s : { ...s, status: 'finished' };
}

export function remainingMs(s: GameSession): number | null {
  return s.durationMs === null ? null : Math.max(0, s.durationMs - s.elapsedMs);
}

/** Advance the game clock; finishes the round when time runs out. */
export function advanceClock(s: GameSession, deltaMs: number): GameSession {
  if (s.status !== 'playing' || deltaMs <= 0) return s;
  const elapsedMs = s.elapsedMs + deltaMs;
  if (s.durationMs !== null && elapsedMs >= s.durationMs) {
    return { ...s, elapsedMs: s.durationMs, status: 'finished' };
  }
  return { ...s, elapsedMs };
}

export interface SubmitResult {
  session: GameSession;
  event: SubmitEvent;
}

export function submitPath(s: GameSession, path: Path, dictionary: DictionaryLookup): SubmitResult {
  if (s.status !== 'playing') {
    return { session: s, event: { type: 'ignored', word: '', path } };
  }
  const verdict = checkWord(s.board, path, s.foundSet, dictionary);
  switch (verdict.status) {
    case 'ignored':
      return { session: s, event: { type: 'ignored', word: verdict.word, path } };
    case 'duplicate':
      return {
        session: { ...s, duplicateCount: s.duplicateCount + 1 },
        event: { type: 'duplicate', word: verdict.word, path },
      };
    case 'rejected':
      return {
        session: { ...s, invalidCount: s.invalidCount + 1 },
        event: { type: 'rejected', word: verdict.word, path, reason: verdict.reason, message: verdict.message },
      };
    case 'valid': {
      const combo = registerAccepted(s.combo, s.elapsedMs);
      const sc = scoreWord(verdict.word.length, combo.count);
      const entry: FoundWord = {
        word: verdict.word,
        path: path.slice(),
        points: sc.points,
        coins: sc.coins,
        multiplier: sc.multiplier,
        comboCount: combo.count,
        atMs: s.elapsedMs,
      };
      const foundSet = new Set(s.foundSet);
      foundSet.add(verdict.word);
      return {
        session: {
          ...s,
          found: [...s.found, entry],
          foundSet,
          score: s.score + sc.points,
          coins: s.coins + sc.coins,
          combo,
          bestCombo: Math.max(s.bestCombo, combo.count),
        },
        event: {
          type: 'accepted',
          word: verdict.word,
          path: entry.path,
          points: sc.points,
          basePoints: sc.basePoints,
          coins: sc.coins,
          multiplier: sc.multiplier,
          comboCount: combo.count,
          isLongWord: verdict.word.length >= LONG_WORD_LENGTH,
          comboMilestone: isComboMilestone(combo.count),
        },
      };
    }
  }
}

/** Combo as displayed right now (0 once its window has lapsed). */
export function visibleCombo(s: GameSession): number {
  return currentCombo(s.combo, s.elapsedMs).count;
}

export interface RoundSummary {
  sessionId: string;
  mode: GameMode;
  seed: string;
  score: number;
  wordsFound: number;
  coinsFromWords: number;
  longestWord: string;
  bestCombo: number;
  playTimeMs: number;
  totalPossibleWords: number;
  missedExamples: string[];
  /** Game-clock timestamps of accepted words (for time-based achievements). */
  acceptedAtMs: number[];
  wordLengths: number[];
}

export function summarizeSession(s: GameSession, dictionary: DictionaryLookup): RoundSummary {
  let longestWord = '';
  for (const f of s.found) {
    if (f.word.length > longestWord.length) longestWord = f.word;
  }
  // Missed examples: prefer common, longer words so the list teaches something.
  const missed = sortWordsForDisplay(
    Array.from(s.solution.keys()).filter((w) => !s.foundSet.has(w) && dictionary.tierOf(w) === 'common'),
  );
  const missedExamples = pickMissedExamples(missed, MISSED_WORD_EXAMPLES);
  return {
    sessionId: s.id,
    mode: s.mode,
    seed: s.board.seed,
    score: s.score,
    wordsFound: s.found.length,
    coinsFromWords: s.coins,
    longestWord,
    bestCombo: s.bestCombo,
    playTimeMs: s.elapsedMs,
    totalPossibleWords: s.solution.size,
    missedExamples,
    acceptedAtMs: s.found.map((f) => f.atMs),
    wordLengths: s.found.map((f) => f.word.length),
  };
}

/** Mix of the longest misses and a few mid-length ones, without duplicates. */
function pickMissedExamples(sortedLongestFirst: string[], count: number): string[] {
  const longOnes = sortedLongestFirst.filter((w) => w.length >= LONG_WORD_LENGTH - 1).slice(0, Math.ceil(count / 2));
  const rest = sortedLongestFirst.filter((w) => !longOnes.includes(w) && w.length >= 4);
  const out = [...longOnes];
  for (const w of rest) {
    if (out.length >= count) break;
    out.push(w);
  }
  return out;
}
