# Debugging

## Debug screen (development builds only)

Home › Debug (or Settings › Developer tools). In production `__DEV__` is
false: no link is rendered and `/debug` redirects to home.

| Tool | Use |
|---|---|
| Board by seed | Reproduce any board: every results screen shows its seed |
| Predefined / custom board | Fixed layouts (`CATS/RUNE/STAR/HOWD`, Qu board, dead board) or type 16 letters |
| All words | Full solver output; `*` marks extended-tier words |
| Play this board | Start Zen or Classic on the inspected board |
| Dictionary check | Accept/reject with the reason (3-letter curation, Q without U, level filter…) |
| Gameplay overlays | Tile hit circles; live path indices under the board |
| Game state | Current session (status, clock, score, combo, counts) |
| Player | +coins, +XP, trigger any achievement, reset local data |
| Haptics / Sounds | Fire every pattern and effect |
| Storage migration | Writes a v0 save plus a corrupt primary into a sandbox store and loads it |
| Performance | Boot timings, last board generation time, trie size, 50-board benchmark |
| Log level | debug / info / warn / error / silent |

## Logging

`createLogger(scope)` writes structured entries (`[scope] message {data}`)
and keeps the last 200 in memory. Default level: `debug` in development,
`warn` in production, `silent` in tests. Nothing logs per gesture frame: the
gesture pipeline only logs on state changes.

## Reproducing a bad board

1. Copy the seed from the results screen (selectable text).
2. Debug › Board by seed › Generate: inspect quality numbers and word list.
3. Add a regression test with `generateBoard(seed, dict)` if it is a bug.

## Common issues

- **Gesture feels laggy in development**: dev mode runs JS unoptimised; test a
  Release build.
- **"Unable to resolve wordData"**: run `npm run dict:build`.
- **Tests fail with worklets errors**: the Jest config must use
  `react-native-reanimated/jest/resolver` and `setUpTests()` (already set in
  `package.json` / `tests/setupAfterEnv.ts`).
