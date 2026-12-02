# WordRush

An original, fully offline word-grid game for iOS and Android. Swipe across a
4 × 4 board of letter tiles to make words before the timer runs out. Built with
React Native + Expo, with gesture handling on the UI thread, tuned haptics,
original synthesised sounds, cosmetic progression and a curated, properly
licensed dictionary.

> Status: **beta source code**. Automated tests, type-checking, linting and
> iOS/Android/web JS bundling were run in CI-like conditions. Native builds,
> haptic feel and frame rates on physical devices have **not** been verified
> yet: see [docs/TESTING.md](docs/TESTING.md) for the device checklist and
> [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md).

## Technology stack

| Area | Package | Version |
|---|---|---|
| Runtime | Expo SDK | 58.1.0 |
| | React Native | 0.88.1 |
| | React | 19.3.0 |
| Language | TypeScript (strict, `noUncheckedIndexedAccess`) | 6.0.3 |
| Navigation | expo-router | 58.0.33 |
| Animation | react-native-reanimated / react-native-worklets | 4.7.1 / 0.13.0 |
| Gestures | react-native-gesture-handler (v3 hook API) | 3.3.0 |
| Vector art | react-native-svg | 15.16.0 |
| Feedback | expo-haptics / expo-audio | 58.0.8 / 58.0.12 |
| State | zustand | 5.1.0 |
| Persistence | @react-native-async-storage/async-storage | 2.2.0 |
| Tests | Jest / jest-expo / @testing-library/react-native | 30.5.2 / 58.0.16 / 14.1.0 |
| Lint/format | ESLint 9 + eslint-config-expo, Prettier 3 | |

Native module versions were taken from `expo/bundledNativeModules.json` for
SDK 58 (the versions `npx expo install` would choose). `react-native-web` is a
dev dependency used only for automated UI smoke tests in a browser.

## Prerequisites

- Node.js 20.19+ (22 LTS recommended) and npm 10+
- Python 3.9+ (dictionary and sound scripts; standard library only)
- For iOS: a Mac with Xcode 16+ (or use EAS Build in the cloud) and an iPhone
- For Android: Android Studio with an emulator or a device with USB debugging
- An Expo account for EAS builds (`npm i -g eas-cli`)

## Installation

```bash
cd wordrush
npm install          # installs exact locked versions from package-lock.json
npm run verify       # typecheck + lint + tests + dictionary validation
```

## Running locally

```bash
npm start            # Metro dev server
```

### Expo Go limitations

Expo Go supports every native module this app uses (Reanimated, Gesture
Handler, SVG, Haptics, Audio, AsyncStorage), **if** your Expo Go build matches
SDK 58. Expo Go is fine for a quick look, but:

- It is not representative of release performance (JS dev mode, no Hermes
  bytecode optimisation): never judge gesture smoothness or haptics in Expo Go.
- The app icon/splash and some config-plugin settings are not applied.

Use a development build for real testing.

### Development build (recommended)

```bash
npx expo prebuild            # generates ios/ and android/ (git-ignored)
npm run ios                  # expo run:ios  (simulator or connected iPhone)
npm run android              # expo run:android
```

or build in the cloud:

```bash
eas build --profile development --platform ios      # internal distribution, install on device
eas build --profile development-simulator --platform ios
eas build --profile development --platform android
```

### Running on an iPhone

1. Connect the iPhone by cable, enable Developer Mode (Settings › Privacy &
   Security › Developer Mode).
2. `npx expo run:ios --device` and pick the phone. Xcode signing: set your team
   in `ios/WordRush.xcworkspace` the first time (or use EAS, which manages it).
3. For performance and haptics testing build **Release**:
   `npx expo run:ios --device --configuration Release`.

### Running on Android

`npm run android` with an emulator running or a device connected
(`adb devices`). For performance checks use
`npx expo run:android --variant release`.

## Automated tests

```bash
npm test                 # all Jest suites (engine, dictionary, gestures, progression, persistence, integration, components)
npm run test:engine      # pure-logic suites only
npm run typecheck        # tsc --noEmit
npm run lint             # eslint
npm run dict:validate    # dictionary sanity checks
npm run boards:analyse   # board-quality statistics (see docs/GAME_BALANCE.md)
```

## Production build

```bash
eas build --profile production --platform ios
eas build --profile production --platform android
eas submit --platform ios   # when ready for TestFlight
```

Before the first store build: replace `com.example.wordrush` bundle ids in
`app.json`, and replace the placeholder icon (see
[docs/RELEASE_GUIDE.md](docs/RELEASE_GUIDE.md)).

## Project structure

```text
app/                 Expo Router screens (home, game, results, quests, shop, achievements, profile, settings, debug)
src/engine/          Pure game logic: board generation, solver, validation, scoring, combo, session state machine
src/gestures/        UI-thread gesture pipeline: hit testing, interpolation, selection rules, pan hook
src/dictionary/      Runtime dictionary (Set + typed-array trie) and generated word data
src/progression/     XP curve, round rewards, upgrades, unlocks, achievements, shop (pure functions)
src/quests/          Daily/weekly quests: clock, generation, tracking, rewards (pure functions)
src/services/        Audio, haptics, storage, migrations behind interfaces + service container
src/store/           Zustand stores: game (round), player (single source of truth), settings (view over player)
src/components/      Game HUD + board components, shared UI components
src/config/          Every tunable value (game, scoring, progression, upgrades, avatars, themes, achievements, quests)
src/theme/           Colours, typography, spacing, animation timings, theme style resolution
src/assets/generated/ Static SVG + music registries (npm run assets:build)
assets/avatars, assets/themes/backgrounds, assets/music  Content files (see docs/ASSET_GUIDE.md)
assets/              Audio (generated), icons, generated dictionary (words.txt + metadata.json)
data/dictionary/     Dictionary SOURCE: vendored SCOWL lists + curated 3-letter/allow/deny lists
scripts/             buildDictionary.py, validateDictionary.py, analyseBoards.ts, generateSounds.py, vendorScowl.mjs
tests/               Jest suites by area
docs/                Architecture and process documentation
```

Deviations from the requested structure are listed in
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#deviations-from-the-requested-structure).

## Known limitations

See [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md). Most important: not yet
verified on physical devices; placeholder 256 px app icon; screen-reader play is
limited because the core interaction is a continuous swipe.

## Licences

Code: proprietary to the project owner (add a LICENSE file before publishing).
Dictionary: derived from SCOWL; sounds and art are original. See
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
