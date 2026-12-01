import { ACHIEVEMENTS } from '../../src/config/achievementConfig';
import { evaluateAchievements } from '../../src/progression/achievementEngine';
import { applyRound, settleProgress } from '../../src/progression/rewardEngine';
import { purchaseItem } from '../../src/progression/shopEngine';
import { reconcileUnlocks } from '../../src/progression/unlockEngine';
import { totalXpForLevel } from '../../src/progression/xpEngine';
import { NOW, profile, round } from '../helpers/profiles';

const iso = NOW.toISOString();

describe('automatic unlocks', () => {
  it('grants level rewards on reaching the level, once', () => {
    expect(reconcileUnlocks(profile({ xp: totalXpForLevel(5) - 1 })).unlocked).toEqual([]);
    const r = reconcileUnlocks(profile({ xp: totalXpForLevel(5) }));
    expect(r.unlocked.map((c) => c.id)).toEqual(['avatar.owl']);
    expect(reconcileUnlocks(r.profile).unlocked).toEqual([]);
    expect(reconcileUnlocks(r.profile).profile).toBe(r.profile);
  });

  it('grants several level rewards when crossing many levels', () => {
    const r = reconcileUnlocks(profile({ xp: totalXpForLevel(40) }));
    expect(r.unlocked.map((c) => c.id).sort()).toEqual(
      ['avatar.dragon', 'avatar.owl', 'avatar.rocket', 'theme.ember'].sort(),
    );
  });

  it('grants achievement exclusives when the achievement is unlocked', () => {
    const p = profile({ achievements: { 'ach.centurion': { unlockedAt: iso } } });
    expect(reconcileUnlocks(p).unlocked.map((c) => c.id)).toEqual(['theme.nebula']);
  });

  it('a round that unlocks an achievement also grants its exclusive cosmetic', () => {
    const { profile: p, rewards } = applyRound(profile(), round({ longestWord: 'wonderful' }), iso);
    expect(rewards.newAchievements.map((a) => a.id)).toContain('ach.word_giant');
    expect(rewards.newCosmetics.map((c) => c.id)).toContain('avatar.giant');
    expect(p.unlockedItems).toContain('avatar.giant');
  });

  it('chains: a collection achievement can unlock an exclusive which counts towards the next', () => {
    // 3 level rewards + 7 purchases = 10 -> Curator -> avatar.curator (11th)
    let p = profile({ coins: 1e6, xp: totalXpForLevel(30) });
    p = reconcileUnlocks(p).profile; // owl, rocket, ember (3)
    for (const id of [
      'avatar.comet',
      'avatar.leaf',
      'avatar.wave',
      'avatar.crown',
      'avatar.fox',
      'theme.aurora',
      'theme.plum',
    ]) {
      const r = purchaseItem(p, id);
      if (!r.ok) throw new Error(`${id}: ${r.error}`);
      p = r.profile;
    }
    const settled = settleProgress(p, {}, iso);
    expect(settled.achievements.map((a) => a.id)).toEqual(expect.arrayContaining(['ach.collector', 'ach.curator']));
    expect(settled.cosmetics.map((c) => c.id)).toContain('avatar.curator');
    // Idempotent
    const again = settleProgress(settled.profile, {}, iso);
    expect(again.achievements).toEqual([]);
    expect(again.cosmetics).toEqual([]);
    expect(again.coins).toBe(0);
  });

  it('Collector counts purchased and earned cosmetics but not starters', () => {
    let p = profile({ coins: 100_000 });
    const toBuy = ['avatar.comet', 'avatar.leaf', 'theme.aurora', 'avatar.wave', 'theme.plum'];
    p = { ...p, xp: totalXpForLevel(5) - 1 };
    for (const [i, id] of toBuy.entries()) {
      if (i === 3) p = reconcileUnlocks({ ...p, xp: totalXpForLevel(5) }).profile; // + avatar.owl (level reward)
      const r = purchaseItem(p, id);
      if (!r.ok) throw new Error(`${id}: ${r.error}`);
      p = r.profile;
      const unlocked = evaluateAchievements(ACHIEVEMENTS, { profile: p }).map((a) => a.id);
      // owned non-starters after each step: 1, 2, 3, 5 (4 + owl), 6
      expect(unlocked.includes('ach.collector')).toBe(i >= 3);
    }
  });
});
