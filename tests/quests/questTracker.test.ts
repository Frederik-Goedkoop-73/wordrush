import { generateQuestSet } from '../../src/quests/questGenerator';
import { eventValue, progressQuest, roundEvent, trackQuests } from '../../src/quests/questTracker';
import type { QuestInstance, QuestObjective } from '../../src/types/quests';
import { round } from '../helpers/profiles';
import { local, roundEvt } from '../helpers/quests';

function q(objective: QuestObjective, target: number, patch: Partial<QuestInstance> = {}): QuestInstance {
  const base = generateQuestSet({ playerId: 'p', period: 'daily', periodKey: '2026-12-01', now: local(2026, 12, 1) })
    .quests[0]!;
  return { ...base, objective, target, progress: 0, completedAt: null, rewardedAt: null, ...patch };
}

describe('quest progress tracking', () => {
  it('accumulates cumulative objectives across rounds', () => {
    let quest = q({ type: 'words_found' }, 25);
    quest = { ...quest, progress: progressQuest(quest, roundEvt({ wordsFound: 10 })) };
    quest = { ...quest, progress: progressQuest(quest, roundEvt({ wordsFound: 10 })) };
    expect(quest.progress).toBe(20);
  });

  it('uses the best single round for one-round objectives', () => {
    let quest = q({ type: 'round_score' }, 5000);
    quest = { ...quest, progress: progressQuest(quest, roundEvt({ score: 3000 })) };
    quest = { ...quest, progress: progressQuest(quest, roundEvt({ score: 2000 })) };
    expect(quest.progress).toBe(3000);
    expect(eventValue({ type: 'combo' }, roundEvt({ bestCombo: 4 }))).toBe(4);
    expect(eventValue({ type: 'round_words' }, roundEvt({ wordsFound: 17 }))).toBe(17);
  });

  it('counts only the matching mode for mode-specific objectives', () => {
    const o: QuestObjective = { type: 'rounds_played', mode: 'blitz' };
    expect(eventValue(o, roundEvt({ mode: 'classic' }))).toBe(0);
    expect(eventValue(o, roundEvt({ mode: 'blitz' }))).toBe(1);
  });

  it('counts long words by minimum length, coins and score', () => {
    const e = roundEvt({ wordLengths: [3, 5, 6, 7, 4, 8], coins: 33, score: 4100 });
    expect(eventValue({ type: 'long_words', minLength: 6 }, e)).toBe(3);
    expect(eventValue({ type: 'long_words', minLength: 5 }, e)).toBe(4);
    expect(eventValue({ type: 'coins_earned' }, e)).toBe(33);
    expect(eventValue({ type: 'total_score' }, e)).toBe(4100);
  });

  it('clamps progress at the target and marks completion once', () => {
    const quests = [q({ type: 'words_found' }, 15), q({ type: 'rounds_played' }, 3)];
    const r1 = trackQuests(quests, roundEvt({ wordsFound: 40 }), 'T1');
    expect(r1.quests[0]!.progress).toBe(15);
    expect(r1.quests[0]!.completedAt).toBe('T1');
    expect(r1.completed.map((x) => x.objective.type)).toEqual(['words_found']);
    const r2 = trackQuests(r1.quests, roundEvt({ wordsFound: 40 }), 'T2');
    expect(r2.quests[0]!.completedAt).toBe('T1'); // never touched again
    expect(r2.completed.map((x) => x.objective.type)).toEqual([]);
    expect(r2.quests[1]!.progress).toBe(2);
  });

  it('adapts a real round summary (base coins, before Coin Boost)', () => {
    const e = roundEvent(round({ sessionId: 'r-1', coinsFromWords: 12.9, wordsFound: 4, wordLengths: [3, 4, 5, 6] }));
    expect(e).toMatchObject({ id: 'r-1', coins: 12, wordsFound: 4, mode: 'classic' });
  });
});
