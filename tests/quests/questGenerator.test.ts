import { QUEST_REWARDS, QUEST_TEMPLATES } from '../../src/config/questConfig';
import { generateLegendary, generateQuestSet, generateWeeklySet, objectiveKey } from '../../src/quests/questGenerator';
import type { QuestTemplate } from '../../src/types/quests';
import { local } from '../helpers/quests';

const NOW = local(2026, 12, 1);
const days = Array.from({ length: 400 }, (_, i) => {
  const d = new Date(2026, 0, 1 + i);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
});

describe('quest generation', () => {
  it('generates exactly three daily quests: two Common and one Hard', () => {
    for (const key of days.slice(0, 100)) {
      const set = generateQuestSet({ playerId: 'p1', period: 'daily', periodKey: key, now: NOW });
      expect(set.quests).toHaveLength(3);
      expect(set.quests.map((q) => q.rarity)).toEqual(['common', 'common', 'hard']);
      expect(set.quests.every((q) => q.period === 'daily' && q.progress === 0 && !q.completedAt)).toBe(true);
    }
  });

  it('generates exactly three initial weekly quests (2 Common, 1 Hard) and no Legendary', () => {
    const set = generateWeeklySet({ playerId: 'p1', periodKey: '2026-11-30', now: NOW });
    expect(set.quests.map((q) => q.rarity)).toEqual(['common', 'common', 'hard']);
    expect(set.legendary).toBeNull();
  });

  it('never puts a Legendary quest in a daily set', () => {
    for (const key of days) {
      for (const pid of ['a', 'b', 'c']) {
        const set = generateQuestSet({ playerId: pid, period: 'daily', periodKey: key, now: NOW });
        expect(set.quests.some((q) => q.rarity === 'legendary')).toBe(false);
      }
    }
  });

  it('never repeats an objective inside a set (incl. the Legendary)', () => {
    for (const key of days) {
      const d = generateQuestSet({ playerId: 'x', period: 'daily', periodKey: key, now: NOW });
      expect(new Set(d.quests.map((q) => objectiveKey(q.objective))).size).toBe(3);
      const w = generateWeeklySet({ playerId: 'x', periodKey: key, now: NOW });
      const l = generateLegendary(w, 'x', NOW);
      expect(new Set([...w.quests, l].map((q) => objectiveKey(q.objective))).size).toBe(4);
    }
  });

  it('is deterministic per player and period (no rerolls by regenerating)', () => {
    const a = generateQuestSet({ playerId: 'p1', period: 'daily', periodKey: '2026-12-01', now: NOW });
    const b = generateQuestSet({
      playerId: 'p1',
      period: 'daily',
      periodKey: '2026-12-01',
      now: local(2026, 12, 1, 23),
    });
    expect(b.quests.map((q) => [q.id, q.templateId, q.target])).toEqual(
      a.quests.map((q) => [q.id, q.templateId, q.target]),
    );
    const other = days.map((k) => generateQuestSet({ playerId: 'p2', period: 'daily', periodKey: k, now: NOW }));
    expect(new Set(other.map((s) => s.quests.map((q) => q.templateId).join())).size).toBeGreaterThan(5);
  });

  it('snapshots fixed rewards and target text from config', () => {
    const set = generateWeeklySet({ playerId: 'p1', periodKey: '2026-11-30', now: NOW });
    const [c, , h] = set.quests;
    expect([c!.rewardXp, c!.rewardCoins]).toEqual([QUEST_REWARDS.weekly.common.xp, QUEST_REWARDS.weekly.common.coins]);
    expect([h!.rewardXp, h!.rewardCoins]).toEqual([QUEST_REWARDS.weekly.hard.xp, QUEST_REWARDS.weekly.hard.coins]);
    const l = generateLegendary(set, 'p1', NOW);
    expect(l.rarity).toBe('legendary');
    expect(l.id).toBe('weekly:2026-11-30:L');
    expect([l.rewardXp, l.rewardCoins]).toEqual([
      QUEST_REWARDS.weekly.legendary.xp,
      QUEST_REWARDS.weekly.legendary.coins,
    ]);
    for (const q of [...set.quests, l]) {
      const t = QUEST_TEMPLATES.find((x) => x.id === q.templateId)!;
      expect(q.objectiveText).not.toContain('{n}');
      expect(t.targets.weekly?.[q.rarity]).toContain(q.target);
    }
  });

  it('prefers templates not used in the previous period', () => {
    let overlap = 0;
    for (let i = 1; i < 100; i++) {
      const prev = generateQuestSet({ playerId: 'v', period: 'daily', periodKey: days[i - 1]!, now: NOW });
      const ids = prev.quests.map((q) => q.templateId);
      const next = generateQuestSet({
        playerId: 'v',
        period: 'daily',
        periodKey: days[i]!,
        now: NOW,
        previousTemplateIds: ids,
      });
      overlap += next.quests.filter((q) => ids.includes(q.templateId)).length;
    }
    expect(overlap).toBe(0); // the pools are large enough to always avoid repeats
  });

  it('is driven by templates: a custom template set is honoured', () => {
    const custom: QuestTemplate[] = [
      {
        id: 'quest.t1',
        title: 'A',
        text: 'A {n}',
        objective: { type: 'words_found' },
        targets: { daily: { common: [5] } },
      },
      {
        id: 'quest.t2',
        title: 'B',
        text: 'B {n}',
        objective: { type: 'rounds_played' },
        targets: { daily: { common: [2] } },
      },
      { id: 'quest.t3', title: 'C', text: 'C {n}', objective: { type: 'combo' }, targets: { daily: { hard: [3] } } },
    ];
    const set = generateQuestSet({
      playerId: 'p',
      period: 'daily',
      periodKey: '2026-12-01',
      now: NOW,
      templates: custom,
    });
    expect(set.quests.map((q) => q.templateId).sort()).toEqual(['quest.t1', 'quest.t2', 'quest.t3']);
    expect(set.quests.find((q) => q.templateId === 'quest.t1')!.objectiveText).toBe('A 5');
  });

  it('fails loudly when config cannot fill a set without duplicates', () => {
    const bad: QuestTemplate[] = [
      {
        id: 'quest.x',
        title: 'X',
        text: '{n}',
        objective: { type: 'words_found' },
        targets: { daily: { common: [5], hard: [9] } },
      },
    ];
    expect(() =>
      generateQuestSet({ playerId: 'p', period: 'daily', periodKey: '2026-12-01', now: NOW, templates: bad }),
    ).toThrow(/no template left/);
  });
});
