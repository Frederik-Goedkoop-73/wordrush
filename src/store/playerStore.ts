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

interface PlayerState {
  status: 'loading' | 'ready';
  save: SaveData;
  loadIssues: string[];
  /** Achievements unlocked outside a round (e.g. shop) waiting for a toast. */
  pendingToasts: AchievementDefinition[];

  init(): Promise<void>;
  applyRoundResult(summary: RoundSummary): RoundRewards;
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

    async init() {
      const result = await services().saves.load();
      set({ save: result.data, status: 'ready', loadIssues: result.issues });
      // Persist immediately when we migrated/repaired/created, so the next
      // launch reads a clean current-version document.
      if (result.source === 'new' || result.issues.length > 0) void services().saves.save(result.data);
      log.info('player loaded', { source: result.source, issues: result.issues.length });
    },

    applyRoundResult(summary) {
      const { profile, rewards } = applyRound(get().save.profile, summary, nowIso());
      if (!rewards.alreadyApplied) commit({ profile });
      return rewards;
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
      set({ save: fresh, pendingToasts: [] });
      await services().saves.save(fresh);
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
