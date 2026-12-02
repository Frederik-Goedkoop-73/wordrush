# Changelog

## 0.4.0 – 2026-12-02 (new avatar and background art)

### Changed
- Avatars and themes replaced by Phil's new art: 24 avatars and 12
  backgrounds, each theme now built around its background SVG with a palette
  derived from it. Catalogue in [PROGRESSION.md](PROGRESSION.md).
- Art lives in rarity folders (`assets/avatars/<rarity>/`,
  `assets/themes/backgrounds/<rarity>/`); the folder sets the rarity.
  Cosmetic rarity "Normal" is renamed "Common".
- `assets:build` reads the rarity folders, allows `-` in art keys and emits
  `SVG_AVATAR_RARITY` / `SVG_BACKGROUND_RARITY`.

### Removed
- The 0.3.0 avatars (Spark, Comet, Leaf, Wave, Crown, Rocket, Giant,
  Lightning, Curator, Laureate, Compass, Laurel) and themes (Plum Dusk,
  Slate, Nebula, Gilded, Expedition, Mythic) and their SVGs.

### Save data
- Schema v4: retired purchases refunded, retired items removed, equipped
  retired items reset to Cat / Midnight; successors of level and achievement
  items granted retroactively. See [DATA_MODEL.md](DATA_MODEL.md).

## 0.3.0 – 2026-12-01 (quests)

Gameplay, scoring, gestures, visual identity and existing screens are
unchanged apart from the additions below. Overrides the earlier "no daily
quests in beta" decision at Phil's request.

### Added
- Quests tab (home navigation) with Daily / Weekly segmented tabs, completed
  counter and live reset countdown. See [QUESTS.md](QUESTS.md).
- Daily set: 3 quests (2 Common, 1 Hard), resets at local midnight. Weekly
  set: 3 quests (2 Common, 1 Hard), resets Monday at local midnight.
- Weekly Legendary quest, revealed only after all three weekly quests are
  complete, with progress from the moment of unlock; brief flip-and-glow
  reveal animation, new sound (`legendary_reveal.wav`) and haptic pattern.
  Never part of the daily pool.
- Quest cards with rarity borders (Common = Normal cosmetic grey, Hard = red,
  Legendary = Legendary cosmetic gold), title, objective, rarity, progress
  bar, numeric progress, XP and coin reward.
- 14 configurable quest templates (8 objective types, optional mode filter)
  and a fixed reward table in `src/config/questConfig.ts`; deterministic
  generation without duplicate objectives per set.
- Automatic tracking from finished rounds; automatic, fixed (never boosted)
  rewards paid exactly once (per-quest flag + reward ledger + event-id
  guard). Quest XP that crosses a level pays the normal level-up coins.
- Results screen "Quests complete" card and quest-complete sound/haptic.
- Six quest achievements (27 total): Quest Starter, Quest Seeker,
  Pathfinder, Quest Master, Legend Hunter, Mythmaker; exclusive SVG avatars
  Compass and Laurel and SVG-background themes Expedition and Mythic
  (placeholder art).
- Debug screen: complete any active quest through the real reward path,
  refresh quests.
- Economy simulation: quests on a simulated calendar, quest-following mode
  choice, 3,000 rounds per player (to L75/L99), no-quest baseline.
- Docs: QUESTS.md; PROGRESSION.md, GAME_BALANCE.md, DATA_MODEL.md,
  AUDIO.md, TESTING.md updated.
- Automated tests: 311 (was 245) covering quest generation, resets
  (midnight, Monday, DST, clock moved back), tracking, Legendary unlocking,
  save persistence/migration/repair, duplicate reward prevention,
  achievements and the Quests screen.

### Changed
- Save schema v2 → v3: adds `profile.quests` (empty on migration; first sets
  are assigned on launch). Nothing else changes.
- `applyRoundResult` now also returns the round's quest outcome
  (`RoundResult = RoundRewards & { quests }`); round rewards are unchanged.
- Jest pins `TZ=Europe/Brussels` (`tests/globalSetup.js`) so local-time
  tests are reproducible.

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
