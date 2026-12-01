/** Combined cosmetic catalogue (avatars + themes) and lookups. */
import type { CosmeticDefinition, CosmeticKind } from '../types/progression';
import { AVATARS, DEFAULT_AVATAR_ID } from './avatarConfig';
import { DEFAULT_THEME_ID, THEMES } from './themeConfig';

export const COSMETICS: readonly CosmeticDefinition[] = [...AVATARS, ...THEMES];

const BY_ID = new Map<string, CosmeticDefinition>(COSMETICS.map((c) => [c.id, c]));

export function findCosmetic(id: string): CosmeticDefinition | undefined {
  return BY_ID.get(id);
}

export const DEFAULT_COSMETIC_IDS: readonly string[] = COSMETICS.filter((c) => c.unlock.type === 'default').map(
  (c) => c.id,
);

export const DEFAULT_EQUIPPED = { avatar: DEFAULT_AVATAR_ID, theme: DEFAULT_THEME_ID } as const;

export function cosmeticsOfKind(kind: CosmeticKind): CosmeticDefinition[] {
  return COSMETICS.filter((c) => c.kind === kind);
}

/** Cosmetics rewarded by an achievement (for the Achievements screen). */
export function cosmeticRewardsFor(achievementId: string): CosmeticDefinition[] {
  return COSMETICS.filter((c) => c.unlock.type === 'achievement' && c.unlock.achievementId === achievementId);
}
