import { ACHIEVEMENTS } from '../../src/config/achievementConfig';
import { achievementProgress, evaluateAchievements, maxWordsInWindow } from '../../src/progression/achievementEngine';
import { applyRound } from '../../src/progression/rewardEngine';
import { NOW, profile, round } from '../helpers/profiles';

const ids = (defs: { id: string }[]) => defs.map((d) => d.id).sort();
const iso = NOW.toISOString();

describe('achievement engine', () => {
  it('defines all 12 initial achievements with unique stable ids', () => {
    expect(ACHIEVEMENTS).toHaveLength(12);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(12);
  });

  it('sliding window counts words within a time window', () => {
    expect(maxWordsInWindow([0, 1000, 2000, 9000, 10000, 30000], 10_000)).toBe(5);
    expect(maxWordsInWindow([0, 11_000, 22_000], 10_000)).toBe(1);
    expect(maxWordsInWindow([], 10_000)).toBe(0);
  });

  it('unlocks round-based achievements', () => {
    const r = round({
      acceptedAtMs: [1000, 3000, 5000, 7000, 9000],
      longestWord: 'kitchens',
      bestCombo: 5,
      score: 5200,
      wordsFound: 5,
    });
    const { rewards } = applyRound(profile(), r, iso);
    expect(ids(rewards.newAchievements)).toEqual(
      [
        'ach.combo_king',
        'ach.first_word',
        'ach.high_roller',
        'ach.long_shot',
        'ach.perfect_start',
        'ach.speed_demon',
      ].sort(),
    );
  });

  it('High Roller requires Classic mode', () => {
    const { rewards } = applyRound(profile(), round({ mode: 'zen', score: 9000 }), iso);
    expect(ids(rewards.newAchievements)).not.toContain('ach.high_roller');
  });

  it('never unlocks the same achievement twice', () => {
    const first = applyRound(profile(), round(), iso);
    expect(ids(first.rewards.newAchievements)).toContain('ach.first_word');
    const second = applyRound(first.profile, round(), iso);
    expect(ids(second.rewards.newAchievements)).not.toContain('ach.first_word');
    expect(evaluateAchievements(ACHIEVEMENTS, { profile: second.profile }).map((a) => a.id)).not.toContain(
      'ach.first_word',
    );
  });

  it('awards bonus coins once', () => {
    const first = applyRound(profile(), round({ coinsFromWords: 0 }), iso);
    expect(first.rewards.coinsFromAchievements).toBe(10);
  });

  it('counts lifetime words across rounds (Word Hunter at 100)', () => {
    let p = profile();
    let unlocked: string[] = [];
    for (let i = 0; i < 20; i++) {
      const r = applyRound(p, round({ wordsFound: 5 }), iso);
      p = r.profile;
      unlocked = unlocked.concat(r.rewards.newAchievements.map((a) => a.id));
    }
    expect(unlocked.filter((x) => x === 'ach.word_hunter')).toHaveLength(1);
  });

  it('reports progress', () => {
    const p = profile({ stats: { ...profile().stats, totalWordsFound: 42 } });
    const def = ACHIEVEMENTS.find((a) => a.id === 'ach.word_hunter');
    expect(def && achievementProgress(def, p)).toEqual({ current: 42, target: 100 });
  });
});
