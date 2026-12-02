import type { QuestRoundEvent } from '../../src/types/quests';

let n = 0;
/** A finished-round quest event; ids are unique unless given. */
export function roundEvt(patch: Partial<QuestRoundEvent> = {}): QuestRoundEvent {
  n += 1;
  return {
    type: 'round_completed',
    id: `evt-${n}`,
    mode: 'classic',
    score: 2000,
    wordsFound: 10,
    wordLengths: [3, 3, 4, 4, 4, 5, 5, 6, 3, 4],
    bestCombo: 2,
    coins: 20,
    ...patch,
  };
}

/** Local-time date helper (months are 1-based here). */
export const local = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min);
