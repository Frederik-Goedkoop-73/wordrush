# Testing

## Automated (Jest)

```bash
npm test
```

| Suite | Covers |
|---|---|
| `tests/engine/adjacency` | horizontal/vertical/diagonal adjacency, edges, no wrap-around |
| `tests/engine/pathValidator` | invalid connections, repeated tiles, Qu spelling |
| `tests/engine/seededRandom` | seed reproducibility, ranges, shuffle |
| `tests/engine/boardGenerator` | dice totals, Qu faces, reproducibility, quality gate, fallback, parseBoard |
| `tests/engine/boardSolver` | all directions, Qu, valid paths, no tile reuse |
| `tests/engine/wordValidator` | valid, duplicate, too short, not a word, disconnected, taps, Qu length |
| `tests/engine/scoring`, `comboEngine` | table, multipliers, coins, combo window/expiry |
| `tests/engine/gameEngine` | modes, duplicates, combo with invalid words, timer expiry, pause, summary |
| `tests/engine/services` | haptic patterns, throttling, unsupported-effect fallback, audio preloading |
| `tests/dictionary/*` | trie, spec accept/reject examples, 3-letter filtering, inflections, variants, case |
| `tests/gestures/*` | hit testing, interpolation, backtracking, selection rules, real gesture hook incl. interruptions |
| `tests/progression/*` | Hybrid XP curve, additive upgrade multipliers and fractional carry, round rewards (boosted vs fixed bonuses), personal bests, achievements (once only), automatic level/achievement unlocks, cosmetic and upgrade purchases (double-tap guard, not-purchasable exclusives), registry integrity |
| `tests/persistence/migration.test.ts` | v0 → v1 → v2 migration, level-preserving XP mapping (levels 1–99), refunds of retired items, idempotent reload, sanitize/repair |
| `tests/quests/*` | Quest config integrity, generation (2 Common + 1 Hard, no daily Legendary, no repeated objectives, determinism), local-time resets (midnight, Monday, month/year edges, DST in Europe/Brussels, clock moved back, long absence), tracking, fixed rewards (multipliers ignored, level-up coins), Legendary unlock/zero start/once, persistence and v2 → v3 migration, repair, duplicate reward prevention, store integration |
| `tests/components/quests.test.tsx` | Quests screen: tabs, rarity border colours, counter, countdown, locked Legendary, reveal sound/haptic once |
| `tests/components/shop.test.tsx` | Shop has three tabs, upgrade tier display and purchase, locked/owned/buy states, buy = equip |
| `tests/persistence/*` | round trip, corruption recovery, interrupted writes, migrations, repair |
| `tests/integration/*` | full round lifecycle through stores, restart persistence, replay, background/foreground |
| `tests/components/*` | confirmation dialog, current-word label |

Results at the time of writing (0.3.0): **38 suites, 311 tests, all passing**
(Jest pins `TZ=Europe/Brussels` via `tests/globalSetup.js`). Earlier: 0.1.0
had **25 suites, 186 tests**
(`npm test`, Node 22). Also clean: `npm run typecheck`, `npm run lint`,
`npm run dict:validate`, and `npx expo export` for iOS, Android and web.

### Browser smoke test (not part of `npm test`)

The web export was driven with Playwright (iPhone-sized viewport, mouse
swipes): home → Blitz → valid words, duplicate, fast single-event swipe of a
6-letter word, pause (timer frozen), timer expiry → results → Play again →
reload (progress persisted) → shop / achievements / profile / settings, with
no console errors. This validates UI wiring, not native feel.

## Physical-device checklist

Run on a **Release** build (`npx expo run:ios --device --configuration Release`)
on at least one recent iPhone (ProMotion if available), one older iPhone
(e.g. iPhone SE/11) and one mid-range Android.

**Launch and offline**
- [ ] Airplane mode on, cold start: home appears with no loading screen after splash
- [ ] Play a full round in airplane mode
- [ ] Debug › Performance: note boot dictionary+trie ms and board ms

**Gestures**
- [ ] First tile lights up on touch-down, before moving
- [ ] Slow swipe along a row, column and both diagonals
- [ ] Very fast swipe across 4+ tiles: no skipped tiles
- [ ] Fast diagonal: neighbouring side tiles are not picked up
- [ ] Backtrack one tile, then several tiles, then continue another way
- [ ] Sliding onto a non-adjacent tile does nothing
- [ ] Release outside the board still submits
- [ ] New word can start immediately after releasing (during feedback animation)
- [ ] Pull down Notification Centre / Control Centre mid-swipe: no word submitted, round paused
- [ ] Incoming call / alarm mid-round: round paused, resumes correctly
- [ ] Large and small phones: tiles fill width, nothing clipped by notch / home indicator
- [ ] Debug hitboxes: circles feel right; adjust `hitRadiusRatio` if needed

**Haptics (iPhone)**
- [ ] Tile start: subtle; tile connect: barely-there tick, not buzzy on fast swipes
- [ ] Backtrack distinct from connect
- [ ] Valid word: crisp double tap; long word (6+) stronger; 8+ strongest
- [ ] Invalid: soft, not punishing; duplicate: neutral single tap
- [ ] Combo milestone, achievement, level up all distinct
- [ ] Haptics toggle off silences everything
- [ ] Android: patterns degrade gracefully (no errors)

**Audio**
- [ ] Tile notes rise in pitch along a word, no clicks, no lag on first use
- [ ] Silent switch on: no sound; other apps' music keeps playing (mix)
- [ ] Sound and music toggles and both volume steppers work independently
- [ ] Switching theme in the shop crossfades the music (~1.2 s) with no click or gap
- [ ] Music loops without an audible gap (each theme track)
- [ ] Music continues from home → game → results → home without restarting
- [ ] Phone call / alarm during music: music stops, resumes when back in the app

**Performance**
- [ ] Xcode Instruments / Perf Monitor: UI thread stays at 60/120 FPS while swiping
- [ ] JS thread spikes only on word submit, not during swipes
- [ ] Play Again is instant; 20 consecutive rounds without slowdown or memory growth

**Progress**
- [ ] Coins/XP/achievements persist after force-quit and relaunch
- [ ] Shop: three tabs; buy upgrade tier, cosmetic buy + auto-equip, insufficient coins, level-locked and achievement-only items
- [ ] Equipped avatar on home, game and results; theme colours on board, tiles and line
- [ ] Install 0.1.0 build, play, buy items, then install 0.2.0 over it: level kept, refund shown in coins, avatar/theme kept
- [ ] Reset progress requires confirmation and keeps settings
- [ ] Reduced motion (iOS setting and in-app): no movement animations

**Accessibility**
- [ ] VoiceOver: menus, settings, shop navigable; board reads its rows
- [ ] Larger Text: menus scale without clipping
