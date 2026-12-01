/**
 * Applies a finished round to the player profile, in this order:
 *   1. lifetime stats and personal bests
 *   2. XP and word coins, multiplied by the XP/Coin Boost upgrades with a
 *      fractional carry (exact, never lost)
 *   3. fixed level-up coins (not boosted)
 *   4. achievements (fixed coins, not boosted) and automatic cosmetic
 *      unlocks, repeated until stable (an unlock can complete a collection
 *      achievement, which can unlock an exclusive cosmetic)
 * Pure and idempotent per round id (processedRounds), so a crash-and-retry
 * can never pay twice. Score is read, never modified.
 */
import { ACHIEVEMENTS } from '../config/achievementConfig';
import { levelUpCoins, PROCESSED_ROUNDS_MEMORY } from '../config/progressionConfig';
import type { RoundSummary } from '../engine/gameEngine';
import type { AchievementDefinition } from '../types/achievements';
import type { PlayerProfile } from '../types/player';
import type { CosmeticDefinition } from '../types/progression';
import { evaluateAchievements, type AchievementContext } from './achievementEngine';
import { reconcileUnlocks } from './unlockEngine';
import { applyMultiplier, multiplierPercent, upgradeTier } from './upgradeEngine';
import { levelForXp, xpForRound } from './xpEngine';

export interface RoundRewards {
  alreadyApplied: boolean;
  /** Total XP added (base + boost). */
  xpEarned: number;
  xpBase: number;
  xpBonus: number;
  /** Word coins paid (base + boost). */
  coinsFromWords: number;
  coinsBase: number;
  coinsBonus: number;
  coinsFromAchievements: number;
  coinsFromLevelUps: number;
  totalCoins: number;
  xpMultiplier: number;
  coinMultiplier: number;
  levelBefore: number;
  levelAfter: number;
  previousBest: number;
  isPersonalBest: boolean;
  newAchievements: AchievementDefinition[];
  newCosmetics: CosmeticDefinition[];
}

function emptyRewards(profile: PlayerProfile, previousBest: number): RoundRewards {
  const level = levelForXp(profile.xp);
  return {
    alreadyApplied: true,
    xpEarned: 0,
    xpBase: 0,
    xpBonus: 0,
    coinsFromWords: 0,
    coinsBase: 0,
    coinsBonus: 0,
    coinsFromAchievements: 0,
    coinsFromLevelUps: 0,
    totalCoins: 0,
    xpMultiplier: 1,
    coinMultiplier: 1,
    levelBefore: level,
    levelAfter: level,
    previousBest,
    isPersonalBest: false,
    newAchievements: [],
    newCosmetics: [],
  };
}

export function applyRound(
  profile: PlayerProfile,
  round: RoundSummary,
  nowIso: string,
  definitions: readonly AchievementDefinition[] = ACHIEVEMENTS,
): { profile: PlayerProfile; rewards: RoundRewards } {
  const previousBest = profile.stats.bestScores[round.mode];
  if (profile.processedRounds.includes(round.sessionId)) {
    return { profile, rewards: emptyRewards(profile, previousBest) };
  }
  const levelBefore = levelForXp(profile.xp);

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

  // Normal gameplay rewards, boosted.
  const xpPct = multiplierPercent(upgradeTier(profile, 'xpBoost'));
  const coinPct = multiplierPercent(upgradeTier(profile, 'coinBoost'));
  const xpBase = xpForRound(round.wordLengths);
  const coinsBase = Math.max(0, Math.floor(round.coinsFromWords));
  const xpPaid = applyMultiplier(xpBase, xpPct, profile.rewardCarry.xp);
  const coinsPaid = applyMultiplier(coinsBase, coinPct, profile.rewardCarry.coins);

  const xp = profile.xp + xpPaid.amount;
  const levelAfter = levelForXp(xp);
  let coinsFromLevelUps = 0;
  for (let l = levelBefore + 1; l <= levelAfter; l++) coinsFromLevelUps += levelUpCoins(l);

  const next: PlayerProfile = {
    ...profile,
    stats,
    xp,
    coins: profile.coins + coinsPaid.amount + coinsFromLevelUps,
    rewardCarry: { xp: xpPaid.carry, coins: coinsPaid.carry },
    processedRounds: [...profile.processedRounds, round.sessionId].slice(-PROCESSED_ROUNDS_MEMORY),
  };

  const settled = settleProgress(
    next,
    {
      round,
      // Only a *previous* record can be beaten: the first ever game does not count.
      personalBestBeaten: isPersonalBest && previousBest > 0,
    },
    nowIso,
    definitions,
  );

  return {
    profile: settled.profile,
    rewards: {
      alreadyApplied: false,
      xpEarned: xpPaid.amount,
      xpBase,
      xpBonus: xpPaid.amount - xpBase,
      coinsFromWords: coinsPaid.amount,
      coinsBase,
      coinsBonus: coinsPaid.amount - coinsBase,
      coinsFromAchievements: settled.coins,
      coinsFromLevelUps,
      totalCoins: coinsPaid.amount + coinsFromLevelUps + settled.coins,
      xpMultiplier: xpPct / 100,
      coinMultiplier: coinPct / 100,
      levelBefore,
      levelAfter,
      previousBest,
      isPersonalBest,
      newAchievements: settled.achievements,
      newCosmetics: settled.cosmetics,
    },
  };
}

/**
 * Unlock achievements (with their fixed coins) and automatic cosmetics until
 * nothing changes. Safe to call at any time (after purchases, after load).
 */
export function settleProgress(
  profile: PlayerProfile,
  ctx: Omit<AchievementContext, 'profile'>,
  nowIso: string,
  definitions: readonly AchievementDefinition[] = ACHIEVEMENTS,
): { profile: PlayerProfile; achievements: AchievementDefinition[]; cosmetics: CosmeticDefinition[]; coins: number } {
  let p = profile;
  const achievements: AchievementDefinition[] = [];
  const cosmetics: CosmeticDefinition[] = [];
  let coins = 0;
  // Bounded: each pass must unlock something new, and the catalogues are finite.
  for (let pass = 0; pass < 10; pass++) {
    const newAch = evaluateAchievements(definitions, { ...ctx, profile: p });
    const granted = grantAchievements(p, newAch, nowIso);
    p = granted.profile;
    coins += granted.coins;
    achievements.push(...newAch);
    const unlocks = reconcileUnlocks(p);
    p = unlocks.profile;
    cosmetics.push(...unlocks.unlocked);
    if (newAch.length === 0 && unlocks.unlocked.length === 0) break;
  }
  return { profile: p, achievements, cosmetics, coins };
}

/** Marks achievements unlocked (once) and adds their fixed bonus coins. */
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
