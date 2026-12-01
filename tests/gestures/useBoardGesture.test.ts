/**
 * Drives the real board-gesture hook with synthetic touch events. Native
 * modules are replaced by minimal stand-ins: shared values become plain
 * objects and scheduleOnRN calls through synchronously, so the exact worklet
 * code that runs on the UI thread is exercised here on the JS thread.
 */
import { computeGeometry, tileCenter, type BoardGeometry } from '../../src/gestures/hitTesting';

type Config = {
  onBegin: (e: { x: number; y: number }) => void;
  onUpdate: (e: { x: number; y: number }) => void;
  onFinalize: (e: { x: number; y: number; canceled: boolean }) => void;
};
let captured: Config | null = null;

jest.mock('react-native-gesture-handler', () => ({
  usePanGesture: (config: Config) => {
    captured = config;
    return { config };
  },
}));
jest.mock('react-native-reanimated', () => ({
  useSharedValue: <T>(v: T) => ({
    value: v,
    set(n: T) {
      this.value = n;
    },
  }),
}));
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (fn: (...a: unknown[]) => void, ...args: unknown[]) => fn(...args),
}));

// eslint-disable-next-line import/first
import { useBoardGesture } from '../../src/gestures/useBoardGesture';

const g: BoardGeometry = computeGeometry(400, 4, 0.035, 0.12, 0.42);
const at = (i: number) => tileCenter(i, g);

// Called as a plain function: every React-dependent import is mocked above.
function useSetup(enabled = true) {
  const geometry = { value: g as BoardGeometry | null } as never;
  const enabledSV = { value: enabled } as never;
  const changes: [number[], string][] = [];
  const submits: number[][] = [];
  const cancels: number[][] = [];
  const state = useBoardGesture(geometry, enabledSV, {
    onPathChange: (p, c) => changes.push([p, c]),
    onSubmit: (p) => submits.push(p),
    onCancel: (p) => cancels.push(p),
  });
  const cfg = captured as Config;
  return { cfg, state, changes, submits, cancels, enabledSV: enabledSV as unknown as { value: boolean } };
}

describe('useBoardGesture', () => {
  it('selects the first tile immediately on touch down', () => {
    const { cfg, changes, state } = useSetup();
    cfg.onBegin(at(5));
    expect(changes).toEqual([[[5], 'start']]);
    expect(state.path.value).toEqual([5]);
  });

  it('builds a word along a swipe and submits on release', () => {
    const { cfg, submits, state } = useSetup();
    cfg.onBegin(at(0));
    cfg.onUpdate(at(1));
    cfg.onUpdate(at(2));
    cfg.onFinalize({ ...at(2), canceled: false });
    expect(submits).toEqual([[0, 1, 2]]);
    expect(state.path.value).toEqual([]);
  });

  it('catches intermediate tiles in a single fast event', () => {
    const { cfg, submits } = useSetup();
    cfg.onBegin(at(0));
    cfg.onUpdate(at(15)); // one event, three tiles away diagonally
    cfg.onFinalize({ ...at(15), canceled: false });
    expect(submits).toEqual([[0, 5, 10, 15]]);
  });

  it('backtracks immediately', () => {
    const { cfg, changes, submits } = useSetup();
    cfg.onBegin(at(0));
    cfg.onUpdate(at(1));
    cfg.onUpdate(at(2));
    cfg.onUpdate(at(1));
    expect(changes[changes.length - 1]).toEqual([[0, 1], 'backtrack']);
    cfg.onFinalize({ ...at(1), canceled: false });
    expect(submits).toEqual([[0, 1]]);
  });

  it('only notifies JS when the selection changes (not per touch event)', () => {
    const { cfg, changes } = useSetup();
    cfg.onBegin(at(0));
    const c = at(0);
    for (let i = 0; i < 30; i++) cfg.onUpdate({ x: c.x + (i % 3), y: c.y });
    expect(changes).toHaveLength(1);
  });

  it('cancels (does not submit) when the system interrupts the gesture', () => {
    const { cfg, submits, cancels, state } = useSetup();
    cfg.onBegin(at(0));
    cfg.onUpdate(at(1));
    cfg.onFinalize({ ...at(1), canceled: true });
    expect(submits).toEqual([]);
    expect(cancels).toEqual([[0, 1]]);
    expect(state.path.value).toEqual([]);
  });

  it('cancels when the board is disabled mid-gesture (pause / time up)', () => {
    const { cfg, submits, cancels, enabledSV } = useSetup();
    cfg.onBegin(at(0));
    cfg.onUpdate(at(1));
    enabledSV.value = false;
    cfg.onUpdate(at(2)); // ignored while disabled
    cfg.onFinalize({ ...at(2), canceled: false });
    expect(submits).toEqual([]);
    expect(cancels).toEqual([[0, 1]]);
  });

  it('ignores touches while disabled', () => {
    const { cfg, changes, submits } = useSetup(false);
    cfg.onBegin(at(0));
    cfg.onUpdate(at(1));
    cfg.onFinalize({ ...at(1), canceled: false });
    expect(changes).toEqual([]);
    expect(submits).toEqual([]);
  });

  it('allows a new word immediately after submission', () => {
    const { cfg, submits } = useSetup();
    cfg.onBegin(at(0));
    cfg.onUpdate(at(1));
    cfg.onFinalize({ ...at(1), canceled: false });
    cfg.onBegin(at(4));
    cfg.onUpdate(at(5));
    cfg.onFinalize({ ...at(5), canceled: false });
    expect(submits).toEqual([
      [0, 1],
      [4, 5],
    ]);
  });

  it('starts the word on the first tile entered when the touch began in a gap', () => {
    const { cfg, changes } = useSetup();
    cfg.onBegin({ x: 1, y: 1 }); // board padding, no tile
    expect(changes).toEqual([]);
    cfg.onUpdate(at(0));
    expect(changes).toEqual([[[0], 'start']]);
  });
});
