/**
 * Save-data versioning: default creation, step-wise migrations, a
 * validation/repair pass that never discards valid progress, and a
 * retroactive unlock pass (achievements/cosmetics already earned).
 *
 * Adding a schema version:
 *   1. bump SCHEMA_VERSION in src/types/player.ts
 *   2. add MIGRATIONS[oldVersion] = (data, now) => newShape
 *      (migrations are frozen history: never import live config values
 *      that might change later; copy the numbers they depend on)
 *   3. extend sanitize() for new fields (always with a default)
 *   4. add a fixture test in tests/persistence/migration.test.ts
 *
 * See docs/DATA_MODEL.md for the v1 -> v2, v2 -> v3 and v3 -> v4 mapping rules.
 */
import { DEFAULT_COSMETIC_IDS, DEFAULT_EQUIPPED, findCosmetic } from '../config/cosmeticConfig';
import type { GameMode } from '../engine/types';
import { settleProgress } from '../progression/rewardEngine';
import { clampTier } from '../progression/upgradeEngine';
import { totalXpForLevel, xpToNextLevel } from '../progression/xpEngine';
import { sanitizeQuestState } from '../quests/questSanitize';
import { emptyQuestState } from '../quests/questService';
import { SCHEMA_VERSION, type MigrationNote, type PlayerProfile, type SaveData, type Settings } from '../types/player';
import type { CosmeticKind } from '../types/progression';

type Json = Record<string, unknown>;

export const DEFAULT_SETTINGS: Settings = {
  haptics: true,
  sound: true,
  music: true,
  musicVolume: 1,
  sfxVolume: 1,
  reducedMotion: 'system',
};

const MODES: readonly GameMode[] = ['classic', 'blitz', 'zen'];

function newProfileId(): string {
  return `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createDefaultProfile(now: Date): PlayerProfile {
  return {
    id: newProfileId(),
    createdAt: now.toISOString(),
    xp: 0,
    coins: 0,
    stats: {
      totalWordsFound: 0,
      totalGamesPlayed: 0,
      totalPlayTimeMs: 0,
      longestWord: '',
      bestCombo: 0,
      bestScores: { classic: 0, blitz: 0, zen: 0 },
      gamesByMode: { classic: 0, blitz: 0, zen: 0 },
    },
    achievements: {},
    unlockedItems: [...DEFAULT_COSMETIC_IDS],
    equipped: { ...DEFAULT_EQUIPPED },
    upgrades: { xpBoost: 0, coinBoost: 0 },
    rewardCarry: { xp: 0, coins: 0 },
    processedRounds: [],
    quests: emptyQuestState(),
    migrationLog: [],
  };
}

export function createDefaultSave(now: Date): SaveData {
  return {
    schemaVersion: SCHEMA_VERSION,
    updatedAt: now.toISOString(),
    profile: createDefaultProfile(now),
    settings: { ...DEFAULT_SETTINGS },
  };
}

// ------------------------------------------------------------ frozen history

/** v1 level curve (0.1.0): level n -> n+1 needs 200 + 75 * (n - 1) XP, cap 99. */
export const V1_CURVE = { base: 200, step: 75, maxLevel: 99 } as const;

export function v1TotalXpForLevel(level: number): number {
  const n = level - 1;
  return n * V1_CURVE.base + (V1_CURVE.step * n * (n - 1)) / 2;
}

/** Level and 0..1 progress under the v1 curve. */
export function v1LevelInfo(xp: number): { level: number; progress: number } {
  let level = 1;
  while (level < V1_CURVE.maxLevel && xp >= v1TotalXpForLevel(level + 1)) level++;
  if (level >= V1_CURVE.maxLevel) return { level: V1_CURVE.maxLevel, progress: 0 };
  const need = V1_CURVE.base + V1_CURVE.step * (level - 1);
  return { level, progress: (xp - v1TotalXpForLevel(level)) / need };
}

/**
 * Maps v1 XP onto the current curve, keeping the level and the percentage
 * progress inside it. Nobody loses a level and nobody gains free levels.
 */
export function mapV1XpToCurrentCurve(oldXp: number): { xp: number; level: number; progress: number } {
  const { level, progress } = v1LevelInfo(Math.max(0, Math.floor(oldXp)));
  const xp = totalXpForLevel(level) + Math.floor(progress * xpToNextLevel(level));
  return { xp, level, progress };
}

/**
 * Items sold in 0.1.0 whose categories no longer exist, with the price the
 * player paid. Owners are refunded in coins (starter items were free).
 */
export const V1_RETIRED_ITEMS: Readonly<Record<string, { name: string; price: number }>> = {
  'char.pip': { name: 'Pip (mascot)', price: 0 },
  'char.mo': { name: 'Mo (mascot)', price: 300 },
  'char.tumble': { name: 'Tumble (mascot)', price: 450 },
  'tile.paper': { name: 'Paper Tiles', price: 0 },
  'tile.slate': { name: 'Slate Tiles', price: 200 },
  'tile.candy': { name: 'Candy Tiles', price: 300 },
  'trail.mint': { name: 'Mint Trail', price: 0 },
  'trail.sunset': { name: 'Sunset Trail', price: 150 },
  'trail.comet': { name: 'Comet Trail', price: 220 },
  'fx.sparkle': { name: 'Sparkle effect', price: 0 },
  'fx.confetti': { name: 'Confetti effect', price: 350 },
};

/**
 * Avatars and themes removed in 0.4.0 when the new art replaced the old set.
 * Coin purchases are refunded at the price paid; default, level and
 * achievement items are simply removed (their successors are granted by the
 * retroactive unlock pass because the same level/achievement rules now point
 * at new items). Frozen history: do not edit.
 */
export const V3_RETIRED_COSMETICS: Readonly<Record<string, { name: string; price: number }>> = {
  'avatar.spark': { name: 'Spark avatar', price: 0 },
  'avatar.comet': { name: 'Comet avatar', price: 150 },
  'avatar.leaf': { name: 'Leaf avatar', price: 200 },
  'avatar.wave': { name: 'Wave avatar', price: 400 },
  'avatar.crown': { name: 'Crown avatar', price: 1500 },
  'avatar.rocket': { name: 'Rocket avatar', price: 0 },
  'avatar.giant': { name: 'Giant avatar', price: 0 },
  'avatar.lightning': { name: 'Lightning avatar', price: 0 },
  'avatar.curator': { name: 'Curator avatar', price: 0 },
  'avatar.laureate': { name: 'Laureate avatar', price: 0 },
  'avatar.compass': { name: 'Compass avatar', price: 0 },
  'avatar.laurel': { name: 'Laurel avatar', price: 0 },
  'theme.plum': { name: 'Plum Dusk theme', price: 600 },
  'theme.slate': { name: 'Slate theme', price: 1200 },
  'theme.nebula': { name: 'Nebula theme', price: 0 },
  'theme.gilded': { name: 'Gilded theme', price: 0 },
  'theme.expedition': { name: 'Expedition theme', price: 0 },
  'theme.mythic': { name: 'Mythic theme', price: 0 },
};

const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

/**
 * Migrations keyed by the version they upgrade FROM.
 * v0 is the pre-release prototype format: { coins, xp, bestScore, wordsFound, gamesPlayed }.
 */
export const MIGRATIONS: Record<number, (data: Json, now: Date) => Json> = {
  0: (old) => ({
    schemaVersion: 1,
    profile: {
      coins: num(old.coins),
      xp: num(old.xp),
      stats: {
        totalWordsFound: num(old.wordsFound),
        totalGamesPlayed: num(old.gamesPlayed),
        bestScores: { classic: num(old.bestScore), blitz: 0, zen: 0 },
      },
    },
  }),

  /**
   * 0.1.0 -> 0.2.0 progression redesign:
   * - XP re-mapped onto the new curve, keeping level and % progress
   * - avatars and themes kept; retired categories refunded at purchase price
   * - equipped reduced to { avatar, theme }
   * - upgrades start at tier 0; volumes default to 100%
   */
  1: (old, now) => {
    const p = isObj(old.profile) ? old.profile : {};
    const notes: string[] = [];

    const oldXp = num(p.xp);
    const mapped = mapV1XpToCurrentCurve(oldXp);
    notes.push(
      `XP ${oldXp} -> ${mapped.xp}: level ${mapped.level} kept with ${Math.floor(mapped.progress * 100)}% progress`,
    );

    const owned = Array.isArray(p.unlockedItems) ? p.unlockedItems.filter((x) => typeof x === 'string') : [];
    let refund = 0;
    const kept: string[] = [];
    for (const id of owned as string[]) {
      const retired = V1_RETIRED_ITEMS[id];
      if (retired) {
        if (retired.price > 0) {
          refund += retired.price;
          notes.push(`refunded ${retired.price} coins for ${retired.name} (category retired)`);
        }
      } else {
        kept.push(id);
      }
    }
    if (refund > 0) notes.push(`total refund ${refund} coins`);

    const eq = isObj(p.equipped) ? p.equipped : {};
    const log: MigrationNote = { at: now.toISOString(), fromVersion: 1, toVersion: 2, notes };
    const prevLog = Array.isArray(p.migrationLog) ? p.migrationLog : [];

    return {
      ...old,
      schemaVersion: 2,
      profile: {
        ...p,
        xp: mapped.xp,
        coins: num(p.coins) + refund,
        unlockedItems: kept,
        equipped: { avatar: eq.avatar, theme: eq.theme },
        upgrades: { xpBoost: 0, coinBoost: 0 },
        rewardCarry: { xp: 0, coins: 0 },
        migrationLog: [...prevLog, log],
      },
      settings: { ...(isObj(old.settings) ? old.settings : {}), musicVolume: 1, sfxVolume: 1 },
    };
  },

  /**
   * 0.2.0 -> 0.3.0 quests: adds an empty quest state. Nothing else changes;
   * the first daily and weekly sets are generated on the first refresh after
   * loading (for the current local day/week).
   */
  2: (old, now) => {
    const p = isObj(old.profile) ? old.profile : {};
    const prevLog = Array.isArray(p.migrationLog) ? p.migrationLog : [];
    const log: MigrationNote = {
      at: now.toISOString(),
      fromVersion: 2,
      toVersion: 3,
      notes: ['quests added (empty: first daily and weekly quests are assigned on launch)'],
    };
    return {
      ...old,
      schemaVersion: 3,
      profile: {
        ...p,
        // Frozen literal of the v3 empty state (do not import live defaults here).
        quests: {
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
        },
        migrationLog: [...prevLog, log],
      },
    };
  },

  /**
   * 0.3.0 -> 0.4.0 new avatar and background art:
   * - retired avatars/themes removed; coin purchases refunded at price paid
   * - an equipped retired item falls back to the free default (sanitize does
   *   this for any equipped id that is unknown or not owned)
   * - kept ids (avatar.fox/owl/phoenix/dragon, theme.midnight/aurora/ember)
   *   stay owned even where their unlock rule changed
   */
  3: (old, now) => {
    const p = isObj(old.profile) ? old.profile : {};
    const notes: string[] = [];
    const owned = Array.isArray(p.unlockedItems) ? p.unlockedItems.filter((x) => typeof x === 'string') : [];
    let refund = 0;
    const kept: string[] = [];
    for (const id of owned as string[]) {
      const retired = V3_RETIRED_COSMETICS[id];
      if (!retired) {
        kept.push(id);
        continue;
      }
      if (retired.price > 0) {
        refund += retired.price;
        notes.push(`refunded ${retired.price} coins for ${retired.name} (replaced by new art)`);
      } else {
        notes.push(`removed ${retired.name} (replaced by new art)`);
      }
    }
    if (refund > 0) notes.push(`total refund ${refund} coins`);
    const eq = isObj(p.equipped) ? p.equipped : {};
    for (const slot of ['avatar', 'theme'] as const) {
      const v = eq[slot];
      if (typeof v === 'string' && V3_RETIRED_COSMETICS[v])
        notes.push(`equipped ${slot} ${v} retired: reset to default`);
    }
    if (notes.length === 0) notes.push('new avatar and background art (nothing to change)');
    const prevLog = Array.isArray(p.migrationLog) ? p.migrationLog : [];
    const log: MigrationNote = { at: now.toISOString(), fromVersion: 3, toVersion: 4, notes };
    return {
      ...old,
      schemaVersion: 4,
      profile: {
        ...p,
        coins: num(p.coins) + refund,
        unlockedItems: kept,
        migrationLog: [...prevLog, log],
      },
    };
  },
};

export type MigrationResult = { ok: true; data: SaveData; issues: string[] } | { ok: false; error: string };

export function detectVersion(raw: Json): number {
  return typeof raw.schemaVersion === 'number' && Number.isInteger(raw.schemaVersion) ? raw.schemaVersion : 0;
}

export function migrateSave(raw: unknown, now: Date): MigrationResult {
  if (!isObj(raw)) return { ok: false, error: 'save is not an object' };
  const issues: string[] = [];
  let data = raw;
  let version = detectVersion(data);
  if (version > SCHEMA_VERSION) {
    // Written by a newer app version: keep everything we don't understand.
    issues.push(`save is from a newer schema (v${version}); loaded best-effort`);
  }
  while (version < SCHEMA_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) return { ok: false, error: `no migration from v${version}` };
    data = step(data, now);
    issues.push(`migrated v${version} -> v${version + 1}`);
    version++;
  }
  const repaired = sanitize(data, now, issues);
  // Retroactive unlocks: achievements whose conditions the stored stats
  // already meet, and level/achievement cosmetics. Idempotent.
  const settled = settleProgress(repaired.profile, {}, now.toISOString());
  for (const a of settled.achievements) issues.push(`retroactive achievement ${a.id}`);
  for (const c of settled.cosmetics) issues.push(`retroactive unlock ${c.id}`);
  return { ok: true, data: { ...repaired, profile: settled.profile }, issues };
}

// ---------------------------------------------------------------- validation

function nonNegInt(v: unknown, fallback: number, path: string, issues: string[]): number {
  if (typeof v === 'number' && Number.isFinite(v) && v >= 0) return Math.floor(v);
  if (v !== undefined) issues.push(`repaired ${path}`);
  return fallback;
}
function str(v: unknown, fallback: string, path: string, issues: string[]): string {
  if (typeof v === 'string') return v;
  if (v !== undefined) issues.push(`repaired ${path}`);
  return fallback;
}
function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}
function unit(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback;
}

/** Repairs every field to a valid value while preserving unknown extra fields. */
export function sanitize(input: Json, now: Date, issues: string[] = []): SaveData {
  const def = createDefaultSave(now);
  const p = isObj(input.profile) ? input.profile : (issues.push('missing profile, recreated'), {} as Json);
  const st = isObj(p.stats) ? p.stats : {};
  const modeRecord = (v: unknown, path: string): Record<GameMode, number> => {
    const o = isObj(v) ? v : {};
    return Object.fromEntries(MODES.map((m) => [m, nonNegInt(o[m], 0, `${path}.${m}`, issues)])) as Record<
      GameMode,
      number
    >;
  };

  const unlocked = Array.isArray(p.unlockedItems)
    ? p.unlockedItems.filter((x): x is string => typeof x === 'string')
    : [];
  // Starter items are always owned. Unknown ids are kept (added by a newer version).
  const unlockedItems = Array.from(new Set([...DEFAULT_COSMETIC_IDS, ...unlocked]));

  const eq = isObj(p.equipped) ? p.equipped : {};
  const equipped = { ...DEFAULT_EQUIPPED } as Record<CosmeticKind, string>;
  for (const slot of ['avatar', 'theme'] as const) {
    const v = eq[slot];
    // Equipped must be a known, owned item of the right kind; otherwise the free default.
    if (typeof v === 'string' && unlockedItems.includes(v) && findCosmetic(v)?.kind === slot) equipped[slot] = v;
    else if (v !== undefined) issues.push(`reset equipped.${slot}`);
  }

  const achievements: PlayerProfile['achievements'] = {};
  if (isObj(p.achievements)) {
    for (const [id, val] of Object.entries(p.achievements)) {
      if (isObj(val) && typeof val.unlockedAt === 'string') achievements[id] = { unlockedAt: val.unlockedAt };
      else issues.push(`dropped malformed achievement ${id}`);
    }
  }

  const up = isObj(p.upgrades) ? p.upgrades : {};
  const carry = isObj(p.rewardCarry) ? p.rewardCarry : {};
  const carryVal = (v: unknown) => Math.min(99, nonNegInt(v, 0, 'rewardCarry', issues));

  const migrationLog = Array.isArray(p.migrationLog)
    ? (p.migrationLog.filter(
        (n) => isObj(n) && typeof n.at === 'string' && Array.isArray(n.notes),
      ) as unknown as MigrationNote[])
    : [];

  const s = isObj(input.settings) ? input.settings : {};
  const rm = s.reducedMotion;
  const profile: PlayerProfile = {
    ...(p as object),
    id: str(p.id, def.profile.id, 'profile.id', issues),
    createdAt: str(p.createdAt, def.profile.createdAt, 'profile.createdAt', issues),
    xp: nonNegInt(p.xp, 0, 'profile.xp', issues),
    coins: nonNegInt(p.coins, 0, 'profile.coins', issues),
    stats: {
      totalWordsFound: nonNegInt(st.totalWordsFound, 0, 'stats.totalWordsFound', issues),
      totalGamesPlayed: nonNegInt(st.totalGamesPlayed, 0, 'stats.totalGamesPlayed', issues),
      totalPlayTimeMs: nonNegInt(st.totalPlayTimeMs, 0, 'stats.totalPlayTimeMs', issues),
      longestWord: str(st.longestWord, '', 'stats.longestWord', issues).toLowerCase(),
      bestCombo: nonNegInt(st.bestCombo, 0, 'stats.bestCombo', issues),
      bestScores: modeRecord(st.bestScores, 'stats.bestScores'),
      gamesByMode: modeRecord(st.gamesByMode, 'stats.gamesByMode'),
    },
    achievements,
    unlockedItems,
    equipped,
    upgrades: { xpBoost: clampTier(up.xpBoost), coinBoost: clampTier(up.coinBoost) },
    rewardCarry: { xp: carryVal(carry.xp), coins: carryVal(carry.coins) },
    processedRounds: Array.isArray(p.processedRounds)
      ? p.processedRounds.filter((x): x is string => typeof x === 'string')
      : [],
    quests: sanitizeQuestState(p.quests, issues),
    migrationLog,
  };
  return {
    ...(input as object),
    schemaVersion: Math.max(SCHEMA_VERSION, detectVersion(input)),
    updatedAt: str(input.updatedAt, now.toISOString(), 'updatedAt', issues),
    profile,
    settings: {
      haptics: bool(s.haptics, DEFAULT_SETTINGS.haptics),
      sound: bool(s.sound, DEFAULT_SETTINGS.sound),
      music: bool(s.music, DEFAULT_SETTINGS.music),
      musicVolume: unit(s.musicVolume, DEFAULT_SETTINGS.musicVolume),
      sfxVolume: unit(s.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
      reducedMotion: rm === 'on' || rm === 'off' || rm === 'system' ? rm : DEFAULT_SETTINGS.reducedMotion,
    },
  };
}
