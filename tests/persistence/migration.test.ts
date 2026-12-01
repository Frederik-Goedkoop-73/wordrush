import { SHOP_ITEMS } from '../../src/config/shopConfig';
import { createDefaultSave, migrateSave, sanitize } from '../../src/services/migrationService';
import { SCHEMA_VERSION } from '../../src/types/player';
import { NOW } from '../helpers/profiles';

describe('migrations', () => {
  it('upgrades the v0 prototype format to the current schema', () => {
    const res = migrateSave({ coins: 120, xp: 340, bestScore: 2500, wordsFound: 77, gamesPlayed: 9 }, NOW);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.schemaVersion).toBe(SCHEMA_VERSION);
    expect(res.data.profile).toMatchObject({ coins: 120, xp: 340 });
    expect(res.data.profile.stats.bestScores.classic).toBe(2500);
    expect(res.data.profile.stats.totalWordsFound).toBe(77);
    expect(res.issues).toContain('migrated v0 -> v1');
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
  it('repairs invalid numbers and keeps valid progress', () => {
    const save = createDefaultSave(NOW) as unknown as Record<string, any>;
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

  it('restores missing starter items and un-equips items the player does not own', () => {
    const save = createDefaultSave(NOW) as unknown as Record<string, any>;
    save.profile.unlockedItems = ['theme.aurora'];
    save.profile.equipped.avatar = 'avatar.crown';
    save.profile.equipped.theme = 'theme.aurora';
    const out = sanitize(save, NOW);
    expect(out.profile.unlockedItems).toEqual(expect.arrayContaining(['avatar.spark', 'theme.aurora']));
    expect(out.profile.equipped.avatar).toBe('avatar.spark');
    expect(out.profile.equipped.theme).toBe('theme.aurora');
  });

  it('keeps achievement and item ids it does not know (added by future versions)', () => {
    const save = createDefaultSave(NOW) as unknown as Record<string, any>;
    save.profile.achievements['ach.future'] = { unlockedAt: 'x' };
    save.profile.unlockedItems.push('avatar.future');
    const out = sanitize(save, NOW);
    expect(out.profile.achievements['ach.future']).toBeDefined();
    expect(out.profile.unlockedItems).toContain('avatar.future');
  });

  it('adding new shop items does not reset existing data', () => {
    const save = createDefaultSave(NOW);
    save.profile.coins = 999;
    save.profile.unlockedItems = SHOP_ITEMS.filter((i) => i.isDefault).map((i) => i.id);
    const out = sanitize(JSON.parse(JSON.stringify(save)), NOW);
    expect(out.profile.coins).toBe(999);
  });

  it('rebuilds a missing profile and invalid settings', () => {
    const out = sanitize({ settings: { haptics: 'yes', reducedMotion: 'sometimes' } }, NOW);
    expect(out.profile.unlockedItems.length).toBeGreaterThan(0);
    expect(out.settings).toEqual({ haptics: true, sound: true, music: true, reducedMotion: 'system' });
  });
});
