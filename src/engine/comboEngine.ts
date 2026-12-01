/**
 * Combo chain: each accepted word within COMBO_WINDOW_MS of the previous
 * accepted word extends the chain. Invalid and duplicate words do not touch
 * the chain; it simply expires when the window runs out (spec section 8).
 * All times are game-clock ms, so pausing freezes the combo too.
 */
import { COMBO_MILESTONES, COMBO_WINDOW_MS } from '../config/scoringConfig';

export interface ComboState {
  count: number;
  lastAcceptedAtMs: number | null;
}

export const EMPTY_COMBO: ComboState = { count: 0, lastAcceptedAtMs: null };

export function isComboActive(state: ComboState, nowMs: number, windowMs = COMBO_WINDOW_MS): boolean {
  return state.lastAcceptedAtMs !== null && state.count > 0 && nowMs - state.lastAcceptedAtMs <= windowMs;
}

/** Returns the chain after an accepted word at `nowMs`. */
export function registerAccepted(state: ComboState, nowMs: number, windowMs = COMBO_WINDOW_MS): ComboState {
  const count = isComboActive(state, nowMs, windowMs) ? state.count + 1 : 1;
  return { count, lastAcceptedAtMs: nowMs };
}

/** Chain as seen at `nowMs` (count drops to 0 once expired). */
export function currentCombo(state: ComboState, nowMs: number, windowMs = COMBO_WINDOW_MS): ComboState {
  return isComboActive(state, nowMs, windowMs) ? state : EMPTY_COMBO;
}

/** Fraction of the window remaining, 0..1 (drives the combo ring). */
export function comboTimeRemaining(state: ComboState, nowMs: number, windowMs = COMBO_WINDOW_MS): number {
  if (!isComboActive(state, nowMs, windowMs) || state.lastAcceptedAtMs === null) return 0;
  return Math.max(0, 1 - (nowMs - state.lastAcceptedAtMs) / windowMs);
}

export function isComboMilestone(count: number): boolean {
  return COMBO_MILESTONES.includes(count);
}
