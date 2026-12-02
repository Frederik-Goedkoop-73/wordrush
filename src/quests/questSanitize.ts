/**
 * Validation/repair of `profile.quests` when a save is loaded. Never invents
 * progress or rewards: malformed quests are dropped (the set is regenerated
 * for the current period on the next refresh), valid ones are kept as is.
 */
import { QUEST_EVENT_MEMORY, QUEST_HISTORY_LIMIT } from '../config/questConfig';
import type { GameMode } from '../engine/types';
import type {
  QuestInstance,
  QuestObjective,
  QuestPeriod,
  QuestRarity,
  QuestRewardRecord,
  QuestSet,
  QuestState,
  WeeklyQuestSet,
} from '../types/quests';
import { isPeriodKey } from './questClock';
import { emptyQuestState } from './questService';

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const nat = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : null;
const isoOrNull = (v: unknown): string | null => (typeof v === 'string' ? v : null);

const RARITIES: readonly QuestRarity[] = ['common', 'hard', 'legendary'];
const MODES: readonly GameMode[] = ['classic', 'blitz', 'zen'];
const OBJECTIVES = new Set([
  'words_found',
  'long_words',
  'rounds_played',
  'total_score',
  'coins_earned',
  'round_score',
  'round_words',
  'combo',
]);

function objective(v: unknown): QuestObjective | null {
  if (!isObj(v) || typeof v.type !== 'string' || !OBJECTIVES.has(v.type)) return null;
  const mode = MODES.includes(v.mode as GameMode) ? (v.mode as GameMode) : undefined;
  if (v.type === 'long_words') {
    const minLength = nat(v.minLength);
    if (!minLength) return null;
    return mode ? { type: 'long_words', minLength, mode } : { type: 'long_words', minLength };
  }
  const type = v.type as Exclude<QuestObjective['type'], 'long_words'>;
  return mode ? { type, mode } : { type };
}

function quest(v: unknown, period: QuestPeriod): QuestInstance | null {
  if (!isObj(v)) return null;
  const o = objective(v.objective);
  const target = nat(v.target);
  const rarity = v.rarity as QuestRarity;
  if (!o || !target || typeof v.id !== 'string' || typeof v.templateId !== 'string') return null;
  if (!RARITIES.includes(rarity)) return null;
  if (period === 'daily' && rarity === 'legendary') return null; // never in the daily pool
  const completedAt = isoOrNull(v.completedAt);
  const progress = Math.min(target, nat(v.progress) ?? 0);
  return {
    id: v.id,
    templateId: v.templateId,
    period,
    rarity,
    slot: typeof v.slot === 'string' ? v.slot : '0',
    title: typeof v.title === 'string' ? v.title : 'Quest',
    objectiveText: typeof v.objectiveText === 'string' ? v.objectiveText : '',
    objective: o,
    target,
    // A completed quest is complete; an incomplete one cannot claim full progress.
    progress: completedAt ? target : Math.min(progress, target - 1),
    rewardXp: nat(v.rewardXp) ?? 0,
    rewardCoins: nat(v.rewardCoins) ?? 0,
    assignedAt: typeof v.assignedAt === 'string' ? v.assignedAt : '',
    completedAt,
    rewardedAt: completedAt ? isoOrNull(v.rewardedAt) : null,
  };
}

function regularQuests(v: unknown, period: QuestPeriod): QuestInstance[] | null {
  if (!Array.isArray(v)) return null;
  const qs = v.map((x) => quest(x, period));
  // A set is exactly three regular quests; anything else is regenerated.
  if (qs.length !== 3 || qs.some((q) => !q || q.rarity === 'legendary')) return null;
  return qs as QuestInstance[];
}

function questSet(v: unknown, period: 'daily'): QuestSet | null;
function questSet(v: unknown, period: 'weekly'): WeeklyQuestSet | null;
function questSet(v: unknown, period: QuestPeriod): QuestSet | WeeklyQuestSet | null {
  if (!isObj(v) || !isPeriodKey(v.periodKey)) return null;
  const quests = regularQuests(v.quests, period);
  if (!quests) return null;
  const base: QuestSet = {
    periodKey: v.periodKey,
    generatedAt: typeof v.generatedAt === 'string' ? v.generatedAt : '',
    quests,
  };
  if (period === 'daily') return base;
  const legend = quest(v.legendary, 'weekly');
  const legendary = legend && legend.rarity === 'legendary' ? legend : null;
  return { ...base, legendary, legendaryRevealedAt: legendary ? isoOrNull(v.legendaryRevealedAt) : null };
}

function record(v: unknown): QuestRewardRecord | null {
  if (!isObj(v) || typeof v.questId !== 'string') return null;
  return {
    questId: v.questId,
    templateId: typeof v.templateId === 'string' ? v.templateId : '',
    rarity: RARITIES.includes(v.rarity as QuestRarity) ? (v.rarity as QuestRarity) : 'common',
    xp: nat(v.xp) ?? 0,
    coins: nat(v.coins) ?? 0,
    at: typeof v.at === 'string' ? v.at : '',
  };
}

export function sanitizeQuestState(v: unknown, issues: string[] = []): QuestState {
  const def = emptyQuestState();
  if (v === undefined) return def;
  if (!isObj(v)) {
    issues.push('repaired profile.quests');
    return def;
  }
  const daily = v.daily == null ? null : questSet(v.daily, 'daily');
  if (v.daily != null && !daily) issues.push('dropped malformed daily quests (regenerated)');
  const weekly = v.weekly == null ? null : questSet(v.weekly, 'weekly');
  if (v.weekly != null && !weekly) issues.push('dropped malformed weekly quests (regenerated)');

  const st = isObj(v.stats) ? v.stats : {};
  const stats = Object.fromEntries(
    Object.entries(def.stats).map(([k, d]) => [k, nat(st[k]) ?? d]),
  ) as unknown as QuestState['stats'];

  const rewardHistory = (Array.isArray(v.rewardHistory) ? v.rewardHistory : [])
    .map(record)
    .filter((r): r is QuestRewardRecord => r !== null)
    .slice(-QUEST_HISTORY_LIMIT);

  // A quest the ledger says was paid stays paid, even if its own flag was lost.
  const paidIds = new Set(rewardHistory.map((r) => r.questId));
  const markPaid = (q: QuestInstance): QuestInstance =>
    q.completedAt && !q.rewardedAt && paidIds.has(q.id) ? { ...q, rewardedAt: q.completedAt } : q;

  return {
    daily: daily ? { ...daily, quests: daily.quests.map(markPaid) } : null,
    weekly: weekly
      ? { ...weekly, quests: weekly.quests.map(markPaid), legendary: weekly.legendary && markPaid(weekly.legendary) }
      : null,
    stats,
    rewardHistory,
    processedEvents: (Array.isArray(v.processedEvents) ? v.processedEvents : [])
      .filter((x): x is string => typeof x === 'string')
      .slice(-QUEST_EVENT_MEMORY),
  };
}
