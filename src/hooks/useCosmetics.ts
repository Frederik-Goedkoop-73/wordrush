import { findShopItem } from '../config/shopConfig';
import { selectEquipped, usePlayerStore } from '../store/playerStore';
import { BOARD_THEMES, CELEBRATIONS, DEFAULT_COSMETICS, TILE_STYLES, TRAIL_STYLES } from '../theme/cosmetics';

/** Resolves equipped item ids to concrete style objects (with safe defaults). */
export function useCosmetics() {
  const eq = usePlayerStore(selectEquipped);
  const art = (id: string) => findShopItem(id)?.artId ?? id;
  return {
    theme: BOARD_THEMES[art(eq.theme)] ?? BOARD_THEMES[DEFAULT_COSMETICS.theme]!,
    tile: TILE_STYLES[art(eq.tile)] ?? TILE_STYLES[DEFAULT_COSMETICS.tile]!,
    trail: TRAIL_STYLES[art(eq.trail)] ?? TRAIL_STYLES[DEFAULT_COSMETICS.trail]!,
    celebration: CELEBRATIONS[art(eq.celebration)] ?? CELEBRATIONS[DEFAULT_COSMETICS.celebration]!,
    avatarArt: art(eq.avatar),
    characterArt: art(eq.character),
  };
}
