# Asset guide

New avatars, themes, backgrounds and music are **content**: adding one means
dropping files in `assets/`, running one command and adding a config entry.
No game-engine, gesture or screen code changes.

## Folder layout

```
assets/
  avatars/<key>.svg                 avatar artwork (square)
  themes/backgrounds/<key>.svg      optional theme background
  music/<key>.m4a                   theme music (one file per theme)
  audio/*.wav                       gameplay sound effects (unchanged, see AUDIO.md)
src/assets/generated/
  svgRegistry.ts                    GENERATED: SVG markup keyed by file name
  musicRegistry.ts                  GENERATED: static require() per music file
src/config/
  avatarConfig.ts                   avatar registry (data)
  themeConfig.ts                    theme registry (data)
  achievementConfig.ts              achievements (data)
  upgradeConfig.ts                  upgrades (data)
  progressionConfig.ts              XP curve and level rewards (data)
```

Why a generated registry: Metro (the React Native bundler) only bundles files
referenced by a literal `require('...')`, and plain SVG files cannot be
rendered without a bundler transform. `npm run assets:build`
(`scripts/buildAssetRegistry.mjs`) validates every file, inlines SVG markup as
strings (rendered with `SvgXml` from `react-native-svg`, already a
dependency) and writes the `require()` map for music. Both work offline and
in tests. `npm run verify` runs `assets:check`, which fails if the generated
files are stale.

## Naming conventions

| Thing | Convention | Example |
|---|---|---|
| File key | lowercase `a-z`, `0-9`, `_`; becomes the registry key | `night_owl.svg` → `night_owl` |
| Avatar id | `avatar.<key>`; stable forever | `avatar.night_owl` |
| Theme id | `theme.<key>`; stable forever | `theme.deep_sea` |
| Theme music | same key as the theme | `deep_sea.m4a` |
| Background | same key as the theme | `deep_sea.svg` |

Ids are written to player saves. **Never rename or reuse an id.** To retire an
item, keep its entry (or add a migration that refunds or replaces it).

## SVG specification

Checked automatically by `npm run assets:build`:

| Rule | Avatar | Background |
|---|---|---|
| Root element `<svg>` with a `viewBox` | required | required |
| Square `viewBox` | required (recommended `0 0 100 100`) | no (recommended `0 0 390 844`, portrait) |
| Max file size | 150 KB | 150 KB |
| `<script>`, `on*=` handlers | rejected | rejected |
| External `href` (http, //) or linked `<image>` | rejected (game is offline) | rejected |
| `<style>` blocks, `<foreignObject>` | rejected (not supported by react-native-svg) | rejected |
| `<text>` | warning: convert text to paths | warning |
| `<filter>` | warning: partial Android support, test on device | warning |

Recommendations:

- Use presentation attributes (`fill="#3EE8B5"`) rather than CSS.
- Gradients (`linearGradient`, `radialGradient`) and `opacity` are fine.
- Avatars: draw inside a circle of radius ≤ 48 on a 100 × 100 canvas; they are
  shown at 32–120 px. Keep detail readable at 32 px. Transparent background.
- Backgrounds: drawn behind the whole screen with
  `preserveAspectRatio="xMidYMid slice"` and the theme's `backgroundOpacity`.
  Keep the centre calm (the board sits there) and contrast low.
- Export from Figma/Illustrator as "SVG, presentation attributes, outline
  text"; then run through SVGO if large. Comments, `<metadata>` and XML
  prologs are stripped automatically.

## Music specification

See [AUDIO.md](AUDIO.md). Short version: AAC in `.m4a`, 44.1 kHz,
96–128 kbps, mono or stereo, 30–120 s, designed to loop, ≤ 4 MB.

## Add an avatar

1. Save the artwork as `assets/avatars/<key>.svg`.
2. Run `npm run assets:build` (fix any reported errors).
3. Add an entry to `AVATARS` in `src/config/avatarConfig.ts`:
   ```ts
   {
     id: 'avatar.night_owl',
     kind: 'avatar',
     name: 'Night Owl',
     description: 'Plays after dark.',
     rarity: 'rare',                       // normal | rare | epic | legendary
     unlock: { type: 'purchase', price: 600, minLevel: 8 },
     // or { type: 'level', level: 25 }
     // or { type: 'achievement', achievementId: 'ach.marathon' }
     art: 'night_owl',                     // file key from step 1
   },
   ```
4. Run `npm test` (the registry-integrity test checks ids, art keys and
   achievement references).

You can add the entry before the artwork exists: leave out `art` and the game
shows a rarity-coloured placeholder with the avatar's initial.

## Add a theme

1. Music: save `assets/music/<key>.m4a`.
2. Optional background: save `assets/themes/backgrounds/<key>.svg`.
3. Run `npm run assets:build`.
4. Add an entry to `THEMES` in `src/config/themeConfig.ts`. Copy an existing
   theme and change the values:
   ```ts
   {
     id: 'theme.deep_sea',
     kind: 'theme',
     name: 'Deep Sea',
     description: 'Quiet blue depths.',
     rarity: 'epic',
     unlock: { type: 'level', level: 25 },
     colors: {
       background: '#051726', backgroundDeep: '#020D16',   // screen
       board: '#0A2438', boardBorder: '#1C4A6B',           // board plate
       tileFace: '#E6F4FF', tileShadow: '#9CC3DE', tileLetter: '#05253B', // resting tiles
       selectedFace: '#5CE1E6', selectedLetter: '#03222A', // selected tiles
       line: '#5CE1E6', lineGlow: 'rgba(92, 225, 230, 0.4)', // connection line
       text: '#FFFFFF', textMuted: '#8FB3C9',              // current word
       celebration: ['#5CE1E6', '#FFFFFF'],                // word particles
     },
     tileRadiusRatio: 0.24,   // tile corner radius / tile size
     lineWidthRatio: 0.2,     // line width / tile size
     background: 'deep_sea',  // optional, key from step 2
     backgroundOpacity: 0.6,  // optional, default 1
     music: 'deep_sea',       // key from step 1
   },
   ```
5. Run `npm test`. Check contrast: `tileLetter` on `tileFace` and
   `selectedLetter` on `selectedFace` should be ≥ 4.5:1 (WCAG AA).

If the music file is missing or cannot be played, the game falls back to the
Midnight track and logs a warning; the theme still works.

## Add an achievement that unlocks an exclusive

1. Add the achievement to `src/config/achievementConfig.ts` (new stable id).
2. Add the avatar/theme with `unlock: { type: 'achievement', achievementId: '<that id>' }`.
   It cannot be bought; it is granted automatically, including retroactively
   for players who already meet the condition.

## Replace a placeholder

Overwrite the file with the same name, run `npm run assets:build`, rebuild the
app. Current placeholders: all 7 music tracks (pitch-shifted copies of the 0.1
loop), the 5 avatar SVGs carried over from 0.1, the Aurora background, all
theme colour palettes, and 9 avatars without art (initial placeholders):
fox, phoenix, owl, rocket, dragon, giant, lightning, curator, laureate.
