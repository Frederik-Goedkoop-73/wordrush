# Game engine

All files in `src/engine/` are pure TypeScript: no React, no React Native, no
timers, no randomness except through an injected seed. The engine can be run
in Node (tests, `scripts/analyseBoards.ts`) and could be reused on a server to
validate submitted rounds later.

## Board

- 16 original dice (`DICE` in `src/config/gameConfig.ts`), 6 faces each, face
  totals derived from English letter frequencies with vowels slightly boosted.
  The Q face is stored as `"QU"`.
- `rollBoard(rng)` shuffles the dice into the 16 positions and rolls one face
  each (Boggle-style dice mechanics; the dice set itself is our own).
- `generateBoard(seed, dictionary)`:
  1. `createRng(seed)` (cyrb53-style hash → mulberry32).
  2. Roll a board, solve it, rate it (`rateBoard`).
  3. Accept the first board passing `BOARD_QUALITY`; otherwise keep the most
     desirable board seen and stop after `maxAttempts`.
  The same seed always yields the same board because every attempt consumes the
  same RNG stream. Seeds are shown on the results screen and accepted by the
  debug screen.
- `parseBoard("CATS/DOGE/QUIT/...")` builds fixed boards for tests/debugging.

## Solver

`solveBoard(board, trie)` runs a DFS from every tile. Each step walks the trie
by the tile's face (one or two letters), so impossible prefixes are pruned
immediately. A `Uint8Array` tracks used tiles. Result: `Map<word, path>`.

## Session state machine

```mermaid
stateDiagram-v2
  [*] --> ready: createSession
  ready --> playing: startSession
  playing --> paused: pauseSession (app background, pause button)
  paused --> playing: resumeSession
  playing --> finished: advanceClock reaches duration / finishSession
  paused --> finished: finishSession (End round)
  finished --> [*]
```

- `advanceClock(session, deltaMs)` is the only way time passes. The UI calls it
  every 100 ms while playing (`useGameTimer`), clamped to 500 ms per tick.
- `submitPath` returns `{ session, event }`; events: `accepted`, `duplicate`,
  `rejected` (with a short message), `ignored`.
- Combos (`comboEngine.ts`) use game-clock time, so pausing freezes the combo
  window. Invalid and duplicate words never touch the combo: it just expires.
- `summarizeSession` produces the `RoundSummary` consumed by rewards and the
  results screen (missed examples are common-tier words, longest first).

## Words and letters

- Minimum length is in letters, not tiles: Qu + 1 tile = 3 letters.
- Validation is case-insensitive; all internal words are lower case.
