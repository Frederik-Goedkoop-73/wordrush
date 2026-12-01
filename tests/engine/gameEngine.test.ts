import {
  advanceClock,
  createSession,
  finishSession,
  pauseSession,
  remainingMs,
  resumeSession,
  startSession,
  submitPath,
  summarizeSession,
  visibleCombo,
} from '../../src/engine/gameEngine';
import { solveBoard } from '../../src/engine/boardSolver';
import { boardA, idx, smallDictionary } from '../helpers/fixtures';

const CAT = [idx(0, 0), idx(0, 1), idx(0, 2)];
const CATS = [...CAT, idx(0, 3)];
const DOG = [idx(1, 0), idx(1, 1), idx(1, 2)];
const ATS = [idx(0, 1), idx(0, 2), idx(0, 3)];

function newSession(mode: 'classic' | 'blitz' | 'zen' = 'classic') {
  return startSession(
    createSession({ id: 's1', mode, board: boardA, solution: solveBoard(boardA, smallDictionary.trie) }),
  );
}

describe('game engine', () => {
  it('sets duration per mode', () => {
    expect(newSession('classic').durationMs).toBe(90_000);
    expect(newSession('blitz').durationMs).toBe(30_000);
    expect(newSession('zen').durationMs).toBeNull();
  });

  it('accepts a word, scores it and records it', () => {
    const { session, event } = submitPath(newSession(), CAT, smallDictionary);
    expect(event).toMatchObject({ type: 'accepted', word: 'cat', points: 100, coins: 1, comboCount: 1 });
    expect(session.score).toBe(100);
    expect(session.coins).toBe(1);
    expect(session.foundSet.has('cat')).toBe(true);
  });

  it('detects duplicates without penalty and keeps the combo', () => {
    let s = submitPath(newSession(), CAT, smallDictionary).session;
    const dup = submitPath(s, CAT, smallDictionary);
    expect(dup.event.type).toBe('duplicate');
    expect(dup.session.score).toBe(100);
    s = advanceClock(dup.session, 1000);
    const second = submitPath(s, DOG, smallDictionary);
    expect(second.event).toMatchObject({ type: 'accepted', comboCount: 2, points: 110 });
  });

  it('invalid words do not break the combo', () => {
    let s = submitPath(newSession(), CAT, smallDictionary).session;
    s = submitPath(s, ATS, smallDictionary).session;
    expect(s.invalidCount).toBe(1);
    s = advanceClock(s, 500);
    const r = submitPath(s, DOG, smallDictionary);
    expect(r.event).toMatchObject({ comboCount: 2 });
  });

  it('combo expires with game time', () => {
    let s = submitPath(newSession(), CAT, smallDictionary).session;
    s = advanceClock(s, 3500);
    expect(visibleCombo(s)).toBe(0);
    const r = submitPath(s, DOG, smallDictionary);
    expect(r.event).toMatchObject({ comboCount: 1, points: 100 });
  });

  it('finishes when the timer expires and ignores late submissions', () => {
    let s = advanceClock(newSession('blitz'), 29_999);
    expect(s.status).toBe('playing');
    expect(remainingMs(s)).toBe(1);
    s = advanceClock(s, 5);
    expect(s.status).toBe('finished');
    expect(remainingMs(s)).toBe(0);
    const r = submitPath(s, CAT, smallDictionary);
    expect(r.event.type).toBe('ignored');
    expect(r.session.score).toBe(0);
  });

  it('zen mode never expires', () => {
    const s = advanceClock(newSession('zen'), 10 * 60 * 60 * 1000);
    expect(s.status).toBe('playing');
    expect(remainingMs(s)).toBeNull();
  });

  it('pause stops the clock; resume continues', () => {
    let s = advanceClock(newSession(), 1000);
    s = pauseSession(s);
    s = advanceClock(s, 50_000);
    expect(s.elapsedMs).toBe(1000);
    expect(submitPath(s, CAT, smallDictionary).event.type).toBe('ignored');
    s = resumeSession(s);
    s = advanceClock(s, 1000);
    expect(s.elapsedMs).toBe(2000);
  });

  it('summarises a round with missed examples', () => {
    let s = submitPath(newSession(), CATS, smallDictionary).session;
    s = advanceClock(s, 1000);
    s = submitPath(s, DOG, smallDictionary).session;
    s = finishSession(s);
    const sum = summarizeSession(s, smallDictionary);
    expect(sum.wordsFound).toBe(2);
    expect(sum.longestWord).toBe('cats');
    expect(sum.score).toBe(200 + 110);
    expect(sum.bestCombo).toBe(2);
    expect(sum.missedExamples).not.toContain('cats');
    expect(sum.missedExamples.length).toBeGreaterThan(0);
    expect(sum.acceptedAtMs).toEqual([0, 1000]);
  });
});
