# Performance

## Design decisions

- **Gesture hot path on the UI thread.** Hit testing, interpolation and
  selection rules are worklets; tile highlights and the trail animate from
  shared values. JS work happens only when the selection changes.
- **No React renders per frame.** Only `CurrentWord` re-renders when a tile
  is added/removed; HUD components subscribe to narrow Zustand selectors
  (the timer re-renders once per second, the score once per word).
- **Dictionary parsed once**, during the splash screen: two string splits into
  `Set`s and one trie build into typed arrays. Generated data is a single
  string literal per tier rather than a 63k-element array literal.
- **Boards prepared ahead.** The first board is generated at boot; the next one
  while the results screen animates in, so Play / Play again are instant.
- **Audio preloaded.** All players are created at boot; playback only seeks and
  plays. Two voices per tile note allow fast repeats.
- **Animations never block input.** Feedback is `pointerEvents="none"` and the
  board accepts a new gesture during any animation.

## Measured (development machine, Node 22 JIT)

| Step | Time |
|---|---|
| Parse dictionary (63k words) | ~20 ms |
| Build trie | ~21–26 ms |
| Solve a board | ~0.1 ms median |
| Generate a gated board | ~0.25 ms median, 1.7 ms max |

Hermes on a phone will be slower (no JIT). These are **not device numbers**:
use Debug › Performance on a Release build and record results in the device
checklist.

## Profiling

- **FPS**: iOS Xcode › Instruments › Animation Hitches / Core Animation FPS;
  Android: Developer options › Profile HWUI rendering, or Perfetto.
- **JS thread**: React Native DevTools › Performance tab (development build);
  look for long tasks while swiping (there should be none).
- **React renders**: React DevTools Profiler; enable "highlight updates" and
  swipe: only the current-word label should flash.
- **Startup**: Debug › Performance boot timings; or Xcode Instruments › App
  Launch.
- **Memory**: Xcode Memory Graph after 20 rounds; trie and sets should be the
  only large retained objects (~a few MB).
