import { QUEST_REWARDS } from '../../src/config/questConfig';
import { levelUpCoins } from '../../src/config/progressionConfig';
import { levelForXp, totalXpForLevel } from '../../src/progression/xpEngine';
import { applyRound } from '../../src/progression/rewardEngine';
import {
  activeQuests,
  completionCount,
  ensureLegendary,
  forceComplete,
  markLegendaryRevealed,
  processQuestEvent,
  refreshQuests,
} from '../../src/quests/questService';
import { grantQuestReward } from '../../src/quests/questRewards';
import type { PlayerProfile } from '../../src/types/player';
import type { QuestInstance } from '../../src/types/quests';
import { profile, round } from '../helpers/profiles';
import { local, roundEvt } from '../helpers/quests';

const TUE = local(2026, 12, 1, 10); // Tuesday; week of Monday 2026-11-30
const fresh = (p: PlayerProfile = profile(), now = TUE) => refreshQuests(p, now).profile;

/** Marks the given quests complete (unpaid), as if tracking just finished them. */
function complete(p: PlayerProfile, ids: string[]): PlayerProfile {
  const done = (q: QuestInstance) => (ids.includes(q.id) ? { ...q, progress: q.target, completedAt: 'X' } : q);
  const qs = p.quests;
  return {
    ...p,
    quests: {
      ...qs,
      daily: qs.daily && { ...qs.daily, quests: qs.daily.quests.map(done) },
      weekly: qs.weekly && {
        ...qs.weekly,
        quests: qs.weekly.quests.map(done),
        legendary: qs.weekly.legendary && done(qs.weekly.legendary),
      },
    },
  };
}

/** Finish all regular weekly quests through the real reward path. */
function finishWeeklyRegulars(p: PlayerProfile, now = TUE): PlayerProfile {
  for (const q of p.quests.weekly!.quests) p = forceComplete(p, q.id, now).profile;
  return p;
}

describe('quest assignment and resets', () => {
  it('assigns a daily and a weekly set on first refresh', () => {
    const r = refreshQuests(profile(), TUE);
    expect(r.changed).toBe(true);
    expect(r.profile.quests.daily!.periodKey).toBe('2026-12-01');
    expect(r.profile.quests.weekly!.periodKey).toBe('2026-11-30');
    expect(r.profile.quests.daily!.quests).toHaveLength(3);
    expect(r.profile.quests.weekly!.quests).toHaveLength(3);
    expect(r.profile.quests.weekly!.legendary).toBeNull();
  });

  it('does not regenerate within the same period (restart, repeated refresh)', () => {
    const p = fresh();
    const again = refreshQuests(p, local(2026, 12, 1, 23, 59));
    expect(again.changed).toBe(false);
    expect(again.profile).toBe(p);
  });

  it('resets daily quests at local midnight and keeps the weekly set', () => {
    let p = fresh();
    p = processQuestEvent(p, roundEvt(), TUE).profile;
    const weeklyBefore = p.quests.weekly;
    const next = refreshQuests(p, local(2026, 12, 2, 0, 0)).profile;
    expect(next.quests.daily!.periodKey).toBe('2026-12-02');
    expect(next.quests.daily!.quests.every((q) => q.progress === 0)).toBe(true);
    expect(next.quests.weekly).toBe(weeklyBefore);
  });

  it('resets weekly quests on Monday at local midnight', () => {
    const p = fresh();
    expect(refreshQuests(p, local(2026, 12, 6, 23, 59)).profile.quests.weekly!.periodKey).toBe('2026-11-30');
    const mon = refreshQuests(p, local(2026, 12, 7, 0, 0)).profile;
    expect(mon.quests.weekly!.periodKey).toBe('2026-12-07');
    expect(mon.quests.weekly!.legendary).toBeNull();
  });

  it('expires unfinished quests without penalty after a long absence', () => {
    let p = fresh();
    p = complete(p, [p.quests.daily!.quests[0]!.id]);
    p = refreshQuests(p, TUE).profile; // sweep pays the completed one
    const coins = p.coins;
    const later = refreshQuests(p, local(2026, 12, 20, 9)).profile;
    expect(later.quests.daily!.periodKey).toBe('2026-12-20');
    expect(later.quests.weekly!.periodKey).toBe('2026-12-14');
    expect(later.quests.stats.expired).toBe(2 + 3); // 2 daily + 3 weekly unfinished
    expect(later.coins).toBe(coins); // nothing taken away
    expect(later.quests.stats.completed).toBe(1);
  });

  it('keeps the newer set when the device clock goes backwards', () => {
    const p = fresh(profile(), local(2026, 12, 3));
    const back = refreshQuests(p, local(2026, 12, 1));
    expect(back.changed).toBe(false);
    expect(back.profile.quests.daily!.periodKey).toBe('2026-12-03');
  });

  it('regenerating the same period yields the same quests (no free rerolls)', () => {
    const a = fresh();
    const b = fresh();
    expect(b.quests.daily!.quests.map((q) => q.templateId)).toEqual(a.quests.daily!.quests.map((q) => q.templateId));
  });
});

describe('automatic progress and rewards', () => {
  it('tracks every active quest from one gameplay event', () => {
    const p = fresh();
    const r = processQuestEvent(p, roundEvt({ wordsFound: 1, wordLengths: [5], score: 300, coins: 3 }), TUE);
    const moved = activeQuests(r.profile.quests).filter((q) => q.progress > 0);
    expect(moved.length).toBeGreaterThan(0);
  });

  it('pays a completed quest exactly once, with fixed rewards', () => {
    let p = fresh();
    const q = p.quests.daily!.quests[0]!;
    p = complete(p, [q.id]);
    const first = grantQuestReward(p, p.quests.daily!.quests[0]!, 'T');
    expect(first.payout).toEqual({ questId: q.id, xp: q.rewardXp, coins: q.rewardCoins, levelUpCoins: 0 });
    // Same quest object again (flag not yet stored): the ledger refuses it.
    const second = grantQuestReward(first.profile, p.quests.daily!.quests[0]!, 'T');
    expect(second.payout).toBeNull();
    expect(second.profile.coins).toBe(first.profile.coins);
  });

  it('ignores multipliers: max XP/Coin Boost pays the same quest reward', () => {
    const base = fresh(profile({ xp: totalXpForLevel(40) }));
    const boosted = { ...base, upgrades: { xpBoost: 10, coinBoost: 10 } };
    const id = base.quests.weekly!.quests[2]!.id;
    const a = forceComplete(base, id, TUE).profile;
    const b = forceComplete(boosted, id, TUE).profile;
    expect(b.xp - boosted.xp).toBe(QUEST_REWARDS.weekly.hard.xp);
    expect(a.xp - base.xp).toBe(b.xp - boosted.xp);
    expect(a.coins - base.coins).toBe(b.coins - boosted.coins);
    expect(b.rewardCarry).toEqual(boosted.rewardCarry); // boost carry untouched
  });

  it('pays normal level-up coins when quest XP crosses a level', () => {
    const start = totalXpForLevel(10) - 10;
    const p = fresh(profile({ xp: start }));
    const q = p.quests.daily!.quests[0]!;
    const r = forceComplete(p, q.id, TUE);
    expect(levelForXp(r.profile.xp)).toBe(10);
    expect(r.outcome.levelUpCoins).toBe(levelUpCoins(10));
    expect(r.profile.coins - p.coins).toBeGreaterThanOrEqual(q.rewardCoins + levelUpCoins(10));
  });

  it('counts an event id once (duplicate submissions)', () => {
    const p = fresh();
    const e = roundEvt({ wordsFound: 5 });
    const once = processQuestEvent(p, e, TUE).profile;
    const twice = processQuestEvent(once, e, TUE);
    expect(twice.profile.quests).toEqual(once.quests);
    expect(twice.outcome.completed).toEqual([]);
  });

  it('completes and rewards through real round events', () => {
    let p = fresh();
    let paid = 0;
    for (let i = 0; i < 40; i++) {
      const r = processQuestEvent(
        p,
        roundEvt({ wordsFound: 25, score: 9000, bestCombo: 6, coins: 60, wordLengths: Array(25).fill(7) }),
        TUE,
      );
      paid += r.outcome.completed.length;
      p = r.profile;
    }
    expect(completionCount(p.quests.daily).done).toBe(3);
    expect(p.quests.stats.completed).toBe(paid);
    expect(p.quests.rewardHistory.map((x) => x.questId)).toEqual([
      ...new Set(p.quests.rewardHistory.map((x) => x.questId)),
    ]);
  });

  it('pays a completed-but-unpaid quest before its set expires', () => {
    let p = fresh();
    p = complete(p, [p.quests.daily!.quests[1]!.id]);
    const r = refreshQuests(p, local(2026, 12, 2, 8));
    expect(r.payouts).toHaveLength(1);
    expect(r.profile.quests.stats.completed).toBe(1);
    expect(r.profile.quests.stats.expired).toBe(2);
  });
});

describe('Legendary weekly quest', () => {
  it('stays hidden until all three regular weekly quests are complete', () => {
    let p = fresh();
    const [a, b, c] = p.quests.weekly!.quests;
    p = forceComplete(p, a!.id, TUE).profile;
    p = forceComplete(p, b!.id, TUE).profile;
    expect(p.quests.weekly!.legendary).toBeNull();
    const r = forceComplete(p, c!.id, TUE);
    expect(r.outcome.legendaryUnlocked?.rarity).toBe('legendary');
    expect(r.profile.quests.weekly!.legendary!.id).toBe('weekly:2026-11-30:L');
    expect(completionCount(r.profile.quests.weekly)).toEqual({ done: 3, total: 4 });
  });

  it('starts at zero progress: the unlocking round does not count', () => {
    let p = fresh();
    const [a, b, c] = p.quests.weekly!.quests;
    p = forceComplete(p, a!.id, TUE).profile;
    p = forceComplete(p, b!.id, TUE).profile;
    // Leave the last one 1 short, then finish it with a big round.
    p = {
      ...p,
      quests: {
        ...p.quests,
        weekly: {
          ...p.quests.weekly!,
          quests: p.quests.weekly!.quests.map((q) => (q.id === c!.id ? { ...q, progress: q.target - 1 } : q)),
        },
      },
    };
    const big = roundEvt({
      wordsFound: 80,
      score: 30_000,
      bestCombo: 10,
      coins: 200,
      wordLengths: Array(80).fill(9),
      mode: c!.objective.mode ?? 'classic',
    });
    const r = processQuestEvent(p, big, local(2026, 12, 3, 18));
    expect(r.outcome.legendaryUnlocked).not.toBeNull();
    const legend = r.profile.quests.weekly!.legendary!;
    expect(legend.progress).toBe(0);
    expect(legend.assignedAt).toBe(local(2026, 12, 3, 18).toISOString());
    // The next round counts.
    const after = processQuestEvent(
      r.profile,
      roundEvt({ wordsFound: 1, wordLengths: [9], score: 2200, coins: 16, mode: legend.objective.mode ?? 'classic' }),
      local(2026, 12, 3, 19),
    );
    expect(after.profile.quests.weekly!.legendary!.progress).toBeGreaterThan(0);
  });

  it('rewards the Legendary once and counts it separately', () => {
    let p = finishWeeklyRegulars(fresh());
    const id = p.quests.weekly!.legendary!.id;
    const before = p.xp;
    const r = forceComplete(p, id, TUE);
    expect(r.profile.xp - before).toBe(QUEST_REWARDS.weekly.legendary.xp);
    expect(r.profile.quests.stats).toMatchObject({ legendaryCompleted: 1, weeklyCompleted: 3, completed: 4 });
    p = forceComplete(r.profile, id, TUE).profile;
    expect(p.xp).toBe(r.profile.xp);
  });

  it('is never created twice and disappears with the weekly reset', () => {
    let p = finishWeeklyRegulars(fresh());
    const legend = p.quests.weekly!.legendary;
    expect(ensureLegendary(p, TUE).unlocked).toBeNull();
    expect(refreshQuests(p, local(2026, 12, 5)).profile.quests.weekly!.legendary).toBe(legend);
    p = refreshQuests(p, local(2026, 12, 7, 0, 1)).profile;
    expect(p.quests.weekly!.legendary).toBeNull();
  });

  it('plays its reveal once', () => {
    let p = finishWeeklyRegulars(fresh());
    expect(p.quests.weekly!.legendaryRevealedAt).toBeNull();
    p = markLegendaryRevealed(p, TUE);
    expect(p.quests.weekly!.legendaryRevealedAt).toBe(TUE.toISOString());
    expect(markLegendaryRevealed(p, local(2026, 12, 2))).toBe(p);
  });
});

describe('achievements and exclusive cosmetics from quests', () => {
  it('unlocks Quest Starter on the first completion', () => {
    const p = fresh();
    const r = forceComplete(p, p.quests.daily!.quests[0]!.id, TUE);
    expect(r.outcome.newAchievements.map((a) => a.id)).toContain('ach.quest_starter');
    expect(r.profile.achievements['ach.quest_starter']).toBeDefined();
  });

  it('unlocks the Laurel avatar with the first Legendary quest', () => {
    const p = finishWeeklyRegulars(fresh());
    const r = forceComplete(p, p.quests.weekly!.legendary!.id, TUE);
    expect(r.outcome.newAchievements.map((a) => a.id)).toContain('ach.legend_hunter');
    expect(r.profile.unlockedItems).toContain('avatar.laurel');
  });

  it('unlocks Expedition (25 quests), Compass (100) and Mythic (10 Legendary) from totals', () => {
    const base = fresh();
    const withStats = (completed: number, legendaryCompleted: number) => ({
      ...base,
      quests: { ...base.quests, stats: { ...base.quests.stats, completed, legendaryCompleted } },
    });
    const id = base.quests.daily!.quests[0]!.id;
    const r = forceComplete(withStats(99, 9), id, TUE).profile; // the 100th quest
    expect(r.unlockedItems).toEqual(expect.arrayContaining(['theme.expedition', 'avatar.compass']));
    expect(r.unlockedItems).not.toContain('theme.mythic');
    const l = finishWeeklyRegulars(withStats(200, 9));
    expect(forceComplete(l, l.quests.weekly!.legendary!.id, TUE).profile.unlockedItems).toContain('theme.mythic');
  });

  it('runs after normal round rewards without changing them', () => {
    const p = fresh();
    const summary = round({ sessionId: 'r-quest-1' });
    const plain = applyRound(p, summary, TUE.toISOString());
    const withQuests = processQuestEvent(plain.profile, roundEvt({ id: 'r-quest-1' }), TUE);
    expect(withQuests.profile.stats).toEqual(plain.profile.stats);
    expect(withQuests.profile.xp - plain.profile.xp).toBe(withQuests.outcome.xp);
  });
});
