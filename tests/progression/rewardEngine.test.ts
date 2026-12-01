import { applyRound } from '../../src/progression/rewardEngine';
import { NOW, profile, round } from '../helpers/profiles';

const iso = NOW.toISOString();
/** A profile that already has the early achievements, so rounds pay no achievement coins. */
const veteran = (patch: Parameters<typeof profile>[0] = {}) =>
  profile({
    achievements: { 'ach.first_word': { unlockedAt: iso } },
    ...patch,
  });

describe('applyRound', () => {
  it('adds coins, XP and lifetime stats', () => {
    const { profile: p, rewards } = applyRound(profile(), round({ coinsFromWords: 12, wordLengths: [3, 4] }), iso);
    expect(rewards.coinsFromWords).toBe(12);
    expect(rewards.xpEarned).toBe(25 + 10 + 15);
    expect(p.xp).toBe(50);
    expect(p.stats.totalGamesPlayed).toBe(1);
    expect(p.stats.totalWordsFound).toBe(5);
    expect(p.stats.gamesByMode.classic).toBe(1);
    expect(rewards.newAchievements.map((a) => a.id)).toContain('ach.first_word');
    expect(p.coins).toBe(12 + rewards.coinsFromAchievements + rewards.coinsFromLevelUps);
  });

  it('never pays the same round twice', () => {
    const r = round();
    const first = applyRound(profile(), r, iso);
    const second = applyRound(first.profile, r, iso);
    expect(second.rewards.alreadyApplied).toBe(true);
    expect(second.profile).toBe(first.profile);
  });

  it('tracks personal bests per mode and the Personal Best achievement only beats a previous record', () => {
    let p = profile();
    const a = applyRound(p, round({ mode: 'blitz', score: 800 }), iso);
    expect(a.rewards.isPersonalBest).toBe(true);
    expect(a.rewards.newAchievements.map((x) => x.id)).not.toContain('ach.personal_best');
    p = a.profile;
    const b = applyRound(p, round({ mode: 'blitz', score: 900 }), iso);
    expect(b.rewards.previousBest).toBe(800);
    expect(b.profile.stats.bestScores.blitz).toBe(900);
    expect(b.profile.stats.bestScores.classic).toBe(0);
    expect(b.rewards.newAchievements.map((x) => x.id)).toContain('ach.personal_best');
    const c = applyRound(b.profile, round({ mode: 'blitz', score: 100 }), iso);
    expect(c.rewards.isPersonalBest).toBe(false);
    expect(c.profile.stats.bestScores.blitz).toBe(900);
  });

  it('levels up and pays fixed level-up coins', () => {
    const { rewards, profile: p } = applyRound(profile({ xp: 190 }), round({ wordLengths: [5] }), iso);
    expect(rewards.levelBefore).toBe(1);
    expect(rewards.levelAfter).toBe(2);
    expect(rewards.coinsFromLevelUps).toBe(20);
    expect(p.xp).toBe(190 + 25 + 20);
  });

  it('pays every level crossed in one round', () => {
    const { rewards } = applyRound(veteran({ xp: 0 }), round({ wordLengths: Array(40).fill(9) }), iso);
    // 25 + 40 x 40 = 1625 XP -> level 8 (1440) but not 9 (1712)
    expect(rewards.levelAfter).toBe(8);
    expect(rewards.coinsFromLevelUps).toBe(3 * 20 + 4 * 30); // levels 2-4 pay 20, 5-8 pay 30
  });

  it('keeps the longest word and best combo', () => {
    const p1 = applyRound(profile(), round({ longestWord: 'beautiful', bestCombo: 4 }), iso).profile;
    const p2 = applyRound(p1, round({ longestWord: 'cat', bestCombo: 1 }), iso).profile;
    expect(p2.stats.longestWord).toBe('beautiful');
    expect(p2.stats.bestCombo).toBe(4);
  });

  it('remembers only a bounded number of processed rounds', () => {
    let p = profile();
    for (let i = 0; i < 60; i++) p = applyRound(p, round(), iso).profile;
    expect(p.processedRounds.length).toBe(50);
  });
});

describe('upgrade multipliers in round rewards', () => {
  const r = () => round({ coinsFromWords: 37, wordLengths: [3, 3, 4, 5, 6], score: 1234 });
  // base XP = 25 + 10 + 10 + 15 + 20 + 25 = 105

  it('boosts word coins and round XP, carrying fractions', () => {
    const { profile: p, rewards } = applyRound(veteran({ upgrades: { xpBoost: 1, coinBoost: 1 } }), r(), iso);
    expect(rewards.xpBase).toBe(105);
    expect(rewards.xpEarned).toBe(115); // 115.5 -> 115, carry 50
    expect(rewards.xpBonus).toBe(10);
    expect(rewards.coinsBase).toBe(37);
    expect(rewards.coinsFromWords).toBe(40); // 40.7 -> 40, carry 70
    expect(rewards.coinsBonus).toBe(3);
    expect(p.rewardCarry).toEqual({ xp: 50, coins: 70 });
    expect(rewards.xpMultiplier).toBeCloseTo(1.1);
  });

  it('uses the carry on the next round', () => {
    const p0 = veteran({ upgrades: { xpBoost: 1, coinBoost: 1 }, rewardCarry: { xp: 50, coins: 70 } });
    const { profile: p, rewards } = applyRound(p0, r(), iso);
    expect(rewards.xpEarned).toBe(116); // 115.5 + 0.5
    expect(rewards.coinsFromWords).toBe(41); // 40.7 + 0.7 = 41.4
    expect(p.rewardCarry).toEqual({ xp: 0, coins: 40 });
  });

  it('doubles rewards at max tier', () => {
    const { rewards } = applyRound(veteran({ upgrades: { xpBoost: 10, coinBoost: 10 } }), r(), iso);
    expect(rewards.xpEarned).toBe(210);
    expect(rewards.coinsFromWords).toBe(74);
  });

  it('never changes the score', () => {
    const plain = applyRound(veteran(), r(), iso).profile;
    const boosted = applyRound(veteran({ upgrades: { xpBoost: 10, coinBoost: 10 } }), r(), iso).profile;
    expect(boosted.stats.bestScores.classic).toBe(1234);
    expect(plain.stats.bestScores.classic).toBe(1234);
  });

  it('does not boost achievement or level-up bonuses', () => {
    const p0 = profile({ xp: 190, upgrades: { xpBoost: 10, coinBoost: 10 } });
    const { rewards } = applyRound(p0, round({ coinsFromWords: 0, wordLengths: [3] }), iso);
    expect(rewards.coinsFromAchievements).toBe(10); // First Word, unboosted
    expect(rewards.coinsFromLevelUps).toBe(20); // level 2, unboosted
    expect(rewards.coinsFromWords).toBe(0);
    expect(rewards.totalCoins).toBe(30);
  });
});
