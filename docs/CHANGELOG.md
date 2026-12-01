# Changelog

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
