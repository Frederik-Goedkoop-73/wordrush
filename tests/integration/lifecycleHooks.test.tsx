import { renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
import { useAppLifecycle } from '../../src/hooks/useAppLifecycle';
import { nextDelta } from '../../src/hooks/useGameTimer';

describe('useAppLifecycle (background / foreground)', () => {
  it('fires onBackground when leaving active and onForeground on return', async () => {
    let handler: ((s: AppStateStatus) => void) | null = null;
    const remove = jest.fn();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, h) => {
      handler = h as (s: AppStateStatus) => void;
      return { remove } as never;
    });
    Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
    const onBg = jest.fn();
    const onFg = jest.fn();
    const { unmount } = await renderHook(() => useAppLifecycle(onBg, onFg));
    handler!('inactive'); // incoming call / control centre
    expect(onBg).toHaveBeenCalledTimes(1);
    handler!('background');
    expect(onBg).toHaveBeenCalledTimes(1); // not twice
    handler!('active');
    expect(onFg).toHaveBeenCalledTimes(1);
    await unmount();
    expect(remove).toHaveBeenCalled();
  });
});

describe('game timer deltas', () => {
  it('uses real elapsed time but clamps stalls', () => {
    expect(nextDelta(1000, 1100)).toBe(100);
    expect(nextDelta(1000, 9000)).toBe(500);
    expect(nextDelta(1000, 900)).toBe(0);
  });
});
