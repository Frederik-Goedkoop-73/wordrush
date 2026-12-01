# Gestures

Gesture handling is the most important technical component of WordRush.

## Design

- **One board-level pan gesture** (`usePanGesture` from Gesture Handler v3)
  wraps the board. Tiles have no touch handlers.
- `minDistance: 0` so the first tile lights up on touch-down (`onBegin`), not
  after the finger moves. `maxPointers: 1` ignores accidental second fingers.
- All callbacks are **worklets** on the UI thread. They update shared values
  (`path`, `finger`) that drive tile highlights (`useAnimatedStyle`) and the SVG
  trail (`useAnimatedProps`) directly.
- JS is called (`scheduleOnRN`) only when the selection changes, and on
  release. Haptics, sound and the current-word label run there. Touch-move
  events that do not change the selection cost nothing on the JS thread.

## Hit testing (`hitTesting.ts`)

```
pitch = tileSize + gap
first touch: whole cell (tile + half gap on each side)      -> generous start
dragging:    circle radius = hitRadiusRatio (0.42) * pitch  -> clean diagonals
```

Moving diagonally from tile A to tile D passes the corner where four tiles
meet. That corner is 0.71 × pitch from every centre, outside every 0.42 circle,
so the side tiles B and C are never picked up by accident. Keep the ratio below
0.5 (otherwise neighbouring circles overlap).

## Interpolation (`pathInterpolation.ts`)

A fast swipe can move more than a tile between two touch events. Each update
samples the segment from the previous point to the current one every
`interpolationStepRatio` (0.2) × pitch and hit-tests every sample, so no
intermediate tile is skipped. Tested with a single event spanning the whole
row and the whole diagonal.

## Selection rules (`pathReducer.ts`)

| Finger enters | Result |
|---|---|
| any tile, empty path | start |
| last tile | nothing |
| second-to-last tile | backtrack (pop last) |
| tile already in path | ignored (no reuse) |
| non-adjacent tile | ignored (no jumps) |
| adjacent unused tile | extend |

## Release and interruption

- `onFinalize` with `canceled: false` → submit. The path is cleared first, so
  the next word can start immediately; feedback animations never block input.
- `canceled: true` (system gesture, incoming call, notification shade) →
  cancel: nothing is submitted.
- If the board becomes disabled mid-gesture (pause, app background, time up)
  further moves are ignored and release cancels.

## Tuning on device

Values live in `BOARD_LAYOUT` (`src/config/gameConfig.ts`):

| Value | Default | Effect |
|---|---|---|
| `hitRadiusRatio` | 0.42 | Larger = easier to hit tiles, harder to make clean diagonals |
| `interpolationStepRatio` | 0.2 | Smaller = denser sampling (slightly more UI-thread work) |
| `gapRatio` | 0.12 | Visual gap; also the "dead zone" width between tiles |
| `paddingRatio` | 0.035 | Board inset |

Use Debug › "Show tile hitboxes" and "Selection path inspector" while tuning.
These defaults are reasoned and unit-tested but **not yet tuned on a physical
phone**.

## Tests

`tests/gestures/`: geometry, hit testing, interpolation (fast swipes, fast
diagonals, backtracking within one event, knight-move rejection), selection
rules, and the real `useBoardGesture` hook driven by synthetic events
(start-on-touch-down, submit, cancel, disable mid-gesture, no JS calls without
selection changes, immediate next word).
