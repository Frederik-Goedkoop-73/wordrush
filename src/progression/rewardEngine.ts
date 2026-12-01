/**
 * Applies a finished round to the player profile: stats, personal bests, XP,
 * levels, coins and achievements, in that order. Pure and idempotent per
 * round id (processedRounds), so a crash-and-retry can never pay twice.
 */
import { ACHIEVEMENTS } from '../config/achievementConfig';
import { levelUpCoins, PROCESSED_ROUNDS_MEMORY } from '../config/progressionConfig';
import type { RoundSummary } from '../engine/gameEngine';
import type { AchievementDefinition } from '../types/achievements';
import type { PlayerProfile } from '../types/player';
import { evaluateAchievements, type AchievementContext } from './achievementEngine';
import { levelForXp, xpForRound } from './xpEngine';

export interface RoundRewards {
  alreadyApplied: boolean;
  xpEarned: number;
  coinsFromWords: number;
  coinsFromAchievements: number;
  coinsFromLevelUps: number;
  totalCoins: number;
  levelBefore: number;
  levelAfter: number;
  previousBest: number;
  isPersonalBest: boolean;
  newAchievements: AchievementDefinition[];
}

export function applyRound(
  profile: PlayerProfile,
  round: RoundSummary,
  nowIso: string,
  definitions: readonly AchievementDefinition[] = ACHIEVEMENTS,
): { profile: PlayerProfile; rewards: RoundRewards } {
  const levelBefore = levelForXp(profile.xp);
  const previousBest = profile.stats.bestScores[round.mode];
  if (profile.processedRounds.includes(round.sessionId)) {
    return {
      profile,
      rewards: {
        alreadyApplied: true,
        xpEarned: 0,
        coinsFromWords: 0,
        coinsFromAchievements: 0,
        coinsFromLevelUps: 0,
        totalCoins: 0,
        levelBefore,
        levelAfter: levelBefore,
        previousBest,
        isPersonalBest: false,
        newAchievements: [],
      },
    };
  }

  const s = profile.stats;
  const isPersonalBest = round.score > previousBest;
  const stats = {
    ...s,
    totalWordsFound: s.totalWordsFound + round.wordsFound,
    totalGamesPlayed: s.totalGamesPlayed + 1,
    totalPlayTimeMs: s.totalPlayTimeMs + round.playTimeMs,
    longestWord: round.longestWord.length > s.longestWord.length ? round.longestWord : s.longestWord,
    bestCombo: Math.max(s.bestCombo, round.bestCombo),
    bestScores: { ...s.bestScores, [round.mode]: Math.max(previousBest, round.score) },
    gamesByMode: { ...s.gamesByMode, [round.mode]: s.gamesByMode[round.mode] + 1 },
  };

  const xpEarned = xpForRound(round.wordLengths);
  const xp = profile.xp + xpEarned;
  const levelAfter = levelForXp(xp);
  let coinsFromLevelUps = 0;
  for (let l = levelBefore + 1; l <= levelAfter; l++) coinsFromLevelUps += levelUpCoins(l);

  let next: PlayerProfile = {
    ...profile,
    stats,
    xp,
    coins: profile.coins + round.coinsFromWords + coinsFromLevelUps,
    processedRounds: [...profile.processedRounds, round.sessionId].slice(-PROCESSED_ROUNDS_MEMORY),
  };

  const ctx: AchievementContext = {
    profile: next,
    round,
    // Only a *previous* record can be beaten: the first ever game does not count.
    personalBestBeaten: isPersonalBest && previousBest > 0,
  };
  const unlocked = evaluateAchievements(definitions, ctx);
  const unlockResult = grantAchievements(next, unlocked, nowIso);
  next = unlockResult.profile;

  return {
    profile: next,
    rewards: {
      alreadyApplied: false,
      xpEarned,
      coinsFromWords: round.coinsFromWords,
      coinsFromAchievements: unlockResult.coins,
      coinsFromLevelUps,
      totalCoins: round.coinsFromWords + coinsFromLevelUps + unlockResult.coins,
      levelBefore,
      levelAfter,
      previousBest,
      isPersonalBest,
      newAchievements: unlocked,
    },
  };
}

/** Marks achievements unlocked (once) and adds their bonus coins. */
export function grantAchievements(
  profile: PlayerProfile,
  defs: readonly AchievementDefinition[],
  nowIso: string,
): { profile: PlayerProfile; coins: number } {
  const fresh = defs.filter((d) => !profile.achievements[d.id]);
  if (fresh.length === 0) return { profile, coins: 0 };
  const achievements = { ...profile.achievements };
  let coins = 0;
  for (const d of fresh) {
    achievements[d.id] = { unlockedAt: nowIso };
    coins += d.rewardCoins;
  }
  return { profile: { ...profile, achievements, coins: profile.coins + coins }, coins };
}
