/**
 * Animation timings. Feedback animations are short and never block input:
 * the board accepts a new word while any of these are still running.
 */
export const durations = {
  tileSelect: 90,
  tileFlash: 420,
  wordFeedback: 900,
  pointsFloat: 850,
  toast: 2600,
  screenFade: 180,
} as const;

export const springs = {
  tile: { damping: 14, stiffness: 420, mass: 0.6 },
  pop: { damping: 10, stiffness: 300, mass: 0.7 },
  gentle: { damping: 18, stiffness: 180, mass: 1 },
} as const;
