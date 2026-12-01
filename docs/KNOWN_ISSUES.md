# Known issues and limitations

## Not yet verified
- **No physical-device testing yet.** Haptic feel, audio latency, 60/120 FPS
  and gesture tuning (`hitRadiusRatio`, interpolation step) are reasoned and
  unit-tested but must be checked with the device checklist in TESTING.md.
- **No native build was run.** JS bundles for iOS and Android compile
  (`expo export`), but `expo prebuild` + Xcode/Gradle builds were not executed
  in the build environment.
- Hermes timings for dictionary parsing and trie building are unknown
  (Node: ~45 ms total). If they exceed ~300 ms on older phones, ship a
  pre-built trie (see Recommendations).

## Limitations
- Placeholder 256 px app icon; needs a 1024 px icon for store submission.
- Screen-reader users can navigate all menus, but swipe play with VoiceOver /
  TalkBack is impractical. A tap-to-select accessibility mode is recommended.
- Letter tiles intentionally ignore Dynamic Type (they scale with the board).
- Sounds respect the iPhone silent switch by design.
- Dictionary commonness is SCOWL size level, not corpus frequency (see
  DICTIONARY.md); some rare-but-valid words are accepted in the extended tier.
- A swipe that lands on a non-adjacent tile (e.g. a knight's move that misses
  the middle tile's hit circle) is ignored rather than auto-bridged.
- Expo Router's typed routes are disabled to keep the project free of
  generated files.
- Web build exists only for automated UI smoke tests; it is not a supported
  platform (no haptics, different audio behaviour).

## Recommendations for subsequent development
1. Device tuning session on iPhone (haptics, hitbox ratio) and record results.
2. Accessibility play mode: tap tiles in sequence + "submit" button.
3. Daily challenge: same seed for everyone per day (already supported by the
   seeded generator); local streaks.
4. Pre-built binary trie asset if Hermes boot time warrants it.
5. Corpus-frequency enrichment of dictionary tiers (development-time only).
6. Replace placeholder art/sounds with commissioned assets via the existing
   registries (`src/art`, `assets/audio`).
7. Optional accounts/cloud save following DATA_MODEL.md › Future online accounts.
8. Crash reporting (opt-in, privacy-reviewed) before a public release.

## Progression 0.2.0

- All theme music, 5 avatar SVGs, the Aurora background and all theme colour
  palettes are placeholders; 9 avatars have no art yet and show an initial.
- Music loop gaps, crossfade smoothness and interruption resume are untested
  on physical iOS/Android devices (unit-tested with a fake player; web export
  smoke-tested only). AAC may leave a tiny loop gap on some Android devices;
  see AUDIO.md.
- Theme text colours apply to the current word on the game screen; menus and
  cards keep the global navy UI palette for all themes.
- Economy simulation models Classic only, with assumed player skill; Zen
  (untimed) can earn much more per round. Revisit with real play data.
- Coins accumulate once a player owns everything (~700 rounds for a regular
  player); needs more purchasable content before release.
