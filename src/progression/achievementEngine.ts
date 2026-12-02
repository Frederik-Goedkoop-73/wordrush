/**
 * Evaluates achievement conditions. Definitions come from config; this file
 * only knows how to test each condition type. Already-unlocked achievements
 * are never returned again, which makes evaluation idempotent.
 */
import { DEFAULT_COSMETIC_IDS, findCosmetic } from '../config/cosmeticConfig';
import type { RoundSummary } from '../engine/gameEngine';
import type { AchievementCondition, AchievementDefinition, AchievementProgress } from '../types/achievements';
import type { PlayerProfile } from '../types/player';

export interface AchievementContext {
  /** Profile with this round's stats already applied. */
  profile: PlayerProfile;
  /** The round just played, if evaluation follows a round. */
  round?: RoundSummary;
  /** True when this round set a new personal best (beating a previous one > 0). */
  personalBestBeaten?: boolean;
}

/** Max number of timestamps inside any window of `windowMs` (sliding window). */
export function maxWordsInWindow(timesMs: readonly number[], windowMs: number): number {
  const t = timesMs.slice().sort((a, b) => a - b);
  let best = 0;
  let start = 0;
  for (let end = 0; end < t.length; end++) {
    while ((t[end] as number) - (t[start] as number) > windowMs) start++;
    best = Math.max(best, end - start + 1);
  }
  return best;
}

export function isConditionMet(c: AchievementCondition, ctx: AchievementContext): boolean {
  const { profile, round } = ctx;
  switch (c.type) {
    case 'lifetime_words':
      return profile.stats.totalWordsFound >= c.count;
    case 'word_length':
      return profile.stats.longestWord.length >= c.length;
    case 'words_within_window':
      return !!round && maxWordsInWindow(round.acceptedAtMs, c.windowMs) >= c.count;
    case 'words_in_opening':
      return !!round && round.acceptedAtMs.filter((t) => t <= c.windowMs).length >= c.count;
    case 'combo':
      return profile.stats.bestCombo >= c.count;
    case 'score_in_mode':
      return profile.stats.bestScores[c.mode] >= c.score;
    case 'games_played':
      return profile.stats.totalGamesPlayed >= c.count;
    case 'items_unlocked':
      // Starter items do not count towards "unlocking".
      return collectedCount(profile) >= c.count;
    case 'personal_best':
      return ctx.personalBestBeaten === true;
    case 'quests_completed':
      return (profile.quests?.stats.completed ?? 0) >= c.count;
    case 'legendary_quests_completed':
      return (profile.quests?.stats.legendaryCompleted ?? 0) >= c.count;
  }
}

export function evaluateAchievements(
  definitions: readonly AchievementDefinition[],
  ctx: AchievementContext,
): AchievementDefinition[] {
  return definitions.filter((d) => !ctx.profile.achievements[d.id] && isConditionMet(d.condition, ctx));
}

/** Progress towards an achievement for the Achievements screen. */
export function achievementProgress(def: AchievementDefinition, profile: PlayerProfile): AchievementProgress {
  const done = !!profile.achievements[def.id];
  const c = def.condition;
  const clamp = (cur: number, target: number) => ({ current: done ? target : Math.min(cur, target), target });
  switch (c.type) {
    case 'lifetime_words':
      return clamp(profile.stats.totalWordsFound, c.count);
    case 'word_length':
      return clamp(profile.stats.longestWord.length, c.length);
    case 'combo':
      return clamp(profile.stats.bestCombo, c.count);
    case 'score_in_mode':
      return clamp(profile.stats.bestScores[c.mode], c.score);
    case 'games_played':
      return clamp(profile.stats.totalGamesPlayed, c.count);
    case 'items_unlocked':
      return clamp(collectedCount(profile), c.count);
    case 'quests_completed':
      return clamp(profile.quests?.stats.completed ?? 0, c.count);
    case 'legendary_quests_completed':
      return clamp(profile.quests?.stats.legendaryCompleted ?? 0, c.count);
    default:
      return { current: done ? 1 : 0, target: 1 };
  }
}

const DEFAULT_IDS: ReadonlySet<string> = new Set(DEFAULT_COSMETIC_IDS);

/** Non-starter avatars and themes owned, however they were obtained. */
export function collectedCount(profile: PlayerProfile): number {
  return profile.unlockedItems.filter((id) => !DEFAULT_IDS.has(id) && !!findCosmetic(id)).length;
}
