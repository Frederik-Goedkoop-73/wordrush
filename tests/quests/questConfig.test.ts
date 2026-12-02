import { QUEST_REWARDS, QUEST_SLOTS, QUEST_TEMPLATES } from '../../src/config/questConfig';
import { objectiveKey, poolFor } from '../../src/quests/questGenerator';

describe('quest configuration integrity', () => {
  it('has unique, namespaced template ids', () => {
    const ids = QUEST_TEMPLATES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^quest\.[a-z0-9_]+$/);
  });

  it('never offers Legendary targets for daily quests', () => {
    for (const t of QUEST_TEMPLATES) {
      expect(Object.keys(t.targets.daily ?? {})).not.toContain('legendary');
    }
    expect(QUEST_SLOTS.daily).not.toContain('legendary');
    expect(QUEST_SLOTS.weekly).not.toContain('legendary');
    expect(Object.keys(QUEST_REWARDS.daily)).toEqual(['common', 'hard']);
  });

  it('uses exactly two Common and one Hard slot per period', () => {
    for (const p of ['daily', 'weekly'] as const) {
      expect([...QUEST_SLOTS[p]].sort()).toEqual(['common', 'common', 'hard']);
    }
  });

  it('has positive whole-number targets and rewards', () => {
    for (const t of QUEST_TEMPLATES) {
      expect(t.text).toContain('{n}');
      const all = [...Object.values(t.targets.daily ?? {}), ...Object.values(t.targets.weekly ?? {})].flat();
      expect(all.length).toBeGreaterThan(0);
      for (const n of all) expect(Number.isInteger(n) && n > 0).toBe(true);
    }
    const rewards = [...Object.values(QUEST_REWARDS.daily), ...Object.values(QUEST_REWARDS.weekly)];
    for (const r of rewards) expect(r.xp > 0 && r.coins > 0).toBe(true);
  });

  it('rewards rise with difficulty and period', () => {
    expect(QUEST_REWARDS.daily.hard.xp).toBeGreaterThan(QUEST_REWARDS.daily.common.xp);
    expect(QUEST_REWARDS.weekly.common.xp).toBeGreaterThan(QUEST_REWARDS.daily.hard.xp);
    expect(QUEST_REWARDS.weekly.legendary.xp).toBeGreaterThan(QUEST_REWARDS.weekly.hard.xp);
    expect(QUEST_REWARDS.weekly.legendary.coins).toBeGreaterThan(QUEST_REWARDS.weekly.hard.coins);
  });

  it('has enough distinct objectives to always fill a set without repeats', () => {
    for (const p of ['daily', 'weekly'] as const) {
      const keys = (r: 'common' | 'hard') => new Set(poolFor(p, r).map((t) => objectiveKey(t.objective)));
      expect(keys('common').size).toBeGreaterThanOrEqual(3);
      expect(keys('hard').size).toBeGreaterThanOrEqual(3);
    }
    // Legendary must differ from three regular weekly objectives.
    expect(new Set(poolFor('weekly', 'legendary').map((t) => objectiveKey(t.objective))).size).toBeGreaterThanOrEqual(
      4,
    );
    expect(poolFor('daily', 'legendary')).toEqual([]);
  });
});
