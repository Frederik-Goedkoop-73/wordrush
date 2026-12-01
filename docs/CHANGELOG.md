# Changelog

## 0.2.0 – 2026-12-01 (progression redesign)

Gameplay, gestures, scoring, visual feedback and screen layouts are unchanged.

### Added
- Permanent upgrades: XP Boost and Coin Boost, 10 tiers each (100 … 6,000
  coins), +10 percentage points per tier, additive, up to 2.0×. Applied to
  round XP and word coins only; exact fractional carry between rounds.
- Hybrid XP curve: 200 XP per level for levels 1–5, then 200 + 8 × (L − 5)².
- Data-driven avatar and theme registries with rarity (Normal, Rare, Epic,
  Legendary) and unlock rules (coins with optional minimum level, level
  reward, achievement exclusive). 14 avatars, 7 themes (placeholders).
- Themes as complete environments: palette, tiles, text, selection,
  connection line, optional SVG background, own music track.
- Equipped avatar on home (replaces the mascot), game and results screens.
- Nine new achievements (21 total): Word Legend, Eighth Wonder, Lightning,
  Blitz Ace, Score Legend, Regular, Centurion, Devoted, Curator. Exclusive
  cosmetic rewards. Retroactive unlocks on load.
- Music per theme with crossfade, continuous across screens; separate music
  and effects volume settings.
- Asset pipeline: `npm run assets:build` / `assets:check` validates SVGs and
  music and generates static registries.
- Economy simulation through the real engine: `npm run economy:simulate`.
- Docs: PROGRESSION.md, ASSET_GUIDE.md, AUDIO.md, ECONOMY_SIMULATION.md.
- Automated tests: 245 (was 186), covering upgrades, XP curve, purchases, unlocks, achievements, migration, audio and the shop screen.

### Changed
- Shop reduced to three tabs: Upgrades, Avatars, Themes. Buying equips
  immediately; locked items show their requirement.
- Save schema v1 → v2 with a logged migration: levels kept on the new curve,
  avatars/themes kept, retired items refunded at purchase price.
- Results screen shows the boost breakdown and newly unlocked cosmetics.
- Profile shows upgrade tiers and collection count.
- Collector achievement now counts avatars and themes from any source.

### Removed
- Mascot characters, tile skins, trails and celebration effects as separate
  shop categories (their visuals now come from the theme).
- `src/config/shopConfig.ts`, `src/types/shop.ts`, `src/art/avatars.tsx`
  (avatar art moved to `assets/avatars/*.svg`).


## 0.1.0 – 2026-11-30 (beta source)

### Added
- Core engine: seeded board generation with original dice and a quality gate,
  trie-based solver, word validation, scoring, combos, Classic/Blitz/Zen modes.
- SCOWL-based dictionary v1 (62,951 words, 466 curated three-letter words) with
  reproducible build and validation scripts.
- UI-thread gesture pipeline with interpolation, backtracking and safe
  cancellation; animated connection trail.
- Haptic pattern table with fallbacks; original synthesised sound effects and
  music loop; preloaded audio pool.
- Results screen with personal bests, rewards, achievements and missed words;
  instant Play Again.
- Offline profile, XP/levels, coins, 12 achievements, cosmetic shop (19 items).
- Versioned save with checksum, backup copy, migrations and repair.
- Developer debug screen, structured logging.
- 186 automated tests; documentation set.
