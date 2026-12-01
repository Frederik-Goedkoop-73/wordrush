/**
 * Round state for the gameplay screen. Wraps the pure game engine; holds no
 * per-frame data (the live finger path stays on the UI thread).
 *
 * Boards are prepared ahead of time (prepareNextBoard) so pressing Play or
 * Play Again shows a solved, quality-checked board instantly.
 */
import { create } from 'zustand';
import { generateBoard, type GeneratedBoard } from '../engine/boardGenerator';
import {
  advanceClock,
  createSession,
  finishSession,
  pauseSession,
  resumeSession,
  startSession,
  submitPath,
  summarizeSession,
  type GameSession,
  type RoundSummary,
} from '../engine/gameEngine';
import { randomSeed } from '../engine/seededRandom';
import type { FoundWord, GameMode, Path, SubmitEvent } from '../engine/types';
import { loadBundledDictionary, type DictionaryLookup } from '../dictionary/dictionaryService';
import type { RoundRewards } from '../progression/rewardEngine';
import { createLogger } from '../utils/logger';

const log = createLogger('game');

let dictionaryProvider: () => DictionaryLookup = loadBundledDictionary;
/** Test seam: use a small fixture dictionary. */
export function setDictionaryProvider(p: () => DictionaryLookup): void {
  dictionaryProvider = p;
}

export interface FeedbackEvent {
  /** Monotonic id so identical consecutive events still re-trigger animations. */
  id: number;
  event: SubmitEvent;
}

export interface StartOptions {
  seed?: string;
  /** Use an explicit pre-generated board (debug: fixed boards). */
  generated?: GeneratedBoard;
}

interface GameState {
  session: GameSession | null;
  /** Word under the finger right now ('' when not dragging). */
  currentWord: string;
  feedback: FeedbackEvent | null;
  /** Final summary + rewards of the last completed round. */
  lastRound: { summary: RoundSummary; rewards: RoundRewards | null } | null;
  prepared: GeneratedBoard | null;
  lastGenerationMs: number;
  /** Debug path inspector (only written when the debug flag is on). */
  debugPath: number[];

  prepareNextBoard(seed?: string): GeneratedBoard;
  startGame(mode: GameMode, options?: StartOptions): GameSession;
  setCurrentWord(word: string): void;
  setDebugPath(path: number[]): void;
  submit(path: Path): SubmitEvent;
  tick(deltaMs: number): void;
  pause(): void;
  resume(): void;
  /** End early (player quits Zen, or timer finished). Returns summary. */
  finish(): RoundSummary | null;
  setRewards(rewards: RoundRewards): void;
  abandon(): void;
}

let feedbackId = 0;
let sessionCounter = 0;

function newSessionId(): string {
  sessionCounter += 1;
  return `round-${Date.now().toString(36)}-${sessionCounter}-${Math.random().toString(36).slice(2, 7)}`;
}

export const useGameStore = create<GameState>((set, get) => ({
  session: null,
  currentWord: '',
  feedback: null,
  lastRound: null,
  prepared: null,
  lastGenerationMs: 0,
  debugPath: [],

  prepareNextBoard(seed) {
    const g = generateBoard(seed ?? randomSeed(), dictionaryProvider());
    log.debug('board prepared', {
      seed: g.board.seed,
      attempts: g.attempts,
      ms: Math.round(g.elapsedMs),
      words: g.quality.commonWords,
    });
    set({ prepared: g, lastGenerationMs: g.elapsedMs });
    return g;
  },

  startGame(mode, options = {}) {
    let g = options.generated;
    if (!g && options.seed) g = generateBoard(options.seed, dictionaryProvider());
    if (!g) g = get().prepared ?? get().prepareNextBoard();
    const session = startSession(createSession({ id: newSessionId(), mode, board: g.board, solution: g.solution }));
    set({
      session,
      currentWord: '',
      feedback: null,
      prepared: options.generated || options.seed ? get().prepared : null,
    });
    return session;
  },

  setCurrentWord(word) {
    if (get().currentWord !== word) set({ currentWord: word });
  },

  setDebugPath(path) {
    set({ debugPath: path });
  },

  submit(path) {
    const s = get().session;
    if (!s) return { type: 'ignored', word: '', path };
    const { session, event } = submitPath(s, path, dictionaryProvider());
    if (event.type === 'ignored') {
      set({ currentWord: '' });
    } else {
      feedbackId += 1;
      set({ session, currentWord: '', feedback: { id: feedbackId, event } });
    }
    return event;
  },

  tick(deltaMs) {
    const s = get().session;
    if (!s || s.status !== 'playing') return;
    const next = advanceClock(s, deltaMs);
    if (next !== s) set({ session: next });
  },

  pause() {
    const s = get().session;
    if (s) set({ session: pauseSession(s), currentWord: '' });
  },

  resume() {
    const s = get().session;
    if (s) set({ session: resumeSession(s) });
  },

  finish() {
    const s = get().session;
    if (!s) return null;
    const done = finishSession(s);
    const summary = summarizeSession(done, dictionaryProvider());
    set({ session: done, currentWord: '', lastRound: { summary, rewards: null } });
    return summary;
  },

  setRewards(rewards) {
    const lr = get().lastRound;
    if (lr) set({ lastRound: { ...lr, rewards } });
  },

  abandon() {
    set({ session: null, currentWord: '', feedback: null });
  },
}));

/** Recent accepted words, newest first (stable reference per session). */
export function recentWords(session: GameSession | null, count: number): readonly FoundWord[] {
  if (!session) return [];
  return session.found.slice(-count).reverse();
}
