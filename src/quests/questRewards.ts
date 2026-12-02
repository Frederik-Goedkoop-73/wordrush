/**
 * Quest reward distribution. Rewards are the fixed values snapshotted into
 * each quest: XP/Coin Boost multipliers and the reward carry are never
 * involved. Reaching a new level through quest XP pays the normal fixed
 * level-up coins. Each quest id is paid at most once (rewardedAt flag AND
 * the reward ledger must both allow it).
 */
import { QUEST_HISTORY_LIMIT } from '../config/questConfig';
import { levelUpCoins } from '../config/progressionConfig';
import { levelForXp } from '../progression/xpEngine';
import type { PlayerProfile } from '../types/player';
import type { QuestInstance, QuestState } from '../types/quests';

export interface QuestPayout {
  questId: string;
  xp: number;
  coins: number;
  levelUpCoins: number;
}

export function isRewarded(state: QuestState, q: QuestInstance): boolean {
  return q.rewardedAt !== null || state.rewardHistory.some((r) => r.questId === q.id);
}

/**
 * Pays one completed quest. Returns the profile unchanged and payout null
 * when the quest is incomplete or already paid.
 */
export function grantQuestReward(
  profile: PlayerProfile,
  quest: QuestInstance,
  nowIso: string,
): { profile: PlayerProfile; quest: QuestInstance; payout: QuestPayout | null } {
  const qs = profile.quests;
  if (!quest.completedAt || isRewarded(qs, quest)) return { profile, quest, payout: null };

  const levelBefore = levelForXp(profile.xp);
  const xp = profile.xp + quest.rewardXp;
  const levelAfter = levelForXp(xp);
  let lvlCoins = 0;
  for (let l = levelBefore + 1; l <= levelAfter; l++) lvlCoins += levelUpCoins(l);

  const paid: QuestInstance = { ...quest, rewardedAt: nowIso };
  const s = qs.stats;
  const stats = {
    ...s,
    completed: s.completed + 1,
    dailyCompleted: s.dailyCompleted + (quest.period === 'daily' ? 1 : 0),
    weeklyCompleted: s.weeklyCompleted + (quest.period === 'weekly' && quest.rarity !== 'legendary' ? 1 : 0),
    legendaryCompleted: s.legendaryCompleted + (quest.rarity === 'legendary' ? 1 : 0),
    xpEarned: s.xpEarned + quest.rewardXp,
    coinsEarned: s.coinsEarned + quest.rewardCoins,
  };
  const rewardHistory = [
    ...qs.rewardHistory,
    {
      questId: quest.id,
      templateId: quest.templateId,
      rarity: quest.rarity,
      xp: quest.rewardXp,
      coins: quest.rewardCoins,
      at: nowIso,
    },
  ].slice(-QUEST_HISTORY_LIMIT);

  return {
    profile: {
      ...profile,
      xp,
      coins: profile.coins + quest.rewardCoins + lvlCoins,
      quests: { ...qs, stats, rewardHistory },
    },
    quest: paid,
    payout: { questId: quest.id, xp: quest.rewardXp, coins: quest.rewardCoins, levelUpCoins: lvlCoins },
  };
}
