import { applyRound } from '../../src/progression/rewardEngine';
import { NOW, profile, round } from '../helpers/profiles';

const iso = NOW.toISOString();

describe('applyRound', () => {
  it('adds coins, XP and lifetime stats', () => {
    const { profile: p, rewards } = applyRound(profile(), round({ coinsFromWords: 12, wordLengths: [3, 4] }), iso);
    expect(rewards.coinsFromWords).toBe(12);
    expect(rewards.xpEarned).toBe(25 + 10 + 15);
    expect(p.xp).toBe(50);
    expect(p.stats.totalGamesPlayed).toBe(1);
    expect(p.stats.totalWordsFound).toBe(5);
    expect(p.stats.gamesByMode.classic).toBe(1);
    // First Word achievement (+10) included in coins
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

  it('levels up and pays level-up coins', () => {
    const { rewards, profile: p } = applyRound(profile({ xp: 190 }), round({ wordLengths: [5] }), iso);
    expect(rewards.levelBefore).toBe(1);
    expect(rewards.levelAfter).toBe(2);
    expect(rewards.coinsFromLevelUps).toBe(20);
    expect(p.xp).toBe(190 + 25 + 20);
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
