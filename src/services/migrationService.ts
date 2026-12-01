/**
 * Save-data versioning: default creation, step-wise migrations and a
 * validation/repair pass that never discards valid progress.
 *
 * Adding a schema version:
 *   1. bump SCHEMA_VERSION in src/types/player.ts
 *   2. add MIGRATIONS[oldVersion] = (data) => newShape
 *   3. extend sanitize() for new fields (always with a default)
 *   4. add a fixture test in tests/persistence/migration.test.ts
 */
import { DEFAULT_EQUIPPED, DEFAULT_ITEM_IDS } from '../config/shopConfig';
import type { GameMode } from '../engine/types';
import { SCHEMA_VERSION, type PlayerProfile, type SaveData, type Settings } from '../types/player';

type Json = Record<string, unknown>;

export const DEFAULT_SETTINGS: Settings = { haptics: true, sound: true, music: true, reducedMotion: 'system' };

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
    unlockedItems: [...DEFAULT_ITEM_IDS],
    equipped: { ...DEFAULT_EQUIPPED },
    processedRounds: [],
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

/**
 * Migrations keyed by the version they upgrade FROM.
 * v0 is the pre-release prototype format, kept as a worked example and to
 * exercise the pipeline: { coins, xp, bestScore, wordsFound, gamesPlayed }.
 */
export const MIGRATIONS: Record<number, (data: Json, now: Date) => Json> = {
  0: (old, now) => {
    const base = createDefaultSave(now);
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
    return {
      ...base,
      profile: {
        ...base.profile,
        coins: num(old.coins),
        xp: num(old.xp),
        stats: {
          ...base.profile.stats,
          totalWordsFound: num(old.wordsFound),
          totalGamesPlayed: num(old.gamesPlayed),
          bestScores: { classic: num(old.bestScore), blitz: 0, zen: 0 },
        },
      },
      schemaVersion: 1,
    } as unknown as Json;
  },
};

export type MigrationResult = { ok: true; data: SaveData; issues: string[] } | { ok: false; error: string };

export function detectVersion(raw: Json): number {
  return typeof raw.schemaVersion === 'number' && Number.isInteger(raw.schemaVersion) ? raw.schemaVersion : 0;
}

export function migrateSave(raw: unknown, now: Date): MigrationResult {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw))
    return { ok: false, error: 'save is not an object' };
  const issues: string[] = [];
  let data = raw as Json;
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
  return { ok: true, data: repaired, issues };
}

// ---------------------------------------------------------------- validation

const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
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
  // Starter items are always owned, even if a corrupted save lost them.
  const unlockedItems = Array.from(new Set([...DEFAULT_ITEM_IDS, ...unlocked]));

  const eq = isObj(p.equipped) ? p.equipped : {};
  const equipped = { ...DEFAULT_EQUIPPED } as Record<keyof typeof DEFAULT_EQUIPPED, string>;
  for (const slot of Object.keys(DEFAULT_EQUIPPED) as (keyof typeof DEFAULT_EQUIPPED)[]) {
    const v = eq[slot];
    // Equipped must be owned; otherwise fall back to the free default.
    if (typeof v === 'string' && unlockedItems.includes(v)) equipped[slot] = v;
    else if (v !== undefined) issues.push(`reset equipped.${slot}`);
  }

  const achievements: PlayerProfile['achievements'] = {};
  if (isObj(p.achievements)) {
    for (const [id, val] of Object.entries(p.achievements)) {
      if (isObj(val) && typeof val.unlockedAt === 'string') achievements[id] = { unlockedAt: val.unlockedAt };
      else issues.push(`dropped malformed achievement ${id}`);
    }
  }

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
    processedRounds: Array.isArray(p.processedRounds)
      ? p.processedRounds.filter((x): x is string => typeof x === 'string')
      : [],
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
      reducedMotion: rm === 'on' || rm === 'off' || rm === 'system' ? rm : DEFAULT_SETTINGS.reducedMotion,
    },
  };
}
