/**
 * Economy simulation using the real game code end to end:
 *   real board generator + dictionary -> real game engine (submitPath, combos,
 *   scoring, coins) -> real summarizeSession -> real rewardEngine.applyRound
 *   (upgrades, fractional carry, level-up coins, achievements, unlocks) ->
 *   real quest service (daily/weekly generation on a simulated calendar,
 *   tracking, fixed rewards, Legendary unlock) -> real shop/upgrade engines
 *   for purchases.
 *
 * Only the *player* is modelled: which of the board's common words they find
 * and when, how many rounds they play per day, and that they follow quests
 * (a quest that needs Blitz or Zen makes them play that mode). Skill profiles
 * are assumptions (no play telemetry exists yet); see docs/GAME_BALANCE.md.
 *
 * Run: npm run economy:simulate -- [rounds=3000] [playersPerCell=3]
 * Writes docs/ECONOMY_SIMULATION.md and prints the same tables.
 */
import { writeFileSync } from 'node:fs';
import { ACHIEVEMENTS } from '../src/config/achievementConfig';
import { COSMETICS } from '../src/config/cosmeticConfig';
import { UPGRADE_ORDER, UPGRADE_PRICES } from '../src/config/upgradeConfig';
import { XP_CURVE } from '../src/config/progressionConfig';
import { generateBoard } from '../src/engine/boardGenerator';
import { advanceClock, createSession, startSession, submitPath, summarizeSession } from '../src/engine/gameEngine';
import { createRng } from '../src/engine/seededRandom';
import { Dictionary } from '../src/dictionary/dictionaryService';
import { COMMON_WORDS, EXTENDED_WORDS } from '../src/dictionary/generated/wordData';
import { applyRound } from '../src/progression/rewardEngine';
import { canPurchase, purchaseItem } from '../src/progression/shopEngine';
import { buyUpgrade, nextTierPrice, upgradeTier } from '../src/progression/upgradeEngine';
import { levelForXp, totalXpForLevel } from '../src/progression/xpEngine';
import { activeQuests, processQuestEvent } from '../src/quests/questService';
import { roundEvent } from '../src/quests/questTracker';
import { createDefaultProfile } from '../src/services/migrationService';
import type { GameMode } from '../src/engine/types';
import type { PlayerProfile } from '../src/types/player';
import type { CosmeticDefinition, UpgradeKind } from '../src/types/progression';

const ROUNDS = Number(process.argv[2] ?? 3000);
const PLAYERS = Number(process.argv[3] ?? 3);
/** Round length per mode; Zen is untimed, modelled as a 2-minute sitting. */
const MODE_MS: Record<GameMode, number> = { classic: 90_000, blitz: 30_000, zen: 120_000 };
/** Simulated calendar starts on a Monday (weekly reset day). */
const START = { y: 2026, m: 10, d: 30 }; // 2026-11-30 (months 0-based)
/** Classic round + results screen + restart, for converting rounds to play time. */
const MINUTES_PER_ROUND = 2;

interface Skill {
  id: string;
  label: string;
  /** Chance to find a 3-letter common word on the board. */
  p3: number;
  /** Chance multiplier per extra letter. */
  decay: number;
  /** Words a player can physically enter in 90 s. */
  maxWords: number;
  /** Rounds played per day (drives quest resets). */
  roundsPerDay: number;
}

const SKILLS: Skill[] = [
  { id: 'casual', label: 'Casual', p3: 0.25, decay: 0.6, maxWords: 14, roundsPerDay: 4 },
  { id: 'regular', label: 'Regular', p3: 0.4, decay: 0.72, maxWords: 24, roundsPerDay: 8 },
  { id: 'expert', label: 'Expert', p3: 0.62, decay: 0.82, maxWords: 40, roundsPerDay: 12 },
];

type Strategy = 'upgrades' | 'cosmetics' | 'mixed';
const STRATEGIES: { id: Strategy; label: string }[] = [
  { id: 'upgrades', label: 'Upgrades first' },
  { id: 'cosmetics', label: 'Cosmetics first' },
  { id: 'mixed', label: 'Mixed (cheapest next)' },
];

const dict = new Dictionary(COMMON_WORDS.split('\n'), EXTENDED_WORDS.split('\n'));
dict.warmUp();

const PURCHASABLE = COSMETICS.filter((c) => c.unlock.type === 'purchase');
const price = (c: CosmeticDefinition) => (c.unlock.type === 'purchase' ? c.unlock.price : 0);

/** Play one round through the real engine. Shorter rounds cap words proportionally. */
function playRound(skill: Skill, seed: string, rng: () => number, id: string, mode: GameMode = 'classic') {
  const roundMs = MODE_MS[mode];
  const g = generateBoard(seed, dict);
  const candidates = [...g.solution.entries()].filter(([w]) => dict.tierOf(w) === 'common');
  const found = candidates.filter(([w]) => rng() < skill.p3 * Math.pow(skill.decay, w.length - 3));
  // Shuffle, cap by typing speed, assign increasing times within the round.
  for (let i = found.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [found[i], found[j]] = [found[j]!, found[i]!];
  }
  const picked = found.slice(0, Math.max(1, Math.round((skill.maxWords * roundMs) / MODE_MS.classic)));
  const times = picked.map(() => 1000 + rng() * (roundMs - 2000)).sort((a, b) => a - b);
  let s = startSession(createSession({ id, mode, board: g.board, solution: g.solution }));
  picked.forEach(([, path], i) => {
    s = advanceClock(s, (times[i] as number) - s.elapsedMs);
    s = submitPath(s, path, dict).session;
  });
  s = advanceClock(s, roundMs - s.elapsedMs);
  return summarizeSession(s, dict);
}

/** Local date/time of round r (1-based) on the simulated calendar. */
function roundTime(skill: Skill, r: number): Date {
  const day = Math.floor((r - 1) / skill.roundsPerDay);
  const slot = (r - 1) % skill.roundsPerDay;
  // Spread the day's rounds between 08:00 and 22:00.
  const minutes = 8 * 60 + Math.floor((slot * 14 * 60) / skill.roundsPerDay);
  return new Date(START.y, START.m, START.d + day, Math.floor(minutes / 60), minutes % 60);
}

/** A quest-following player plays the mode an unfinished quest asks for. */
function chooseMode(p: PlayerProfile): GameMode {
  for (const q of activeQuests(p.quests)) if (!q.completedAt && q.objective.mode) return q.objective.mode;
  return 'classic';
}

function cheapestEligibleCosmetic(p: PlayerProfile): CosmeticDefinition | undefined {
  return PURCHASABLE.filter((c) => {
    const e = canPurchase(p, c.id);
    return e === null || e === 'insufficient_coins';
  }).sort((a, b) => price(a) - price(b))[0];
}

function cheapestUpgrade(p: PlayerProfile): { kind: UpgradeKind; price: number } | undefined {
  return UPGRADE_ORDER.map((kind) => ({ kind, price: nextTierPrice(upgradeTier(p, kind)) }))
    .filter((x): x is { kind: UpgradeKind; price: number } => x.price !== null)
    .sort((a, b) => a.price - b.price || (a.kind === 'coinBoost' ? -1 : 1))[0];
}

/** Spend coins according to the strategy; returns the profile after all affordable purchases. */
function shop(p: PlayerProfile, strategy: Strategy): PlayerProfile {
  for (let guard = 0; guard < 50; guard++) {
    const cos = cheapestEligibleCosmetic(p);
    const up = cheapestUpgrade(p);
    let target: { type: 'cos'; c: CosmeticDefinition } | { type: 'up'; kind: UpgradeKind } | undefined;
    if (strategy === 'upgrades') target = up ? { type: 'up', kind: up.kind } : cos && { type: 'cos', c: cos };
    else if (strategy === 'cosmetics') target = cos ? { type: 'cos', c: cos } : up && { type: 'up', kind: up.kind };
    else if (cos && up) target = price(cos) <= up.price ? { type: 'cos', c: cos } : { type: 'up', kind: up.kind };
    else target = cos ? { type: 'cos', c: cos } : up && { type: 'up', kind: up.kind };
    if (!target) return p;
    if (target.type === 'cos') {
      const r = purchaseItem(p, target.c.id);
      if (!r.ok) return p; // saving up
      p = r.profile;
    } else {
      const r = buyUpgrade(p, target.kind);
      if (!r.ok) return p;
      p = r.profile;
    }
  }
  return p;
}

interface Milestones {
  level: Record<number, number | null>;
  firstUpgrade: number | null;
  upgradesHalf: number | null;
  upgradesMax: number | null;
  firstCosmeticBought: number | null;
  allPurchasable: number | null;
  allCosmetics: number | null;
  coinsAt: Record<number, number>;
  levelAt: Record<number, number>;
  ownedAt: Record<number, number>;
  achievements: number;
  missingAchievements: string[];
  missingCosmetics: string[];
}

const LEVELS = [5, 10, 20, 30, 50, 75];
const CHECKPOINTS = [50, 100, 250, 500, 1000, 1500, 3000].filter((c) => c <= ROUNDS);

function simulate(skill: Skill, strategy: Strategy, playerIdx: number, withQuests = true) {
  const r0 = createRng(`sim-${skill.id}-${playerIdx}-player`);
  const rng = () => r0.next();
  let p: PlayerProfile = {
    ...createDefaultProfile(new Date('2026-12-01T00:00:00Z')),
    id: `sim-${skill.id}-${playerIdx}`,
  };
  const m: Milestones = {
    level: Object.fromEntries(LEVELS.map((l) => [l, null])),
    firstUpgrade: null,
    upgradesHalf: null,
    upgradesMax: null,
    firstCosmeticBought: null,
    allPurchasable: null,
    allCosmetics: null,
    coinsAt: {},
    levelAt: {},
    ownedAt: {},
    achievements: 0,
    missingAchievements: [],
    missingCosmetics: [],
  };
  const earn = {
    words: 0,
    score: 0,
    xpBase: 0,
    coinsBase: 0,
    xpPaid: 0,
    coinsWords: 0,
    coinsLevel: 0,
    coinsAch: 0,
    questXp: 0,
    questCoins: 0,
    questLevelCoins: 0,
    nonClassic: 0,
  };
  const ownedPurchasable = () => PURCHASABLE.filter((c) => p.unlockedItems.includes(c.id)).length;
  for (let r = 1; r <= ROUNDS; r++) {
    const now = roundTime(skill, r);
    const mode = withQuests ? chooseMode(p) : 'classic';
    if (mode !== 'classic') earn.nonClassic++;
    // Same board sequence for every strategy of a given player: fair comparison.
    const summary = playRound(skill, `sim-${skill.id}-${playerIdx}-${r}`, rng, `round-${r}`, mode);
    const res = applyRound(p, summary, now.toISOString());
    p = res.profile;
    if (withQuests) {
      const q = processQuestEvent(p, roundEvent(summary), now);
      p = q.profile;
      earn.questXp += q.outcome.xp;
      earn.questCoins += q.outcome.coins;
      earn.questLevelCoins += q.outcome.levelUpCoins;
      earn.coinsAch += q.outcome.newAchievements.reduce((sum, a) => sum + a.rewardCoins, 0);
    }
    earn.words += summary.wordsFound;
    earn.score += summary.score;
    earn.xpBase += res.rewards.xpBase;
    earn.coinsBase += res.rewards.coinsBase;
    earn.xpPaid += res.rewards.xpEarned;
    earn.coinsWords += res.rewards.coinsFromWords;
    earn.coinsLevel += res.rewards.coinsFromLevelUps;
    earn.coinsAch += res.rewards.coinsFromAchievements;
    const before = ownedPurchasable();
    p = shop(p, strategy);
    if (m.firstCosmeticBought === null && ownedPurchasable() > before) m.firstCosmeticBought = r;
    const lvl = levelForXp(p.xp);
    for (const l of LEVELS) if (m.level[l] === null && lvl >= l) m.level[l] = r;
    const tiers = UPGRADE_ORDER.map((k) => upgradeTier(p, k));
    if (m.firstUpgrade === null && tiers.some((t) => t > 0)) m.firstUpgrade = r;
    if (m.upgradesHalf === null && tiers.every((t) => t >= 5)) m.upgradesHalf = r;
    if (m.upgradesMax === null && tiers.every((t) => t >= 10)) m.upgradesMax = r;
    if (m.allPurchasable === null && ownedPurchasable() === PURCHASABLE.length) m.allPurchasable = r;
    if (m.allCosmetics === null && COSMETICS.every((c) => p.unlockedItems.includes(c.id))) m.allCosmetics = r;
    if (CHECKPOINTS.includes(r)) {
      m.coinsAt[r] = p.coins;
      m.levelAt[r] = lvl;
      m.ownedAt[r] = p.unlockedItems.length;
    }
  }
  m.achievements = Object.keys(p.achievements).length;
  m.missingAchievements = ACHIEVEMENTS.filter((a) => !p.achievements[a.id]).map((a) => a.id);
  m.missingCosmetics = COSMETICS.filter((c) => !p.unlockedItems.includes(c.id)).map((c) => c.id);
  const days = Math.ceil(ROUNDS / skill.roundsPerDay);
  const weeks = Math.ceil(days / 7);
  return { m, earn, quests: p.quests.stats, days, weeks, finalXp: p.xp };
}

// ---------------------------------------------------------------- reporting

const median = (xs: (number | null)[]): number | null => {
  if (xs.some((x) => x === null)) return null; // not reached by every simulated player
  const s = (xs as number[]).slice().sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] as number;
};
const fmt = (x: number | null) => (x === null ? `> ${ROUNDS}` : String(x));
const hours = (x: number | null) => (x === null ? '–' : `${((x * MINUTES_PER_ROUND) / 60).toFixed(1)} h`);
const pct = (a: number, b: number) => (b > 0 ? `${Math.round((100 * a) / b)}%` : '–');

const out: string[] = [];
const log = (s = '') => {
  out.push(s);
  console.log(s);
};

const t0 = performance.now();
log('# Economy simulation');
log();
log(
  `Generated by \`npm run economy:simulate -- ${ROUNDS} ${PLAYERS}\` on ${new Date().toISOString().slice(0, 10)}. ` +
    `${ROUNDS} rounds per simulated player, ${PLAYERS} players per skill × strategy (median shown). ` +
    `Rounds per day: ${SKILLS.map((k) => `${k.label} ${k.roundsPerDay}`).join(', ')}; the calendar starts on Monday 2026-11-30, so daily and weekly quests reset on simulated dates. ` +
    `Players follow quests: a quest that needs Blitz or Zen is played in that mode, otherwise Classic. ` +
    `Upgrade prices: ${UPGRADE_PRICES.join(', ')}. XP curve: ${XP_CURVE.flatXp} XP for levels 1–${XP_CURVE.flatUntilLevel}, then ${XP_CURVE.base} + ${XP_CURVE.quadratic} × (L − ${XP_CURVE.flatUntilLevel})². ` +
    `Time assumes ${MINUTES_PER_ROUND} min per round (90 s play + results).`,
);
log();
log(
  'Cumulative XP to reach a level: ' +
    LEVELS.map((l) => `L${l} = ${totalXpForLevel(l).toLocaleString('en-US')}`).join(', ') +
    '.',
);

const results: Record<string, ReturnType<typeof simulate>[]> = {};
for (const skill of SKILLS)
  for (const st of STRATEGIES)
    results[`${skill.id}/${st.id}`] = Array.from({ length: PLAYERS }, (_, i) => simulate(skill, st.id, i));
// Baseline without quests (mixed strategy, Classic only) to measure the quest effect.
const baseline: Record<string, ReturnType<typeof simulate>[]> = {};
for (const skill of SKILLS)
  baseline[skill.id] = Array.from({ length: PLAYERS }, (_, i) => simulate(skill, 'mixed', i, false));

log();
log('## Earnings per round (before upgrades)');
log();
log('| Player | Words | Score | Base XP | Base word coins | Level-up coins* | Achievement coins* |');
log('|---|---|---|---|---|---|---|');
for (const skill of SKILLS) {
  const runs = results[`${skill.id}/upgrades`]!;
  const n = runs.length * ROUNDS;
  const sum = (k: keyof (typeof runs)[0]['earn']) => runs.reduce((a, r) => a + r.earn[k], 0) / n;
  log(
    `| ${skill.label} | ${sum('words').toFixed(1)} | ${Math.round(sum('score'))} | ${sum('xpBase').toFixed(0)} | ${sum('coinsBase').toFixed(1)} | ${sum('coinsLevel').toFixed(1)} | ${sum('coinsAch').toFixed(1)} |`,
  );
}
log();
log(`\\* averaged over all ${ROUNDS} rounds (upgrades-first strategy); these fixed bonuses are front-loaded.`);

log();
log('## Quests (mixed strategy, median player)');
log();
log(
  '| Player | Days | Daily quests done | Weekly regular done | Legendary done (per week) | Quest XP / day | Quest coins / day | Quest share of XP | Quest share of coins | Non-Classic rounds |',
);
log('|---|---|---|---|---|---|---|---|---|---|');
for (const skill of SKILLS) {
  const runs = results[`${skill.id}/mixed`]!;
  const mid = runs.slice().sort((a, b) => a.quests.completed - b.quests.completed)[Math.floor(runs.length / 2)]!;
  const e = mid.earn;
  const allCoins = e.coinsWords + e.coinsLevel + e.coinsAch + e.questCoins + e.questLevelCoins;
  log(
    `| ${skill.label} | ${mid.days} | ${mid.quests.dailyCompleted}/${mid.days * 3} (${pct(mid.quests.dailyCompleted, mid.days * 3)}) | ` +
      `${mid.quests.weeklyCompleted}/${mid.weeks * 3} (${pct(mid.quests.weeklyCompleted, mid.weeks * 3)}) | ` +
      `${mid.quests.legendaryCompleted}/${mid.weeks} (${pct(mid.quests.legendaryCompleted, mid.weeks)}) | ` +
      `${Math.round(e.questXp / mid.days)} | ${Math.round(e.questCoins / mid.days)} | ${pct(e.questXp, mid.finalXp)} | ${pct(e.questCoins, allCoins)} | ${pct(e.nonClassic, ROUNDS)} |`,
  );
}
log();
log('Quest coins exclude level-up coins reached through quest XP (counted as level-up coins).');

log();
log('## Effect of quests on progression (mixed strategy, median rounds to level)');
log();
log(`| Player | ${LEVELS.map((l) => `L${l} without → with quests`).join(' | ')} |`);
log(`|---|${LEVELS.map(() => '---').join('|')}|`);
for (const skill of SKILLS) {
  const withQ = results[`${skill.id}/mixed`]!;
  const without = baseline[skill.id]!;
  log(
    `| ${skill.label} | ${LEVELS.map((l) => {
      const a = median(without.map((r) => r.m.level[l] ?? null));
      const b = median(withQ.map((r) => r.m.level[l] ?? null));
      const days = (x: number | null) => (x === null ? '' : ` (${Math.ceil(x / skill.roundsPerDay)} d)`);
      return `${fmt(a)} → ${fmt(b)}${days(b)}`;
    }).join(' | ')} |`,
  );
}

log();
log('## Rounds to reach a level (median)');
log();
log(`| Player | Strategy | ${LEVELS.map((l) => `L${l}`).join(' | ')} |`);
log(`|---|---|${LEVELS.map(() => '---').join('|')}|`);
for (const skill of SKILLS)
  for (const st of STRATEGIES) {
    const runs = results[`${skill.id}/${st.id}`]!;
    log(
      `| ${skill.label} | ${st.label} | ${LEVELS.map((l) => {
        const v = median(runs.map((r) => r.m.level[l] ?? null));
        return `${fmt(v)} (${hours(v)})`;
      }).join(' | ')} |`,
    );
  }

log();
log('## Rounds to purchase milestones (median)');
log();
log(
  '| Player | Strategy | First upgrade | Both tier 5 | Both maxed | First cosmetic bought | All purchasable cosmetics | All cosmetics incl. level/achievement |',
);
log('|---|---|---|---|---|---|---|---|');
for (const skill of SKILLS)
  for (const st of STRATEGIES) {
    const runs = results[`${skill.id}/${st.id}`]!;
    const col = (f: (m: Milestones) => number | null) => fmt(median(runs.map((r) => f(r.m))));
    log(
      `| ${skill.label} | ${st.label} | ${col((m) => m.firstUpgrade)} | ${col((m) => m.upgradesHalf)} | ${col((m) => m.upgradesMax)} | ${col((m) => m.firstCosmeticBought)} | ${col((m) => m.allPurchasable)} | ${col((m) => m.allCosmetics)} |`,
    );
  }

log();
log('## Unspent coins and level at checkpoints (median, inflation check)');
log();
log(`| Player | Strategy | ${CHECKPOINTS.map((c) => `R${c}`).join(' | ')} |`);
log(`|---|---|${CHECKPOINTS.map(() => '---').join('|')}|`);
for (const skill of SKILLS)
  for (const st of STRATEGIES) {
    const runs = results[`${skill.id}/${st.id}`]!;
    log(
      `| ${skill.label} | ${st.label} | ${CHECKPOINTS.map((c) => {
        const coins = median(runs.map((r) => r.m.coinsAt[c] ?? 0));
        const lvl = median(runs.map((r) => r.m.levelAt[c] ?? 0));
        return `${coins} c · L${lvl}`;
      }).join(' | ')} |`,
    );
  }

log();
log(
  `Achievements unlocked after ${ROUNDS} rounds (median): ` +
    SKILLS.map((s) => `${s.label} ${median(results[`${s.id}/mixed`]!.map((r) => r.m.achievements))}`).join(', ') +
    '.',
);
log();
log('Still locked after the full run (first simulated player, mixed strategy):');
log();
for (const s of SKILLS) {
  const m0 = results[`${s.id}/mixed`]![0]!.m;
  log(
    `- ${s.label}: achievements ${m0.missingAchievements.join(', ') || 'none'}; cosmetics ${m0.missingCosmetics.join(', ') || 'none'}`,
  );
}
log();
log(
  `Simulated ${(SKILLS.length * STRATEGIES.length * PLAYERS + SKILLS.length * PLAYERS) * ROUNDS} rounds in ${((performance.now() - t0) / 1000).toFixed(0)} s.`,
);

writeFileSync(new URL('../docs/ECONOMY_SIMULATION.md', import.meta.url), out.join('\n') + '\n');
