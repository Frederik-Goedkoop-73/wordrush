/**
 * The single authoritative source of player state (profile + settings).
 * All mutations go through the pure engines in src/progression and are then
 * persisted through the SaveRepository from the service container.
 */
import { create } from 'zustand';
import { ACHIEVEMENTS } from '../config/achievementConfig';
import { findCosmetic } from '../config/cosmeticConfig';
import type { RoundSummary } from '../engine/gameEngine';
import { applyRound, grantAchievements, settleProgress, type RoundRewards } from '../progression/rewardEngine';
import { equipItem, purchaseItem } from '../progression/shopEngine';
import { buyUpgrade } from '../progression/upgradeEngine';
import {
  EMPTY_QUEST_OUTCOME,
  forceComplete,
  markLegendaryRevealed,
  processQuestEvent,
  refreshQuests,
  type QuestOutcome,
} from '../quests/questService';
import { roundEvent } from '../quests/questTracker';
import { services } from '../services';
import { createDefaultSave } from '../services/migrationService';
import type { AchievementDefinition } from '../types/achievements';
import type { PlayerProfile, SaveData, Settings } from '../types/player';
import type { CosmeticDefinition, PurchaseError, UpgradeKind } from '../types/progression';
import { createLogger } from '../utils/logger';

const log = createLogger('player');

export type PurchaseOutcome =
  | { ok: true; newAchievements: AchievementDefinition[]; newCosmetics: CosmeticDefinition[] }
  | { ok: false; error: PurchaseError };

/** Round rewards plus what the same round did for quests. */
export type RoundResult = RoundRewards & { quests: QuestOutcome };

interface PlayerState {
  status: 'loading' | 'ready';
  save: SaveData;
  loadIssues: string[];
  /** Achievements unlocked outside a round (e.g. shop) waiting for a toast. */
  pendingToasts: AchievementDefinition[];
  /** Quest results of the most recent round (results screen). */
  lastQuestOutcome: { roundId: string; outcome: QuestOutcome } | null;

  init(): Promise<void>;
  /** Applies a finished round: progression first, then quests (tracked and rewarded once). */
  applyRoundResult(summary: RoundSummary): RoundResult;
  /**
   * Rolls daily/weekly quests over when a period ended. Called on launch,
   * on return to the foreground, when the Quests screen opens and when its
   * countdown reaches zero. Cheap no-op otherwise.
   */
  refreshQuests(): void;
  /** Records that the Legendary reveal was shown, so it plays once. */
  markLegendaryRevealed(): void;
  /** Buy an avatar or theme with coins. */
  purchase(itemId: string): PurchaseOutcome;
  /**
   * Buy the next tier of an upgrade. `expectedTier` is the tier the UI
   * showed; a stale value (double tap) is refused instead of buying twice.
   */
  purchaseUpgrade(kind: UpgradeKind, expectedTier: number): PurchaseOutcome;
  equip(itemId: string): void;
  updateSettings(patch: Partial<Settings>): void;
  resetProgress(): Promise<void>;
  consumeToasts(): AchievementDefinition[];
  /** Debug helpers (only reachable from the debug screen). */
  debug: {
    addCoins(n: number): void;
    addXp(n: number): void;
    unlockAchievement(id: string): void;
    replaceSave(data: SaveData): void;
    completeQuest(id: string): void;
  };
}

const nowIso = () => new Date().toISOString();

export const usePlayerStore = create<PlayerState>((set, get) => {
  /** Commit a new profile/settings, persist, and return it. */
  const commit = (next: Partial<Pick<SaveData, 'profile' | 'settings'>>): SaveData => {
    const save: SaveData = { ...get().save, ...next, updatedAt: nowIso() };
    set({ save });
    void services().saves.save(save);
    return save;
  };

  /** Commit a purchase result after settling achievements/unlocks it may complete. */
  const commitPurchase = (profile: PlayerProfile): PurchaseOutcome => {
    const settled = settleProgress(profile, {}, nowIso());
    commit({ profile: settled.profile });
    if (settled.achievements.length) set({ pendingToasts: [...get().pendingToasts, ...settled.achievements] });
    return { ok: true, newAchievements: settled.achievements, newCosmetics: settled.cosmetics };
  };

  return {
    status: 'loading',
    save: createDefaultSave(new Date()),
    loadIssues: [],
    pendingToasts: [],
    lastQuestOutcome: null,

    async init() {
      const result = await services().saves.load();
      set({ save: result.data, status: 'ready', loadIssues: result.issues });
      // Persist immediately when we migrated/repaired/created, so the next
      // launch reads a clean current-version document.
      if (result.source === 'new' || result.issues.length > 0) void services().saves.save(result.data);
      log.info('player loaded', { source: result.source, issues: result.issues.length });
      get().refreshQuests();
    },

    applyRoundResult(summary) {
      const { profile, rewards } = applyRound(get().save.profile, summary, nowIso());
      if (rewards.alreadyApplied) return { ...rewards, quests: EMPTY_QUEST_OUTCOME };
      // Quests run after the round's own rewards; their XP/coins are fixed (never boosted).
      const q = processQuestEvent(profile, roundEvent(summary), new Date());
      commit({ profile: q.profile });
      set({ lastQuestOutcome: { roundId: summary.sessionId, outcome: q.outcome } });
      if (q.outcome.completed.length) log.info('quests completed', { ids: q.outcome.completed.map((x) => x.id) });
      return {
        ...rewards,
        // Achievements/cosmetics unlocked by quest totals appear with the round's.
        newAchievements: [...rewards.newAchievements, ...q.outcome.newAchievements],
        newCosmetics: [...rewards.newCosmetics, ...q.outcome.newCosmetics],
        quests: q.outcome,
      };
    },

    refreshQuests() {
      const before = get().save.profile;
      const r = refreshQuests(before, new Date());
      if (!r.changed) return;
      // A sweep can pay a quest that completed but was never paid: settle its achievements too.
      const settled = r.payouts.length ? settleProgress(r.profile, {}, nowIso()) : null;
      commit({ profile: settled ? settled.profile : r.profile });
      if (settled?.achievements.length) set({ pendingToasts: [...get().pendingToasts, ...settled.achievements] });
    },

    markLegendaryRevealed() {
      const before = get().save.profile;
      const after = markLegendaryRevealed(before, new Date());
      if (after !== before) commit({ profile: after });
    },

    purchase(itemId) {
      const result = purchaseItem(get().save.profile, itemId);
      if (!result.ok) return { ok: false, error: result.error };
      return commitPurchase(result.profile);
    },

    purchaseUpgrade(kind, expectedTier) {
      const result = buyUpgrade(get().save.profile, kind, expectedTier);
      if (!result.ok) return { ok: false, error: result.error };
      return commitPurchase(result.profile);
    },

    equip(itemId) {
      const before = get().save.profile;
      const after = equipItem(before, itemId);
      if (after !== before) commit({ profile: after });
    },

    updateSettings(patch) {
      commit({ settings: { ...get().save.settings, ...patch } });
    },

    async resetProgress() {
      await services().saves.clear();
      const fresh = createDefaultSave(new Date());
      // Keep the player's settings: "reset progress" is about progression.
      fresh.settings = { ...get().save.settings };
      set({ save: fresh, pendingToasts: [], lastQuestOutcome: null });
      await services().saves.save(fresh);
      get().refreshQuests();
    },

    consumeToasts() {
      const t = get().pendingToasts;
      if (t.length) set({ pendingToasts: [] });
      return t;
    },

    debug: {
      addCoins(n) {
        const p = get().save.profile;
        commit({ profile: { ...p, coins: Math.max(0, p.coins + n) } });
      },
      addXp(n) {
        const p = get().save.profile;
        // Level rewards are granted as if earned normally (no level-up coins).
        commit({ profile: settleProgress({ ...p, xp: Math.max(0, p.xp + n) }, {}, nowIso()).profile });
      },
      unlockAchievement(id) {
        const def = ACHIEVEMENTS.find((a) => a.id === id);
        if (!def) return;
        const p = get().save.profile;
        const granted = grantAchievements(p, [def], nowIso());
        if (granted.profile !== p) {
          commit({ profile: settleProgress(granted.profile, {}, nowIso()).profile });
          set({ pendingToasts: [...get().pendingToasts, def] });
        }
      },
      replaceSave(data) {
        set({ save: data });
        void services().saves.save(data);
      },
      completeQuest(id) {
        // Feeds a synthetic event that exactly finishes one quest, so the real
        // reward/unlock path runs (debug screen only).
        const p = get().save.profile;
        const all = [...(p.quests.daily?.quests ?? []), ...(p.quests.weekly?.quests ?? [])];
        if (p.quests.weekly?.legendary) all.push(p.quests.weekly.legendary);
        const q = all.find((x) => x.id === id);
        if (!q || q.completedAt) return;
        const r = forceComplete(p, id, new Date());
        commit({ profile: r.profile });
        if (r.outcome.newAchievements.length)
          set({ pendingToasts: [...get().pendingToasts, ...r.outcome.newAchievements] });
      },
    },
  };
});

/** Convenience selectors (subscribe narrowly to avoid re-renders). */
export const selectProfile = (s: PlayerState) => s.save.profile;
export const selectCoins = (s: PlayerState) => s.save.profile.coins;
export const selectXp = (s: PlayerState) => s.save.profile.xp;
export const selectEquipped = (s: PlayerState) => s.save.profile.equipped;

export function isKnownItem(id: string): boolean {
  return !!findCosmetic(id);
}
