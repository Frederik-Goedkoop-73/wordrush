import {
  createDefaultSave,
  mapV1XpToCurrentCurve,
  migrateSave,
  sanitize,
  v1LevelInfo,
  v1TotalXpForLevel,
} from '../../src/services/migrationService';
import { levelForXp, totalXpForLevel } from '../../src/progression/xpEngine';
import { SCHEMA_VERSION, type SaveData } from '../../src/types/player';
import { NOW } from '../helpers/profiles';

/** A realistic 0.1.0 (schema v1) save, as written by the previous build. */
function v1Save(patch: Record<string, unknown> = {}) {
  return {
    schemaVersion: 1,
    updatedAt: '2026-11-30T10:00:00.000Z',
    settings: { haptics: true, sound: false, music: true, reducedMotion: 'on' },
    profile: {
      id: 'local-abc',
      createdAt: '2026-11-01T10:00:00.000Z',
      xp: 4950, // v1: level 10 (4,500) + 450 of 875 towards 11
      coins: 300,
      stats: {
        totalWordsFound: 420,
        totalGamesPlayed: 12,
        totalPlayTimeMs: 1_000_000,
        longestWord: 'planets',
        bestCombo: 4,
        bestScores: { classic: 4200, blitz: 900, zen: 0 },
        gamesByMode: { classic: 10, blitz: 2, zen: 0 },
      },
      achievements: {
        'ach.first_word': { unlockedAt: '2026-11-01T10:01:00.000Z' },
        'ach.word_hunter': { unlockedAt: '2026-11-02T10:01:00.000Z' },
        'ach.long_shot': { unlockedAt: '2026-11-03T10:01:00.000Z' },
      },
      unlockedItems: [
        'avatar.spark',
        'char.pip',
        'theme.midnight',
        'tile.paper',
        'trail.mint',
        'fx.sparkle',
        'avatar.comet',
        'theme.aurora',
        'char.mo',
        'tile.candy',
        'trail.sunset',
        'fx.confetti',
      ],
      equipped: {
        avatar: 'avatar.comet',
        character: 'char.mo',
        theme: 'theme.aurora',
        tile: 'tile.candy',
        trail: 'trail.sunset',
        celebration: 'fx.confetti',
      },
      processedRounds: ['round-1', 'round-2'],
      ...patch,
    },
  };
}

describe('v1 -> v2 XP mapping', () => {
  it('reproduces the v1 curve', () => {
    expect(v1TotalXpForLevel(2)).toBe(200);
    expect(v1TotalXpForLevel(10)).toBe(4500);
    expect(v1LevelInfo(4950).level).toBe(10);
    expect(v1LevelInfo(4499).level).toBe(9);
  });

  it('keeps the level and the percentage progress inside it', () => {
    const m = mapV1XpToCurrentCurve(4950);
    expect(m.level).toBe(10);
    expect(levelForXp(m.xp)).toBe(10);
    // 450/875 = 51.4% of the new 400 XP step = 205
    expect(m.xp).toBe(totalXpForLevel(10) + 205);
  });

  it('never loses or gains a level, from level 1 to 99', () => {
    for (let level = 1; level <= 99; level++) {
      for (const frac of [0, 0.5, 0.99]) {
        const need = 200 + 75 * (level - 1);
        const oldXp = Math.floor(v1TotalXpForLevel(level) + (level < 99 ? frac * need : 0));
        expect(levelForXp(mapV1XpToCurrentCurve(oldXp).xp)).toBe(level);
      }
    }
  });
});

describe('migrations', () => {
  it('migrates a realistic v1 save without discarding progress', () => {
    const res = migrateSave(v1Save(), NOW);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const p = res.data.profile;
    expect(res.data.schemaVersion).toBe(SCHEMA_VERSION);
    expect(levelForXp(p.xp)).toBe(10);
    // Stats, records and achievements kept as-is
    expect(p.stats.totalWordsFound).toBe(420);
    expect(p.stats.bestScores.classic).toBe(4200);
    expect(p.achievements['ach.word_hunter']).toEqual({ unlockedAt: '2026-11-02T10:01:00.000Z' });
    expect(p.processedRounds).toEqual(['round-1', 'round-2']);
    // Aurora survived every art change and stays equipped. Spark and Comet were
    // replaced by the 0.4.0 art: Comet (150) refunded, avatar back to the default.
    expect(p.unlockedItems).toEqual(expect.arrayContaining(['avatar.cat', 'theme.midnight', 'theme.aurora']));
    expect(p.unlockedItems).not.toContain('avatar.spark');
    expect(p.unlockedItems).not.toContain('avatar.comet');
    expect(p.equipped).toEqual({ avatar: 'avatar.cat', theme: 'theme.aurora' });
    // Retired categories removed and refunded: Mo 300 + Candy 300 + Sunset 150 + Confetti 350
    for (const id of ['char.pip', 'char.mo', 'tile.candy', 'trail.sunset', 'fx.confetti', 'tile.paper'])
      expect(p.unlockedItems).not.toContain(id);
    // Retroactive: Regular (10 games, +40) and the level-5 and level-10 avatars
    expect(p.achievements['ach.regular']).toBeDefined();
    expect(p.unlockedItems).toEqual(expect.arrayContaining(['avatar.owl', 'avatar.raccoon']));
    expect(p.coins).toBe(300 + 1100 + 150 + 40);
    // New fields
    expect(p.upgrades).toEqual({ xpBoost: 0, coinBoost: 0 });
    expect(p.rewardCarry).toEqual({ xp: 0, coins: 0 });
    // Settings kept, volumes added
    expect(res.data.settings).toEqual({
      haptics: true,
      sound: false,
      music: true,
      musicVolume: 1,
      sfxVolume: 1,
      reducedMotion: 'on',
    });
    // Documented, not silent
    expect(p.migrationLog).toHaveLength(3); // v1->v2, v2->v3 and v3->v4
    expect(p.migrationLog[1]!.fromVersion).toBe(2);
    expect(p.migrationLog[2]!.notes.join('\n')).toMatch(/refunded 150 coins for Comet avatar/);
    expect(p.migrationLog[0]!.notes.join('\n')).toMatch(/level 10 kept/);
    expect(p.migrationLog[0]!.notes.join('\n')).toMatch(/total refund 1100 coins/);
    expect(res.issues).toEqual(expect.arrayContaining(['migrated v1 -> v2', 'retroactive unlock avatar.owl']));
  });

  it('is applied once: loading the migrated save again changes nothing', () => {
    const first = migrateSave(v1Save(), NOW);
    if (!first.ok) throw new Error(first.error);
    const second = migrateSave(JSON.parse(JSON.stringify(first.data)), NOW);
    expect(second.ok && second.data).toEqual(first.data);
    expect(second.ok && second.issues).toEqual([]);
  });

  it('does not pay level-up coins for levels carried over', () => {
    const res = migrateSave(v1Save({ xp: v1TotalXpForLevel(40), coins: 0, unlockedItems: [], achievements: {} }), NOW);
    if (!res.ok) throw new Error(res.error);
    expect(levelForXp(res.data.profile.xp)).toBe(40);
    // Only retroactive achievement coins from stored stats:
    // First Word 10 + Word Hunter 50 + Long Shot 40 ('planets') + Regular 40
    // + Collector 50 (five level-reward cosmetics)
    expect(res.data.profile.coins).toBe(10 + 50 + 40 + 40 + 50);
    expect(res.data.profile.unlockedItems).toEqual(
      expect.arrayContaining(['avatar.owl', 'avatar.raccoon', 'avatar.astronaut', 'avatar.dragon', 'theme.synthwave']),
    );
  });

  it('resets an equipped retired or unowned item to the default', () => {
    const res = migrateSave(
      v1Save({ equipped: { avatar: 'avatar.crown', theme: 'tile.candy' }, unlockedItems: ['avatar.spark'] }),
      NOW,
    );
    if (!res.ok) throw new Error(res.error);
    expect(res.data.profile.equipped).toEqual({ avatar: 'avatar.cat', theme: 'theme.midnight' });
  });

  describe('v3 (0.3.0) -> v4 (0.4.0) new art', () => {
    function v3Save(profile: Record<string, unknown>) {
      const base = JSON.parse(JSON.stringify(createDefaultSave(NOW)));
      base.schemaVersion = 3;
      base.profile.migrationLog = [];
      Object.assign(base.profile, profile);
      return base;
    }

    it('refunds retired purchases, keeps surviving ids and resets retired equipped items', () => {
      const res = migrateSave(
        v3Save({
          coins: 100,
          xp: totalXpForLevel(16),
          unlockedItems: [
            'avatar.spark',
            'theme.midnight', // old starters (free)
            'avatar.comet',
            'avatar.crown',
            'theme.plum', // retired purchases: 150 + 1500 + 600
            'avatar.fox',
            'theme.aurora', // survive under the same id
            'avatar.owl',
            'avatar.rocket',
            'theme.ember', // level rewards (rocket retired)
          ],
          equipped: { avatar: 'avatar.crown', theme: 'theme.ember' },
        }),
        NOW,
      );
      if (!res.ok) throw new Error(res.error);
      const p = res.data.profile;
      expect(res.data.schemaVersion).toBe(4);
      for (const id of ['avatar.spark', 'avatar.comet', 'avatar.crown', 'theme.plum', 'avatar.rocket'])
        expect(p.unlockedItems).not.toContain(id);
      expect(p.unlockedItems).toEqual(
        expect.arrayContaining([
          'avatar.cat',
          'theme.midnight',
          'avatar.fox',
          'theme.aurora',
          'theme.ember',
          'avatar.owl',
        ]),
      );
      // Level 16 successors granted retroactively (no refund for level items)
      expect(p.unlockedItems).toEqual(expect.arrayContaining(['avatar.raccoon', 'theme.synthwave']));
      expect(p.equipped).toEqual({ avatar: 'avatar.cat', theme: 'theme.ember' });
      const log = p.migrationLog.find((n) => n.fromVersion === 3)!;
      expect(log.notes.join('\n')).toMatch(/total refund 2250 coins/);
      // 100 + refund 2250 + retroactive Collector (50; 6 non-starter items owned)
      expect(p.coins).toBe(100 + 2250 + 50);
    });

    it('re-grants achievement exclusives through their new successors', () => {
      const res = migrateSave(
        v3Save({
          achievements: { 'ach.legend_hunter': { unlockedAt: '2026-11-20T10:00:00.000Z' } },
          unlockedItems: ['avatar.spark', 'theme.midnight', 'avatar.laurel'],
          equipped: { avatar: 'avatar.laurel', theme: 'theme.midnight' },
        }),
        NOW,
      );
      if (!res.ok) throw new Error(res.error);
      expect(res.data.profile.unlockedItems).toContain('avatar.kraken');
      expect(res.data.profile.unlockedItems).not.toContain('avatar.laurel');
      expect(res.data.profile.equipped.avatar).toBe('avatar.cat');
    });
  });

  it('upgrades the v0 prototype format through v1 to the current schema', () => {
    const res = migrateSave({ coins: 120, xp: 340, bestScore: 2500, wordsFound: 77, gamesPlayed: 9 }, NOW);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.schemaVersion).toBe(SCHEMA_VERSION);
    expect(levelForXp(res.data.profile.xp)).toBe(2);
    expect(res.data.profile.stats.bestScores.classic).toBe(2500);
    expect(res.data.profile.stats.totalWordsFound).toBe(77);
    expect(res.issues).toEqual(expect.arrayContaining(['migrated v0 -> v1', 'migrated v1 -> v2']));
    // 120 coins + retroactive First Word (10) + Word Hunter? no (77 < 100)
    expect(res.data.profile.coins).toBe(130);
  });

  it('leaves a current save unchanged', () => {
    const save = createDefaultSave(NOW);
    save.profile.coins = 50;
    const res = migrateSave(JSON.parse(JSON.stringify(save)), NOW);
    expect(res.ok && res.data).toEqual(save);
    expect(res.ok && res.issues).toEqual([]);
  });

  it('rejects non-objects', () => {
    expect(migrateSave('hello', NOW).ok).toBe(false);
    expect(migrateSave([1, 2], NOW).ok).toBe(false);
  });

  it('loads newer-schema saves best-effort without dropping unknown data', () => {
    const save = { ...createDefaultSave(NOW), schemaVersion: SCHEMA_VERSION + 1, futureField: { x: 1 } };
    const res = migrateSave(JSON.parse(JSON.stringify(save)), NOW);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect((res.data as unknown as { futureField: unknown }).futureField).toEqual({ x: 1 });
    expect(res.data.schemaVersion).toBe(SCHEMA_VERSION + 1);
  });
});

describe('sanitize (corrupted data recovery)', () => {
  const asJson = (s: SaveData) => s as unknown as Record<string, any>;

  it('repairs invalid numbers and keeps valid progress', () => {
    const save = asJson(createDefaultSave(NOW));
    save.profile.coins = -5;
    save.profile.xp = 'lots';
    save.profile.stats.totalWordsFound = 900;
    const issues: string[] = [];
    const out = sanitize(save, NOW, issues);
    expect(out.profile.coins).toBe(0);
    expect(out.profile.xp).toBe(0);
    expect(out.profile.stats.totalWordsFound).toBe(900);
    expect(issues).toEqual(expect.arrayContaining(['repaired profile.coins', 'repaired profile.xp']));
  });

  it('clamps upgrade tiers, reward carry and volumes', () => {
    const save = asJson(createDefaultSave(NOW));
    save.profile.upgrades = { xpBoost: 42, coinBoost: -1 };
    save.profile.rewardCarry = { xp: 250, coins: 'x' };
    save.settings.musicVolume = 3;
    save.settings.sfxVolume = 'loud';
    const out = sanitize(save, NOW);
    expect(out.profile.upgrades).toEqual({ xpBoost: 10, coinBoost: 0 });
    expect(out.profile.rewardCarry).toEqual({ xp: 99, coins: 0 });
    expect(out.settings.musicVolume).toBe(1);
    expect(out.settings.sfxVolume).toBe(1);
  });

  it('restores missing starter items and un-equips items the player does not own', () => {
    const save = asJson(createDefaultSave(NOW));
    save.profile.unlockedItems = ['theme.aurora'];
    save.profile.equipped.avatar = 'avatar.robot';
    save.profile.equipped.theme = 'theme.aurora';
    const out = sanitize(save, NOW);
    expect(out.profile.unlockedItems).toEqual(expect.arrayContaining(['avatar.cat', 'theme.aurora']));
    expect(out.profile.equipped.avatar).toBe('avatar.cat');
    expect(out.profile.equipped.theme).toBe('theme.aurora');
  });

  it('refuses to equip an avatar in the theme slot', () => {
    const save = asJson(createDefaultSave(NOW));
    save.profile.equipped.theme = 'avatar.cat';
    expect(sanitize(save, NOW).profile.equipped.theme).toBe('theme.midnight');
  });

  it('keeps achievement and item ids it does not know (added by future versions)', () => {
    const save = asJson(createDefaultSave(NOW));
    save.profile.achievements['ach.future'] = { unlockedAt: 'x' };
    save.profile.unlockedItems.push('avatar.future');
    const out = sanitize(save, NOW);
    expect(out.profile.achievements['ach.future']).toBeDefined();
    expect(out.profile.unlockedItems).toContain('avatar.future');
  });

  it('rebuilds a missing profile and invalid settings', () => {
    const out = sanitize({ settings: { haptics: 'yes', reducedMotion: 'sometimes' } }, NOW);
    expect(out.profile.unlockedItems.length).toBeGreaterThan(0);
    expect(out.settings).toEqual({
      haptics: true,
      sound: true,
      music: true,
      musicVolume: 1,
      sfxVolume: 1,
      reducedMotion: 'system',
    });
  });
});
