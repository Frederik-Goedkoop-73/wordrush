# Architecture

WordRush is split into layers with one-way dependencies. Everything below the
dashed line is plain TypeScript with no React Native imports and is tested in
Node.

```mermaid
flowchart TD
  subgraph Presentation
    Screens["app/* screens (Expo Router)"]
    Comp["src/components (board, HUD, UI)"]
    Hooks["src/hooks (useGameSession, useGameTimer, useAppLifecycle, useCosmetics)"]
  end
  subgraph UIThread["UI thread (worklets)"]
    Gest["src/gestures: useBoardGesture, hitTesting, pathInterpolation, pathReducer"]
  end
  subgraph State
    GS["gameStore (round)"]
    PS["playerStore (profile + settings, single source of truth)"]
    SS["settingsStore (view over playerStore)"]
  end
  subgraph Services
    Audio["audioService (effects pool + theme music)"]
    Hap["hapticService (pattern table + expo-haptics driver)"]
    Store["storageService (SaveRepository) + migrationService"]
  end
  subgraph Pure["Pure TypeScript (no RN)"]
    Engine["src/engine: gameEngine, boardGenerator, boardSolver, wordValidator, scoring, comboEngine, adjacency, seededRandom"]
    Dict["src/dictionary: Dictionary (Set + trie)"]
    Prog["src/progression: xpEngine, rewardEngine, upgradeEngine, unlockEngine, achievementEngine, shopEngine"]
    Cfg["src/config: all tunables"]
  end
  Screens --> Comp --> Gest
  Screens --> Hooks --> GS & PS
  Hooks --> Audio & Hap
  Comp --> GS
  SS --> PS
  GS --> Engine --> Dict
  PS --> Prog --> Cfg
  PS --> Store
  Engine --> Cfg
```

## Module responsibilities

| Module | Responsibility | Depends on |
|---|---|---|
| `engine/gameEngine.ts` | Immutable round state machine: start, pause, clock, submit, finish, summary | wordValidator, scoring, comboEngine |
| `engine/boardGenerator.ts` | Seeded dice rolls + quality gate (solver-based) | boardSolver, seededRandom, config |
| `engine/boardSolver.ts` | DFS over the board guided by the dictionary trie | trie, adjacency |
| `engine/wordValidator.ts` | Path + word verdict (valid / duplicate / rejected / ignored) | pathValidator, dictionary |
| `gestures/*` | Touch → tile selection, all worklets | engine/adjacency |
| `dictionary/*` | Runtime lookup (Set), trie, rejection explanations | generated word data |
| `progression/*` | XP curve, upgrades + fractional carry, round rewards, automatic unlocks, achievements, cosmetic shop ([PROGRESSION.md](PROGRESSION.md)) | config |
| `services/*` | Side effects behind interfaces (audio effects + per-theme music with crossfade, haptics, storage, migrations) | expo modules |
| `store/*` | Zustand stores binding engines to UI | engine, progression, services |

Services are reached through `services()` (`src/services/index.ts`), a tiny
container that tests replace with `configureServices()`. This is also the seam
for future backends (cloud save, analytics, accounts) without touching the
engine.

## How a swipe becomes a submitted word

```mermaid
sequenceDiagram
  participant F as Finger
  participant UI as UI thread (useBoardGesture worklets)
  participant JS as JS thread (useGameSession)
  participant E as gameEngine (pure)
  F->>UI: touch down (onBegin)
  UI->>UI: cellAt() -> applyTile() -> path SV = [t]
  UI-->>JS: scheduleOnRN(onPathChange, [t], 'start')
  JS->>JS: currentWord, haptic tileStart, note 0
  loop every touch move (onUpdate)
    UI->>UI: tilesAlongSegment(prev, cur) + applyTiles()
    alt selection changed
      UI-->>JS: onPathChange(path, extend|backtrack)
    end
  end
  F->>UI: lift (onFinalize, canceled=false)
  UI->>UI: path SV = [] (trail + highlight vanish instantly)
  UI-->>JS: onSubmit(path)
  JS->>E: submitPath(session, path, dictionary)
  E-->>JS: { session', event }
  JS->>JS: flash tiles, haptic + sound by event, feedback toast
```

Tile highlights and the connection trail read the `path` shared value directly
in `useAnimatedStyle` / `useAnimatedProps`, so they never wait for React.
Details: [GESTURES.md](GESTURES.md).

## How the dictionary is loaded and queried

1. `scripts/buildDictionary.py` turns `data/dictionary/*` into
   `src/dictionary/generated/wordData.ts` (two newline-joined strings: common
   and extended tiers) plus `assets/dictionary/words.txt` and `metadata.json`.
2. At boot (`app/_layout.tsx`, while the splash screen is still visible)
   `loadBundledDictionary()` splits the strings into two `Set`s once and
   `warmUp()` builds the typed-array trie once. Both are memoised.
3. Validation is `Set.has` (O(1), case-insensitive). The solver walks the trie.

See [DICTIONARY.md](DICTIONARY.md).

## How the game engine processes a word

`submitPath()` → `checkWord()`:

1. fewer than 2 tiles → `ignored` (taps never produce feedback)
2. invalid path (non-adjacent / repeated) → `rejected: invalid_path`
3. fewer than 3 letters (Qu counts as 2) → `rejected: too_short`
4. already found → `duplicate` (no penalty, combo untouched)
5. not in dictionary → `rejected: not_a_word` (combo untouched)
6. otherwise `valid` → combo advanced → `scoreWord(length, comboCount)` →
   session updated immutably → `accepted` event with points/coins/multiplier.

Details: [GAME_ENGINE.md](GAME_ENGINE.md).

## How scores and rewards are calculated

- Per word: `SCORE_TABLE[length]` (9+ uses the 9 row) × combo multiplier,
  rounded to 10. Coins use the table without the multiplier.
- End of round: `rewardEngine.applyRound()` updates lifetime stats and
  per-mode bests, adds XP and word coins multiplied by the upgrades (exact
  fractional carry), pays fixed level-up coins, then `settleProgress` unlocks
  achievements (fixed coins) and level/achievement cosmetics. It is
  idempotent per round id. Score is never modified.

## How achievements are evaluated

Definitions are data (`src/config/achievementConfig.ts`); the engine
(`src/progression/achievementEngine.ts`) only knows condition *types*.
Evaluation runs after every round (with the round summary) and after shop
purchases (profile only). Already-unlocked ids are skipped, so evaluation is
idempotent and achievements unlock exactly once.

## How player data is stored

```mermaid
flowchart LR
  A[playerStore mutation] --> B[commit: new SaveData]
  B --> C[SaveRepository.save queue]
  C --> D["setItem wordrush:save (envelope + checksum)"]
  D --> E["setItem wordrush:save:backup"]
  L[App launch] --> M[load primary]
  M -->|checksum ok| N[migrateSave -> sanitize]
  M -->|corrupt/missing| O[load backup]
  O -->|ok| N
  O -->|corrupt/missing| P[createDefaultSave]
  N --> Q[playerStore ready]
  P --> Q
```

One JSON document (`SaveData`: schema version, profile, settings) is the only
persisted state. Details and the future server-migration plan:
[DATA_MODEL.md](DATA_MODEL.md).

## Accessibility

- Large touch targets (≥ 48 pt), portrait-only, safe-area aware.
- Reduced motion: Settings › Reduced motion (System / On / Off). When active,
  feedback uses instant colour changes instead of movement and layout
  animations are disabled.
- Text colours on navy meet WCAG AA contrast (white, `#8D9BD0` muted text, mint).
- Screen readers: every control is labelled; the board announces its rows; the
  current word and verdicts are live regions. Swipe play itself is not
  practical with VoiceOver (see KNOWN_ISSUES).
- Letter tiles do not scale with Dynamic Type (they scale with the board);
  other text does, capped where layout would break.

## How-to guides

### Add a new avatar or theme
Content only, no engine or screen changes: drop the SVG/music file in
`assets/`, run `npm run assets:build`, add an entry to
`src/config/avatarConfig.ts` or `themeConfig.ts` with a new stable id. Full
steps and file specifications: [ASSET_GUIDE.md](ASSET_GUIDE.md).

### Add an achievement
1. If an existing condition type fits, just add a definition to
   `ACHIEVEMENTS` with a new stable id. To reward an exclusive avatar/theme,
   give that cosmetic `unlock: { type: 'achievement', achievementId }`.
2. For a new kind of condition: add a variant to `AchievementCondition`
   (`src/types/achievements.ts`), handle it in `isConditionMet` (and in
   `achievementProgress` if it has progress), and add any data it needs to
   `RoundSummary` or `PlayerStats`.
3. Add a test in `tests/progression/achievementEngine.test.ts`.

### Modify scoring
Edit `src/config/scoringConfig.ts` (table, combo window, multipliers,
milestones, long-word threshold, whether coins use the multiplier). Update the
expectations in `tests/engine/scoring.test.ts`. Rewards for already-played
rounds are not recalculated.

### Add or remove dictionary words
Edit `data/dictionary/allowlist.txt`, `denylist.txt` or
`commonThreeLetterWords.txt`, then `npm run dict:build && npm run
dict:validate`. Commit the regenerated files. See DICTIONARY.md.

### Replace sound effects
Drop new files into `assets/audio/` with the same names (WAV, MP3 or M4A; update
the extension in `src/services/audioAssets.ts` if it changes). Keep effects
short (< 300 ms for tile notes). Tile notes must rise in pitch from `tile_0` to
`tile_9`. Regenerate the originals with `python3 scripts/generateSounds.py`.

### Add a new game mode
1. Add the id to `GameMode` (`src/engine/types.ts`) and an entry in
   `GAME_MODES` + `MODE_ORDER` (`src/config/gameConfig.ts`). A mode is defined
   by its `durationMs`; for different rules (e.g. a target score) extend
   `GameSession`/`advanceClock` in `gameEngine.ts`.
2. Add the mode to `bestScores`/`gamesByMode` defaults in
   `migrationService.createDefaultProfile` and `MODES` (sanitize fills missing
   entries with 0, so no schema bump is needed for a new mode key).
3. The home screen and profile list modes from `MODE_ORDER` automatically.

## Deviations from the requested structure

| Change | Reason |
|---|---|
| Added `src/gestures/pathReducer.ts` | Selection rules (extend/backtrack/no repeat/adjacency) are the core of gesture correctness; a separate pure module makes them unit-testable. |
| Word data is bundled as `src/dictionary/generated/wordData.ts` (in addition to `assets/dictionary/words.txt`) | A JS module is bundled and available synchronously at launch; reading a `.txt` asset would need expo-file-system + async I/O on every launch. `words.txt` remains the human-readable generated artefact and is checked for consistency. |
| `settingsStore` is a view over `playerStore` | Spec asks for a single authoritative source of player state and lists settings in the profile; one document = one atomic write. |
| Extra service files: `expoAudio.ts`, `expoHapticDriver.ts`, `audioAssets.ts`, `createAppServices.ts`, `index.ts` | Keeps expo imports out of the testable service logic (dependency injection). |
| `src/assets/generated/*` (0.2.0) | Static SVG and music registries generated by `npm run assets:build`; Metro needs literal requires and cannot render raw SVG files without a transform. |
| `src/theme/cosmetics.ts` | Resolves the equipped theme into the style objects the board components already used, so gameplay components did not change in 0.2.0. |
| Extra UI components `Screen`, `Header`, `NavIcon` | Shared layout and original line icons. |
| `app/debug.tsx`, `src/utils/debugFlags.ts`, `src/utils/perfMetrics.ts` | Developer tools (spec section 16). |
| Extra scripts `generateSounds.py`, `vendorScowl.mjs` | Reproducible original audio; reproducible dictionary source. |
| No font files in `assets/fonts` | System fonts (SF Pro / Roboto): zero load time and Dynamic Type support. |
