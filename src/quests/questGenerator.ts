/**
 * Builds quest sets from templates. Deterministic: the same player, period
 * and period key always produce the same quests, so regenerating (crash,
 * reinstall of a backup, clock games) can never yield a different or extra
 * set. No two quests in a set share an objective (type + mode).
 */
import { QUEST_REWARDS, QUEST_SLOTS, QUEST_TEMPLATES } from '../config/questConfig';
import { createRng, type Rng } from '../engine/seededRandom';
import type {
  QuestInstance,
  QuestObjective,
  QuestPeriod,
  QuestRarity,
  QuestSet,
  QuestTemplate,
  WeeklyQuestSet,
} from '../types/quests';
import { formatNumber } from '../utils/formatting';

/** Two quests are "identical objectives" when type and mode match (length thresholds do not matter). */
export function objectiveKey(o: QuestObjective): string {
  return `${o.type}:${o.mode ?? 'any'}`;
}

export function targetsFor(t: QuestTemplate, period: QuestPeriod, rarity: QuestRarity): readonly number[] {
  if (period === 'daily') {
    if (rarity === 'legendary') return []; // Legendary never exists in the daily pool.
    return t.targets.daily?.[rarity] ?? [];
  }
  return t.targets.weekly?.[rarity] ?? [];
}

export function rewardFor(period: QuestPeriod, rarity: QuestRarity): { xp: number; coins: number } {
  if (period === 'daily') {
    if (rarity === 'legendary') throw new Error('legendary quests are weekly only');
    return QUEST_REWARDS.daily[rarity];
  }
  return QUEST_REWARDS.weekly[rarity];
}

/** Templates eligible for a period/rarity slot. */
export function poolFor(
  period: QuestPeriod,
  rarity: QuestRarity,
  templates: readonly QuestTemplate[] = QUEST_TEMPLATES,
): QuestTemplate[] {
  return templates.filter((t) => targetsFor(t, period, rarity).length > 0);
}

function weightedPick(rng: Rng, items: readonly QuestTemplate[]): QuestTemplate | undefined {
  const total = items.reduce((s, t) => s + Math.max(0, t.weight ?? 1), 0);
  if (total <= 0) return items[0];
  let r = rng.next() * total;
  for (const t of items) {
    r -= Math.max(0, t.weight ?? 1);
    if (r < 0) return t;
  }
  return items[items.length - 1];
}

function seedFor(playerId: string, period: QuestPeriod, key: string, part: string): string {
  return `quests|${playerId}|${period}|${key}|${part}`;
}

function instantiate(
  t: QuestTemplate,
  period: QuestPeriod,
  rarity: QuestRarity,
  periodKey: string,
  slot: string,
  rng: Rng,
  nowIso: string,
): QuestInstance {
  const targets = targetsFor(t, period, rarity);
  const target = targets[rng.int(targets.length)] as number;
  const reward = rewardFor(period, rarity);
  return {
    id: `${period}:${periodKey}:${slot}`,
    templateId: t.id,
    period,
    rarity,
    slot,
    title: t.title,
    objectiveText: t.text.replace('{n}', formatNumber(target)),
    objective: { ...t.objective },
    target,
    progress: 0,
    rewardXp: reward.xp,
    rewardCoins: reward.coins,
    assignedAt: nowIso,
    completedAt: null,
    rewardedAt: null,
  };
}

/**
 * Pick one template for a slot. Excludes objectives already in the set
 * (hard rule) and prefers templates not used in the previous period (soft).
 */
function pickTemplate(
  rng: Rng,
  pool: readonly QuestTemplate[],
  usedKeys: ReadonlySet<string>,
  avoidIds: ReadonlySet<string>,
): QuestTemplate | undefined {
  const allowed = pool.filter((t) => !usedKeys.has(objectiveKey(t.objective)));
  const fresh = allowed.filter((t) => !avoidIds.has(t.id));
  return weightedPick(rng, fresh.length ? fresh : allowed);
}

export interface GenerateOptions {
  playerId: string;
  period: QuestPeriod;
  periodKey: string;
  now: Date;
  /** Template ids used in the previous set (softly avoided for variety). */
  previousTemplateIds?: readonly string[];
  templates?: readonly QuestTemplate[];
}

/** Three regular quests (Common, Common, Hard) with distinct objectives. */
export function generateQuestSet(opts: GenerateOptions): QuestSet {
  const templates = opts.templates ?? QUEST_TEMPLATES;
  const rng = createRng(seedFor(opts.playerId, opts.period, opts.periodKey, 'regular'));
  const nowIso = opts.now.toISOString();
  const used = new Set<string>();
  const avoid = new Set(opts.previousTemplateIds ?? []);
  // Fill the scarcer Hard slot first so it can never be starved by the commons.
  const slots = QUEST_SLOTS[opts.period].map((rarity, index) => ({ rarity, index }));
  const order = [...slots].sort(
    (a, b) => poolFor(opts.period, a.rarity, templates).length - poolFor(opts.period, b.rarity, templates).length,
  );
  const quests: QuestInstance[] = new Array(slots.length);
  for (const { rarity, index } of order) {
    const t = pickTemplate(rng, poolFor(opts.period, rarity, templates), used, avoid);
    if (!t) throw new Error(`quest config: no template left for ${opts.period} ${rarity}`);
    used.add(objectiveKey(t.objective));
    quests[index] = instantiate(t, opts.period, rarity, opts.periodKey, String(index), rng, nowIso);
  }
  return { periodKey: opts.periodKey, generatedAt: nowIso, quests };
}

export function generateWeeklySet(opts: Omit<GenerateOptions, 'period'>): WeeklyQuestSet {
  return { ...generateQuestSet({ ...opts, period: 'weekly' }), legendary: null, legendaryRevealedAt: null };
}

/**
 * The Legendary weekly quest, created at the moment it unlocks (progress 0
 * from then on). Its objective differs from the three regular weekly ones.
 */
export function generateLegendary(
  set: WeeklyQuestSet,
  playerId: string,
  now: Date,
  templates: readonly QuestTemplate[] = QUEST_TEMPLATES,
): QuestInstance {
  const rng = createRng(seedFor(playerId, 'weekly', set.periodKey, 'legendary'));
  const used = new Set(set.quests.map((q) => objectiveKey(q.objective)));
  const t = pickTemplate(rng, poolFor('weekly', 'legendary', templates), used, new Set());
  if (!t) throw new Error('quest config: no legendary template available');
  return instantiate(t, 'weekly', 'legendary', set.periodKey, 'L', rng, now.toISOString());
}
