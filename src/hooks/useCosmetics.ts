import { selectEquipped, usePlayerStore } from '../store/playerStore';
import { resolveTheme } from '../theme/cosmetics';

/** Resolves the equipped theme to style objects and returns the equipped avatar id. */
export function useCosmetics() {
  const eq = usePlayerStore(selectEquipped);
  const resolved = resolveTheme(eq.theme);
  return {
    theme: resolved.theme,
    tile: resolved.tile,
    trail: resolved.trail,
    celebration: resolved.celebration,
    text: resolved.text,
    themeDefinition: resolved.definition,
    avatarId: eq.avatar,
  };
}
