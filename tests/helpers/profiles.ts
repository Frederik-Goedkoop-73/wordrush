import type { RoundSummary } from '../../src/engine/gameEngine';
import { createDefaultProfile } from '../../src/services/migrationService';
import type { PlayerProfile } from '../../src/types/player';

export const NOW = new Date('2026-11-30T12:00:00Z');

export function profile(patch: Partial<PlayerProfile> = {}): PlayerProfile {
  return { ...createDefaultProfile(NOW), id: 'test-player', ...patch };
}

let n = 0;
export function round(patch: Partial<RoundSummary> = {}): RoundSummary {
  n += 1;
  return {
    sessionId: `round-${n}`,
    mode: 'classic',
    seed: 'TEST',
    score: 1000,
    wordsFound: 5,
    coinsFromWords: 10,
    longestWord: 'house',
    bestCombo: 2,
    playTimeMs: 90_000,
    totalPossibleWords: 60,
    missedExamples: [],
    acceptedAtMs: [5_000, 20_000, 40_000, 60_000, 80_000],
    wordLengths: [3, 4, 5, 4, 3],
    ...patch,
  };
}
