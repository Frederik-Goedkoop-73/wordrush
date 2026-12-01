# Game balance

All values live in `src/config/`. Numbers below were measured with
`npm run boards:analyse -- 2000` (Node 22, dictionary v1).

## Boards

| Metric (2,000 boards) | min | p5 | median | p95 | max |
|---|---|---|---|---|---|
| Raw boards: common words | 0 | 13 | 42 | 93 | 156 |
| Raw boards: common 5+ letter words | 0 | 0 | 8 | 32 | 65 |
| Gated boards: common words | 40 | 42 | 61 | 106 | 207 |
| Gated boards: attempts needed | 1 | 1 | 1 | 5 | 15 |

The gate (`BOARD_QUALITY`): ≥ 40 common words, ≥ 6 common words of 5+ letters,
≤ 400 common words, up to 40 attempts. 49% of raw boards pass; no gated board
needed the best-of-40 fallback in the sample. Generation takes ~0.25 ms median
in Node (expect several times more on Hermes: measure with Debug ›
Performance › Benchmark).

## Scoring (spec table)

| Length | 3 | 4 | 5 | 6 | 7 | 8 | 9+ |
|---|---|---|---|---|---|---|---|
| Points | 100 | 200 | 400 | 700 | 1100 | 1600 | 2200 |
| Coins | 1 | 2 | 3 | 5 | 8 | 12 | 16 |

Combo: accepted words within 3 s of the previous accepted word; multipliers
1.0, 1.1, 1.2, 1.3, 1.4 (cap). Points are multiplied and rounded to 10; coins
are not multiplied (assumption: keeps the cosmetic economy predictable; flip
`COMBO_APPLIES_TO_COINS` to change). Long-word celebration from 6 letters;
combo milestones at 3, 5, 8, 12.

## Progression

- XP per word = 10 + 5 × (length − 3); +25 per completed round.
- Level n → n+1 needs 200 + 75 × (n − 1) XP (level 2 at 200, level 10 at 4,050
  total, level 20 at 16,325). Cap 99.
- Level-up bonus coins = 20 + 10 × floor(level / 5).

A typical Classic round (15–25 words) earns ~250–450 XP and 30–60 coins before
achievement bonuses, so the first cheap items (120–150 coins) unlock after
2–4 rounds and the most expensive (600, level 10) after a few dozen.

## Shop

13 paid cosmetic items (120–600 coins; two need level 5 or 10) plus 6 free
starter items. No energy, timers, loot boxes or pay-to-win.

## Tuning checklist

- Too many weak boards → raise `minCommonWords` (cost: more attempts).
- Rounds feel too short/long → `GAME_MODES` durations.
- Economy too slow → shop prices first, then coin table.
