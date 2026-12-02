/**
 * Haptic patterns. The pattern table is the single place to tune feel; the
 * driver is injected so tests (and devices without a Taptic Engine) work.
 *
 * Tuning intent (verify on a physical iPhone; see docs/TESTING.md checklist):
 *   tile select  -> barely-there tick      valid       -> crisp, satisfying
 *   invalid      -> soft double bump        duplicate   -> neutral single tap
 *   long word    -> success + rising taps   level up    -> big celebratory roll
 */
import { createLogger } from '../utils/logger';

export type ImpactStyle = 'light' | 'medium' | 'heavy' | 'soft' | 'rigid';
export type NotificationStyle = 'success' | 'warning' | 'error';

export type HapticPattern =
  | 'tileStart'
  | 'tileConnect'
  | 'backtrack'
  | 'valid'
  | 'invalid'
  | 'duplicate'
  | 'longWord'
  | 'veryLongWord'
  | 'combo'
  | 'achievement'
  | 'levelUp'
  | 'uiTap'
  | 'questComplete'
  | 'legendaryReveal';

export type HapticStep =
  | { kind: 'selection'; at: number }
  | { kind: 'impact'; style: ImpactStyle; at: number }
  | { kind: 'notification'; style: NotificationStyle; at: number };

export interface HapticDriver {
  selection(): Promise<void>;
  impact(style: ImpactStyle): Promise<void>;
  notification(style: NotificationStyle): Promise<void>;
}

/** `at` is the delay in ms from the start of the pattern. */
export const HAPTIC_PATTERNS: Record<HapticPattern, readonly HapticStep[]> = {
  tileStart: [{ kind: 'impact', style: 'light', at: 0 }],
  tileConnect: [{ kind: 'selection', at: 0 }],
  backtrack: [{ kind: 'impact', style: 'soft', at: 0 }],
  valid: [
    { kind: 'impact', style: 'medium', at: 0 },
    { kind: 'impact', style: 'light', at: 70 },
  ],
  invalid: [
    { kind: 'impact', style: 'soft', at: 0 },
    { kind: 'impact', style: 'soft', at: 90 },
  ],
  duplicate: [{ kind: 'impact', style: 'light', at: 0 }],
  longWord: [
    { kind: 'notification', style: 'success', at: 0 },
    { kind: 'impact', style: 'medium', at: 140 },
  ],
  veryLongWord: [
    { kind: 'notification', style: 'success', at: 0 },
    { kind: 'impact', style: 'medium', at: 120 },
    { kind: 'impact', style: 'heavy', at: 220 },
  ],
  combo: [
    { kind: 'impact', style: 'rigid', at: 0 },
    { kind: 'impact', style: 'rigid', at: 60 },
    { kind: 'impact', style: 'heavy', at: 130 },
  ],
  achievement: [
    { kind: 'notification', style: 'success', at: 0 },
    { kind: 'impact', style: 'light', at: 180 },
  ],
  levelUp: [
    { kind: 'impact', style: 'heavy', at: 0 },
    { kind: 'impact', style: 'medium', at: 90 },
    { kind: 'impact', style: 'medium', at: 170 },
    { kind: 'notification', style: 'success', at: 280 },
  ],
  uiTap: [{ kind: 'selection', at: 0 }],
  questComplete: [
    { kind: 'notification', style: 'success', at: 0 },
    { kind: 'impact', style: 'light', at: 120 },
  ],
  /** Short build-up then a firm landing, timed to the reveal animation (~450 ms). */
  legendaryReveal: [
    { kind: 'impact', style: 'light', at: 0 },
    { kind: 'impact', style: 'medium', at: 120 },
    { kind: 'impact', style: 'medium', at: 240 },
    { kind: 'impact', style: 'heavy', at: 420 },
    { kind: 'notification', style: 'success', at: 520 },
  ],
};

/** Minimum spacing between selection ticks during very fast swipes (ms). */
export const TILE_TICK_MIN_INTERVAL_MS = 22;

const log = createLogger('haptics');

export class HapticService {
  enabled = true;
  private lastTickAt = -Infinity;
  private unsupported = new Set<string>();

  constructor(
    private readonly driver: HapticDriver,
    private readonly schedule: (fn: () => void, ms: number) => unknown = (fn, ms) => setTimeout(fn, ms),
    private readonly now: () => number = () => Date.now(),
  ) {}

  trigger(pattern: HapticPattern): void {
    if (!this.enabled) return;
    if (pattern === 'tileConnect' || pattern === 'backtrack') {
      const t = this.now();
      if (t - this.lastTickAt < TILE_TICK_MIN_INTERVAL_MS) return;
      this.lastTickAt = t;
    }
    for (const step of HAPTIC_PATTERNS[pattern]) {
      if (step.at === 0) this.run(step);
      else this.schedule(() => this.run(step), step.at);
    }
  }

  /** Runs one step; on failure falls back to a simpler effect once, then gives up on that effect. */
  private run(step: HapticStep): void {
    const key = step.kind === 'selection' ? 'selection' : `${step.kind}:${step.style}`;
    if (this.unsupported.has(key)) {
      this.fallback(step);
      return;
    }
    let p: Promise<void>;
    try {
      p =
        step.kind === 'selection'
          ? this.driver.selection()
          : step.kind === 'impact'
            ? this.driver.impact(step.style)
            : this.driver.notification(step.style);
    } catch (e) {
      this.markUnsupported(key, e);
      this.fallback(step);
      return;
    }
    p.catch((e: unknown) => {
      this.markUnsupported(key, e);
      this.fallback(step);
    });
  }

  private fallback(step: HapticStep): void {
    if (step.kind === 'impact' && (step.style === 'soft' || step.style === 'rigid')) {
      // soft/rigid are iOS 13+ only: approximate with light/medium.
      void this.driver.impact(step.style === 'soft' ? 'light' : 'medium').catch(() => undefined);
    } else if (step.kind === 'notification') {
      void this.driver.impact('medium').catch(() => undefined);
    }
  }

  private markUnsupported(key: string, e: unknown): void {
    if (!this.unsupported.has(key)) {
      this.unsupported.add(key);
      log.info('haptic effect unsupported, using fallback', { key, error: String(e) });
    }
  }
}

/** Driver that does nothing (tests, web, or when expo-haptics is unavailable). */
export const nullHapticDriver: HapticDriver = {
  selection: async () => undefined,
  impact: async () => undefined,
  notification: async () => undefined,
};
