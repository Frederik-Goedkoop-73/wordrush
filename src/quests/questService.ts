/**
 * Quest orchestration over the player profile. Pure functions: the player
 * store calls them and persists the result. Order for every operation:
 *   1. refresh  - roll over expired daily/weekly sets (pay any completed but
 *                 unpaid quest first; unfinished quests simply expire)
 *   2. track    - apply the gameplay event once (event-id guard)
 *   3. reward   - pay newly completed quests once (rewardedAt + ledger)
 *   4. unlock   - reveal the weekly Legendary when all three regular weekly
 *                 quests are done; its progress starts at 0 from that moment
 *   5. settle   - quest-count achievements and their exclusive cosmetics
 * The clock never moves a set backwards: if the device date goes back, the
 * newer stored set is kept, so changing the clock cannot regenerate quests.
 */
import { QUEST_EVENT_MEMORY, QUEST_TEMPLATES } from '../config/questConfig';
import { settleProgress } from '../progression/rewardEngine';
import type { AchievementDefinition } from '../types/achievements';
import type { PlayerProfile } from '../types/player';
import type { CosmeticDefinition } from '../types/progression';
import type { QuestEvent, QuestInstance, QuestSet, QuestState, QuestTemplate, WeeklyQuestSet } from '../types/quests';
import { periodKey } from './questClock';
import { generateLegendary, generateQuestSet, generateWeeklySet } from './questGenerator';
import { grantQuestReward, isRewarded, type QuestPayout } from './questRewards';
import { trackQuests } from './questTracker';

export function emptyQuestState(): QuestState {
  return {
    daily: null,
    weekly: null,
    stats: {
      completed: 0,
      dailyCompleted: 0,
      weeklyCompleted: 0,
      legendaryCompleted: 0,
      expired: 0,
      xpEarned: 0,
      coinsEarned: 0,
    },
    rewardHistory: [],
    processedEvents: [],
  };
}

export interface QuestOutcome {
  /** Quests completed by this operation (already paid). */
  completed: QuestInstance[];
  payouts: QuestPayout[];
  xp: number;
  coins: number;
  levelUpCoins: number;
  /** The Legendary quest if it was revealed by this operation. */
  legendaryUnlocked: QuestInstance | null;
  newAchievements: AchievementDefinition[];
  newCosmetics: CosmeticDefinition[];
}

export const EMPTY_QUEST_OUTCOME: QuestOutcome = {
  completed: [],
  payouts: [],
  xp: 0,
  coins: 0,
  levelUpCoins: 0,
  legendaryUnlocked: null,
  newAchievements: [],
  newCosmetics: [],
};

/** All quests currently assigned (regular daily, regular weekly, Legendary). */
export function activeQuests(state: QuestState): QuestInstance[] {
  return [
    ...(state.daily?.quests ?? []),
    ...(state.weekly?.quests ?? []),
    ...(state.weekly?.legendary ? [state.weekly.legendary] : []),
  ];
}

function mapQuests(state: QuestState, fn: (q: QuestInstance) => QuestInstance): QuestState {
  const daily: QuestSet | null = state.daily ? { ...state.daily, quests: state.daily.quests.map(fn) } : null;
  const weekly: WeeklyQuestSet | null = state.weekly
    ? {
        ...state.weekly,
        quests: state.weekly.quests.map(fn),
        legendary: state.weekly.legendary ? fn(state.weekly.legendary) : null,
      }
    : null;
  return { ...state, daily, weekly };
}

/** Pays every completed-but-unpaid quest in the given list (normally none or the ones just completed). */
function payCompleted(
  profile: PlayerProfile,
  quests: readonly QuestInstance[],
  nowIso: string,
): { profile: PlayerProfile; payouts: QuestPayout[]; paid: QuestInstance[] } {
  let p = profile;
  const payouts: QuestPayout[] = [];
  const paid: QuestInstance[] = [];
  for (const q of quests) {
    if (!q.completedAt || isRewarded(p.quests, q)) continue;
    const r = grantQuestReward(p, q, nowIso);
    if (!r.payout) continue;
    // Store the paid flag on the quest inside its set.
    p = { ...r.profile, quests: mapQuests(r.profile.quests, (x) => (x.id === q.id ? r.quest : x)) };
    payouts.push(r.payout);
    paid.push(r.quest);
  }
  return { profile: p, payouts, paid };
}

const unfinished = (qs: readonly (QuestInstance | null)[]) => qs.filter((q) => q && !q.completedAt).length;

/** Rolls expired sets over and creates missing ones. Idempotent for a given `now`. */
export function refreshQuests(
  profile: PlayerProfile,
  now: Date,
  templates: readonly QuestTemplate[] = QUEST_TEMPLATES,
): { profile: PlayerProfile; changed: boolean; payouts: QuestPayout[] } {
  const nowIso = now.toISOString();
  // A completed quest is always paid before its set can disappear.
  const swept = payCompleted(profile, activeQuests(profile.quests), nowIso);
  let p = swept.profile;
  let changed = swept.payouts.length > 0;
  let qs = p.quests;
  let expired = 0;

  const dKey = periodKey('daily', now);
  if (!qs.daily || dKey > qs.daily.periodKey) {
    if (qs.daily) expired += unfinished(qs.daily.quests);
    const daily = generateQuestSet({
      playerId: p.id,
      period: 'daily',
      periodKey: dKey,
      now,
      previousTemplateIds: qs.daily?.quests.map((q) => q.templateId),
      templates,
    });
    qs = { ...qs, daily };
    changed = true;
  }

  const wKey = periodKey('weekly', now);
  if (!qs.weekly || wKey > qs.weekly.periodKey) {
    if (qs.weekly) expired += unfinished([...qs.weekly.quests, qs.weekly.legendary]);
    const weekly = generateWeeklySet({
      playerId: p.id,
      periodKey: wKey,
      now,
      previousTemplateIds: qs.weekly?.quests.map((q) => q.templateId),
      templates,
    });
    qs = { ...qs, weekly };
    changed = true;
  }

  if (expired > 0) qs = { ...qs, stats: { ...qs.stats, expired: qs.stats.expired + expired } };
  p = { ...p, quests: qs };

  // Covers a save where all regular weekly quests are done but the reveal was interrupted.
  const legend = ensureLegendary(p, now, templates);
  if (legend.unlocked) changed = true;
  // Unchanged: hand back the very same object so callers can skip saving.
  if (!changed) return { profile, changed, payouts: [] };
  return { profile: legend.profile, changed, payouts: swept.payouts };
}

/** Reveals the Legendary weekly quest once all three regular weekly quests are complete. */
export function ensureLegendary(
  profile: PlayerProfile,
  now: Date,
  templates: readonly QuestTemplate[] = QUEST_TEMPLATES,
): { profile: PlayerProfile; unlocked: QuestInstance | null } {
  const w = profile.quests.weekly;
  if (!w || w.legendary || w.quests.length === 0 || !w.quests.every((q) => q.completedAt)) {
    return { profile, unlocked: null };
  }
  const legendary = generateLegendary(w, profile.id, now, templates);
  return {
    profile: { ...profile, quests: { ...profile.quests, weekly: { ...w, legendary, legendaryRevealedAt: null } } },
    unlocked: legendary,
  };
}

/**
 * Applies one gameplay event: refresh, track, reward, unlock, settle.
 * An event id seen before changes nothing.
 */
export function processQuestEvent(
  profile: PlayerProfile,
  event: QuestEvent,
  now: Date,
  templates: readonly QuestTemplate[] = QUEST_TEMPLATES,
): { profile: PlayerProfile; outcome: QuestOutcome } {
  const nowIso = now.toISOString();
  const refreshed = refreshQuests(profile, now, templates);
  let p = refreshed.profile;
  if (p.quests.processedEvents.includes(event.id)) {
    return { profile: p, outcome: { ...EMPTY_QUEST_OUTCOME, payouts: refreshed.payouts } };
  }

  // Track. The Legendary only exists if it was unlocked before this event,
  // so the event that unlocks it never counts towards it.
  const qs = p.quests;
  const daily = qs.daily ? trackQuests(qs.daily.quests, event, nowIso) : null;
  const weekly = qs.weekly ? trackQuests(qs.weekly.quests, event, nowIso) : null;
  const legend = qs.weekly?.legendary ? trackQuests([qs.weekly.legendary], event, nowIso) : null;
  p = {
    ...p,
    quests: {
      ...qs,
      daily: qs.daily && daily ? { ...qs.daily, quests: daily.quests } : qs.daily,
      weekly:
        qs.weekly && weekly
          ? { ...qs.weekly, quests: weekly.quests, legendary: legend ? (legend.quests[0] ?? null) : null }
          : qs.weekly,
      processedEvents: [...qs.processedEvents, event.id].slice(-QUEST_EVENT_MEMORY),
    },
  };
  const justCompleted = [...(daily?.completed ?? []), ...(weekly?.completed ?? []), ...(legend?.completed ?? [])];

  // Reward.
  const paid = payCompleted(p, justCompleted, nowIso);
  p = paid.profile;

  // Unlock.
  const unlock = ensureLegendary(p, now, templates);
  p = unlock.profile;

  // Achievements and exclusive cosmetics driven by quest totals.
  const settled = settleProgress(p, {}, nowIso);
  p = settled.profile;

  const payouts = [...refreshed.payouts, ...paid.payouts];
  return {
    profile: p,
    outcome: {
      completed: paid.paid,
      payouts,
      xp: payouts.reduce((s, x) => s + x.xp, 0),
      coins: payouts.reduce((s, x) => s + x.coins, 0),
      levelUpCoins: payouts.reduce((s, x) => s + x.levelUpCoins, 0),
      legendaryUnlocked: unlock.unlocked,
      newAchievements: settled.achievements,
      newCosmetics: settled.cosmetics,
    },
  };
}

/** Records that the Legendary reveal animation was shown (plays once per Legendary). */
export function markLegendaryRevealed(profile: PlayerProfile, now: Date): PlayerProfile {
  const w = profile.quests.weekly;
  if (!w?.legendary || w.legendaryRevealedAt) return profile;
  return { ...profile, quests: { ...profile.quests, weekly: { ...w, legendaryRevealedAt: now.toISOString() } } };
}

/** Completed / total for the counter on the Quests screen. */
export function completionCount(set: QuestSet | WeeklyQuestSet | null): { done: number; total: number } {
  if (!set) return { done: 0, total: 0 };
  const all = [...set.quests, ...('legendary' in set && set.legendary ? [set.legendary] : [])];
  return { done: all.filter((q) => q.completedAt).length, total: all.length };
}

/**
 * Debug only: completes one active quest as if its objective had been met,
 * then runs the normal reward / unlock / settle path.
 */
export function forceComplete(
  profile: PlayerProfile,
  questId: string,
  now: Date,
  templates: readonly QuestTemplate[] = QUEST_TEMPLATES,
): { profile: PlayerProfile; outcome: QuestOutcome } {
  const nowIso = now.toISOString();
  const target = activeQuests(profile.quests).find((q) => q.id === questId);
  if (!target || target.completedAt) return { profile, outcome: EMPTY_QUEST_OUTCOME };
  const done: QuestInstance = { ...target, progress: target.target, completedAt: nowIso };
  let p: PlayerProfile = { ...profile, quests: mapQuests(profile.quests, (q) => (q.id === questId ? done : q)) };
  const paid = payCompleted(p, [done], nowIso);
  const unlock = ensureLegendary(paid.profile, now, templates);
  const settled = settleProgress(unlock.profile, {}, nowIso);
  p = settled.profile;
  const payouts = paid.payouts;
  return {
    profile: p,
    outcome: {
      completed: paid.paid,
      payouts,
      xp: payouts.reduce((s, x) => s + x.xp, 0),
      coins: payouts.reduce((s, x) => s + x.coins, 0),
      levelUpCoins: payouts.reduce((s, x) => s + x.levelUpCoins, 0),
      legendaryUnlocked: unlock.unlocked,
      newAchievements: settled.achievements,
      newCosmetics: settled.cosmetics,
    },
  };
}
