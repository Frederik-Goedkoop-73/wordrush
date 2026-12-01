import { useEffect } from 'react';
import { useGameStore } from '../store/gameStore';

/** Tick interval for the game clock. 100 ms keeps the HUD exact to 0.1 s. */
const TICK_MS = 100;
/**
 * A single tick never advances the clock by more than this. If the JS thread
 * stalls (or timers were suspended while backgrounded), the player does not
 * lose a chunk of time they could not use.
 */
const MAX_TICK_MS = 500;

export function nextDelta(previous: number, now: number): number {
  return Math.min(MAX_TICK_MS, Math.max(0, now - previous));
}

/** Advances the session clock while `running`. */
export function useGameTimer(running: boolean): void {
  const tick = useGameStore((s) => s.tick);
  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      tick(nextDelta(last, now));
      last = now;
    }, TICK_MS);
    return () => clearInterval(id);
  }, [running, tick]);
}
