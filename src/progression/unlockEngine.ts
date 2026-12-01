/**
 * Automatic cosmetic unlocks (level rewards and achievement exclusives).
 * Idempotent: an owned item is never granted twice, so this can run after
 * every round, purchase and save migration.
 */
import { COSMETICS } from '../config/cosmeticConfig';
import type { PlayerProfile } from '../types/player';
import type { CosmeticDefinition, UnlockRule } from '../types/progression';
import { levelForXp } from './xpEngine';

/** True if an automatic rule (level/achievement) is satisfied. Purchases never auto-unlock. */
export function autoRuleSatisfied(rule: UnlockRule, profile: PlayerProfile): boolean {
  switch (rule.type) {
    case 'default':
      return true;
    case 'level':
      return levelForXp(profile.xp) >= rule.level;
    case 'achievement':
      return !!profile.achievements[rule.achievementId];
    case 'purchase':
      return false;
  }
}

export function reconcileUnlocks(
  profile: PlayerProfile,
  catalogue: readonly CosmeticDefinition[] = COSMETICS,
): { profile: PlayerProfile; unlocked: CosmeticDefinition[] } {
  const owned = new Set(profile.unlockedItems);
  const unlocked = catalogue.filter((c) => !owned.has(c.id) && autoRuleSatisfied(c.unlock, profile));
  if (unlocked.length === 0) return { profile, unlocked };
  return { profile: { ...profile, unlockedItems: [...profile.unlockedItems, ...unlocked.map((c) => c.id)] }, unlocked };
}
