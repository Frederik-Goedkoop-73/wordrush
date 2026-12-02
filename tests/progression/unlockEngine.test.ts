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
      ['avatar.dragon', 'avatar.owl', 'avatar.raccoon', 'avatar.astronaut', 'theme.synthwave'].sort(),
    );
  });

  it('grants achievement exclusives when the achievement is unlocked', () => {
    const p = profile({ achievements: { 'ach.centurion': { unlockedAt: iso } } });
    expect(reconcileUnlocks(p).unlocked.map((c) => c.id)).toEqual(['theme.celestial']);
  });

  it('a round that unlocks an achievement also grants its exclusive cosmetic', () => {
    const { profile: p, rewards } = applyRound(profile(), round({ longestWord: 'wonderful' }), iso);
    expect(rewards.newAchievements.map((a) => a.id)).toContain('ach.word_giant');
    expect(rewards.newCosmetics.map((c) => c.id)).toContain('avatar.wizard');
    expect(p.unlockedItems).toContain('avatar.wizard');
  });

  it('chains: a collection achievement can unlock an exclusive which counts towards the next', () => {
    // 4 level rewards + 6 purchases = 10 -> Curator -> avatar.ghost (11th)
    let p = profile({ coins: 1e6, xp: totalXpForLevel(30) });
    p = reconcileUnlocks(p).profile; // owl, raccoon, astronaut, synthwave (4)
    for (const id of ['avatar.dog', 'avatar.frog', 'avatar.penguin', 'avatar.robot', 'avatar.fox', 'theme.sage']) {
      const r = purchaseItem(p, id);
      if (!r.ok) throw new Error(`${id}: ${r.error}`);
      p = r.profile;
    }
    const settled = settleProgress(p, {}, iso);
    expect(settled.achievements.map((a) => a.id)).toEqual(expect.arrayContaining(['ach.collector', 'ach.curator']));
    expect(settled.cosmetics.map((c) => c.id)).toContain('avatar.ghost');
    // Idempotent
    const again = settleProgress(settled.profile, {}, iso);
    expect(again.achievements).toEqual([]);
    expect(again.cosmetics).toEqual([]);
    expect(again.coins).toBe(0);
  });

  it('Collector counts purchased and earned cosmetics but not starters', () => {
    let p = profile({ coins: 100_000 });
    const toBuy = ['avatar.dog', 'avatar.frog', 'theme.sage', 'avatar.penguin', 'theme.forest'];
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
