/**
 * Guards the data-driven registries: anything a designer can add in config
 * must reference things that exist, so new content cannot break the game.
 */
import { MUSIC_TRACKS } from '../../src/assets/generated/musicRegistry';
import {
  SVG_AVATARS,
  SVG_AVATAR_RARITY,
  SVG_BACKGROUNDS,
  SVG_BACKGROUND_RARITY,
} from '../../src/assets/generated/svgRegistry';
import { ACHIEVEMENTS } from '../../src/config/achievementConfig';
import { AVATARS, DEFAULT_AVATAR_ID } from '../../src/config/avatarConfig';
import { COSMETICS } from '../../src/config/cosmeticConfig';
import { MAX_LEVEL } from '../../src/config/progressionConfig';
import { DEFAULT_THEME_ID, THEMES } from '../../src/config/themeConfig';
import { UPGRADE_PRICES } from '../../src/config/upgradeConfig';
import { DEFAULT_MUSIC_KEY } from '../../src/services/audioAssets';
import { V3_RETIRED_COSMETICS } from '../../src/services/migrationService';

const ID_RE = /^(avatar|theme)\.[a-z0-9_]+$/;
const COLOR_RE = /^(#[0-9A-Fa-f]{6}|rgba?\([\d\s.,]+\))$/;

describe('registry integrity', () => {
  it('cosmetic ids are unique, well-formed and prefixed by kind', () => {
    const ids = COSMETICS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of COSMETICS) {
      expect(c.id).toMatch(ID_RE);
      expect(c.id.startsWith(`${c.kind}.`)).toBe(true);
    }
  });

  it('defaults exist and are free starters', () => {
    expect(AVATARS.find((a) => a.id === DEFAULT_AVATAR_ID)?.unlock.type).toBe('default');
    expect(THEMES.find((t) => t.id === DEFAULT_THEME_ID)?.unlock.type).toBe('default');
  });

  it('unlock rules are valid', () => {
    const achIds = new Set(ACHIEVEMENTS.map((a) => a.id));
    for (const c of COSMETICS) {
      const u = c.unlock;
      if (u.type === 'purchase') {
        expect(u.price).toBeGreaterThan(0);
        if (u.minLevel !== undefined) expect(u.minLevel).toBeGreaterThan(1);
      }
      if (u.type === 'level') expect(u.level).toBeGreaterThan(1);
      if (u.type === 'level') expect(u.level).toBeLessThanOrEqual(MAX_LEVEL);
      if (u.type === 'achievement') expect(achIds.has(u.achievementId)).toBe(true);
    }
  });

  it('avatar art keys point at bundled SVGs when set', () => {
    for (const a of AVATARS) if (a.art) expect(SVG_AVATARS[a.art]).toBeDefined();
  });

  it('every bundled avatar and background is used exactly once, with the rarity of its folder', () => {
    const avatarArt = AVATARS.map((a) => a.art);
    expect([...avatarArt].sort()).toEqual(Object.keys(SVG_AVATARS).sort());
    for (const a of AVATARS) expect(a.rarity).toBe(SVG_AVATAR_RARITY[a.art!]);
    const bgArt = THEMES.map((t) => t.background);
    expect([...bgArt].sort()).toEqual(Object.keys(SVG_BACKGROUNDS).sort());
    for (const t of THEMES) expect(t.rarity).toBe(SVG_BACKGROUND_RARITY[t.background!]);
  });

  it('no retired 0.3.0 cosmetic id is reused', () => {
    for (const id of Object.keys(V3_RETIRED_COSMETICS)) expect(COSMETICS.find((c) => c.id === id)).toBeUndefined();
  });

  it('every theme has bundled music, valid colours and a valid optional background', () => {
    expect(MUSIC_TRACKS[DEFAULT_MUSIC_KEY]).toBeDefined();
    for (const t of THEMES) {
      expect(MUSIC_TRACKS[t.music]).toBeDefined();
      if (t.background) expect(SVG_BACKGROUNDS[t.background]).toBeDefined();
      for (const [k, v] of Object.entries(t.colors)) {
        const values = Array.isArray(v) ? v : [v];
        for (const c of values) expect(`${k}: ${c}`).toMatch(new RegExp(`: ${COLOR_RE.source.slice(1, -1)}$`));
      }
      expect(t.colors.celebration.length).toBeGreaterThan(0);
    }
  });

  it('achievement ids are unique and rewards are non-negative', () => {
    const ids = ACHIEVEMENTS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const a of ACHIEVEMENTS) expect(a.rewardCoins).toBeGreaterThanOrEqual(0);
  });

  it('upgrade prices strictly increase', () => {
    for (let i = 1; i < UPGRADE_PRICES.length; i++) expect(UPGRADE_PRICES[i]!).toBeGreaterThan(UPGRADE_PRICES[i - 1]!);
  });
});
