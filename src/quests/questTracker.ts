/**
 * Turns gameplay events into quest progress. Pure: knows nothing about
 * rewards, storage or UI. Completed quests are never changed again.
 */
import type { RoundSummary } from '../engine/gameEngine';
import type { QuestEvent, QuestInstance, QuestObjective, QuestRoundEvent } from '../types/quests';

/** Objectives met by a single round (progress = best round so far). */
export function isBestObjective(o: QuestObjective): boolean {
  return o.type === 'round_score' || o.type === 'round_words' || o.type === 'combo';
}

/** Value this event contributes to an objective (0 if it does not apply). */
export function eventValue(o: QuestObjective, e: QuestRoundEvent): number {
  if (o.mode && o.mode !== e.mode) return 0;
  switch (o.type) {
    case 'words_found':
    case 'round_words':
      return e.wordsFound;
    case 'long_words':
      return e.wordLengths.filter((l) => l >= o.minLength).length;
    case 'rounds_played':
      return 1;
    case 'total_score':
    case 'round_score':
      return e.score;
    case 'coins_earned':
      return e.coins;
    case 'combo':
      return e.bestCombo;
  }
}

/** New progress for one quest, clamped to its target. Completed quests are untouched. */
export function progressQuest(q: QuestInstance, e: QuestEvent): number {
  if (q.completedAt) return q.progress;
  const v = Math.max(0, Math.floor(eventValue(q.objective, e)));
  const next = isBestObjective(q.objective) ? Math.max(q.progress, v) : q.progress + v;
  return Math.min(q.target, next);
}

/** Applies an event to a list of quests; marks newly completed ones. */
export function trackQuests(
  quests: readonly QuestInstance[],
  e: QuestEvent,
  nowIso: string,
): { quests: QuestInstance[]; completed: QuestInstance[] } {
  const completed: QuestInstance[] = [];
  const out = quests.map((q) => {
    const progress = progressQuest(q, e);
    if (progress === q.progress) return q;
    const done = progress >= q.target;
    const next: QuestInstance = { ...q, progress, completedAt: done ? nowIso : null };
    if (done) completed.push(next);
    return next;
  });
  return { quests: out, completed };
}

/** Adapter from the engine's round summary (keeps quests decoupled from the engine). */
export function roundEvent(s: RoundSummary): QuestRoundEvent {
  return {
    type: 'round_completed',
    id: s.sessionId,
    mode: s.mode,
    score: s.score,
    wordsFound: s.wordsFound,
    wordLengths: s.wordLengths,
    bestCombo: s.bestCombo,
    coins: Math.max(0, Math.floor(s.coinsFromWords)),
  };
}
