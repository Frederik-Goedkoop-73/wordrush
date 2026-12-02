import { createDefaultSave, migrateSave, sanitize } from '../../src/services/migrationService';
import { MemoryStore, SaveRepository } from '../../src/services/storageService';
import { forceComplete, processQuestEvent, refreshQuests } from '../../src/quests/questService';
import { SCHEMA_VERSION, type SaveData } from '../../src/types/player';
import { local, roundEvt } from '../helpers/quests';

const TUE = local(2026, 12, 1, 10);

function saveWithQuests(): SaveData {
  const save = createDefaultSave(TUE);
  let p = refreshQuests({ ...save.profile, id: 'persist' }, TUE).profile;
  p = processQuestEvent(p, roundEvt({ wordsFound: 7 }), TUE).profile;
  p = forceComplete(p, p.quests.daily!.quests[0]!.id, TUE).profile;
  return { ...save, profile: p };
}

describe('quest persistence', () => {
  it('round-trips assignments, progress, completion and reward history', async () => {
    const store = new MemoryStore();
    const repo = new SaveRepository(store, () => TUE);
    const save = saveWithQuests();
    await repo.save(save);
    const loaded = await new SaveRepository(store, () => TUE).load(); // "app restart"
    expect(loaded.source).toBe('primary');
    expect(loaded.data.profile.quests).toEqual(save.profile.quests);
    expect(loaded.data.profile.quests.rewardHistory).toHaveLength(1);
  });

  it('a restart on the same day keeps the same quests and progress (no regeneration)', async () => {
    const save = saveWithQuests();
    const store = new MemoryStore();
    await new SaveRepository(store).save(save);
    const loaded = await new SaveRepository(store, () => TUE).load();
    const r = refreshQuests(loaded.data.profile, local(2026, 12, 1, 22));
    expect(r.changed).toBe(false);
    expect(r.profile.quests.daily!.quests.map((q) => q.progress)).toEqual(
      save.profile.quests.daily!.quests.map((q) => q.progress),
    );
  });

  it('a completed quest is not paid again after reload, even if its flag was lost', () => {
    const save = saveWithQuests();
    const raw = JSON.parse(JSON.stringify(save)) as SaveData;
    raw.profile.quests.daily!.quests[0]!.rewardedAt = null; // simulate a partially lost field
    const loaded = sanitize(raw as unknown as Record<string, unknown>, TUE);
    expect(loaded.profile.quests.daily!.quests[0]!.rewardedAt).not.toBeNull();
    const r = refreshQuests(loaded.profile, local(2026, 12, 2));
    expect(r.payouts).toEqual([]);
    expect(r.profile.coins).toBe(save.profile.coins);
  });

  it('migrates a v2 (0.2.0) save to v3 with empty quests, then assigns quests on refresh', () => {
    const v2 = createDefaultSave(TUE) as unknown as Record<string, unknown>;
    v2.schemaVersion = 2;
    const profile = { ...(v2.profile as Record<string, unknown>) };
    delete profile.quests;
    v2.profile = profile;
    const res = migrateSave(v2, TUE);
    if (!res.ok) throw new Error(res.error);
    expect(res.data.schemaVersion).toBe(SCHEMA_VERSION);
    expect(res.issues).toContain('migrated v2 -> v3');
    expect(res.data.profile.quests.daily).toBeNull();
    expect(res.data.profile.migrationLog.find((n) => n.fromVersion === 2)).toMatchObject({
      fromVersion: 2,
      toVersion: 3,
    });
    const r = refreshQuests(res.data.profile, TUE);
    expect(r.profile.quests.daily!.quests).toHaveLength(3);
  });

  it('repairs malformed quest data without inventing progress', () => {
    const save = saveWithQuests();
    const raw = JSON.parse(JSON.stringify(save));
    raw.profile.quests.weekly.quests[1].progress = 1e9; // incomplete quest cannot claim full progress
    raw.profile.quests.daily.quests.push({ junk: true }); // wrong shape -> set dropped and regenerated
    raw.profile.quests.stats.completed = -4;
    const issues: string[] = [];
    const fixed = sanitize(raw, TUE, issues);
    const w = fixed.profile.quests.weekly!.quests[1]!;
    expect(w.completedAt).toBeNull();
    expect(w.progress).toBe(w.target - 1);
    expect(fixed.profile.quests.daily).toBeNull();
    expect(fixed.profile.quests.stats.completed).toBe(0);
    expect(issues).toContain('dropped malformed daily quests (regenerated)');
    // Regenerated for the same period: identical quests, so nothing to farm.
    const again = refreshQuests(fixed.profile, TUE).profile.quests.daily!;
    expect(again.quests.map((q) => q.templateId)).toEqual(save.profile.quests.daily!.quests.map((q) => q.templateId));
  });

  it('drops a Legendary quest found in a daily set', () => {
    const save = saveWithQuests();
    const raw = JSON.parse(JSON.stringify(save));
    raw.profile.quests.daily.quests[2].rarity = 'legendary';
    expect(sanitize(raw, TUE).profile.quests.daily).toBeNull();
  });

  it('keeps the reward history bounded and de-duplicated by quest id', () => {
    let p = refreshQuests(createDefaultSave(TUE).profile, TUE).profile;
    for (let day = 1; day <= 30; day++) {
      const now = local(2026, 12, day, 12);
      p = refreshQuests(p, now).profile;
      for (const q of p.quests.daily!.quests) p = forceComplete(p, q.id, now).profile;
    }
    const ids = p.quests.rewardHistory.map((r) => r.questId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(p.quests.stats.dailyCompleted).toBe(90);
  });
});
