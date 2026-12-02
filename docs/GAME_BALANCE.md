# Game balance

All values live in `src/config/`. Progression rules are described in
[PROGRESSION.md](PROGRESSION.md); this page holds the numbers and how they
were checked.

## Boards

Measured with `npm run boards:analyse -- 2000` (Node 22, dictionary v1).

| Metric (2,000 boards) | min | p5 | median | p95 | max |
|---|---|---|---|---|---|
| Raw boards: common words | 0 | 13 | 42 | 93 | 156 |
| Raw boards: common 5+ letter words | 0 | 0 | 8 | 32 | 65 |
| Gated boards: common words | 40 | 42 | 61 | 106 | 207 |
| Gated boards: attempts needed | 1 | 1 | 1 | 5 | 15 |

The gate (`BOARD_QUALITY`): ≥ 40 common words, ≥ 6 common words of 5+ letters,
≤ 400 common words, up to 40 attempts.

## Scoring (unchanged)

| Length | 3 | 4 | 5 | 6 | 7 | 8 | 9+ |
|---|---|---|---|---|---|---|---|
| Points | 100 | 200 | 400 | 700 | 1100 | 1600 | 2200 |
| Coins | 1 | 2 | 3 | 5 | 8 | 12 | 16 |

Combo multipliers 1.0–1.4 apply to points only. Score is never affected by
upgrades.

## Economy simulation

`npm run economy:simulate -- 3000 3` plays rounds through the real code:
board generator → game engine (`submitPath`, combos, scoring, coins) →
`summarizeSession` → `rewardEngine.applyRound` (upgrades, carry, level-up
coins, achievements, unlocks) → `questService.processQuestEvent` (daily and
weekly quests on a simulated calendar, fixed rewards, Legendary unlock) →
shop/upgrade engines. Only the player is modelled. Full output:
[ECONOMY_SIMULATION.md](ECONOMY_SIMULATION.md).

Since 0.3.0 the simulation covers 3,000 rounds per player (long-term level
progression up to L75/L99), quests, permanent upgrades and cosmetic
purchases together, plus a no-quest baseline for comparison. Rounds per
day: Casual 4, Regular 8, Expert 12, starting on a Monday. Players follow
quests: an unfinished quest that requires Blitz or Zen is played in that
mode (Blitz caps words at a third of Classic; Zen is modelled as a 2-minute
sitting); otherwise Classic. The tables below are from the 0.2.0 run
(1,500 Classic rounds, no quests) unless marked 0.3.0.

**Player model (assumption, no telemetry yet).** For each common word on the
board the player finds it with probability `p3 × decay^(length − 3)`, capped by
how many words they can enter in 90 s; finds are spread over the round.

| Profile | p3 | decay | max words | Result: words/round | score | base XP | base coins |
|---|---|---|---|---|---|---|---|
| Casual | 0.25 | 0.60 | 14 | 9.9 | 1,925 | 158 | 16.9 |
| Regular | 0.40 | 0.72 | 24 | 18.2 | 4,038 | 278 | 33.4 |
| Expert | 0.62 | 0.82 | 40 | 31.3 | 8,102 | 477 | 61.5 |

The 0.1 docs estimated 15–25 words and 250–450 XP for a typical Classic round;
the Regular profile sits inside that range.

**Strategies.** Upgrades first (buy the cheapest next tier whenever
affordable, cosmetics only after both are maxed); Cosmetics first (save for
the cheapest eligible cosmetic, upgrades only when none is eligible); Mixed
(buy whichever of the two is cheaper).

### Results (median of 3 players, 1,500 rounds each, 2 min per round)

Rounds to reach a level:

| Player | Strategy | L5 | L10 | L20 | L30 | L50 |
|---|---|---|---|---|---|---|
| Casual | Upgrades first | 5 | 12 | 62 | 204 | 922 (31 h) |
| Casual | Cosmetics first | 5 | 13 | 76 | 270 | 1,079 (36 h) |
| Casual | Mixed | 5 | 12 | 64 | 214 | 963 (32 h) |
| Regular | Upgrades first | 3 | 7 | 34 | 116 | 510 (17 h) |
| Regular | Cosmetics first | 3 | 8 | 43 | 149 | 587 (20 h) |
| Regular | Mixed | 3 | 7 | 35 | 121 | 533 (18 h) |
| Expert | Upgrades first | 2 | 4 | 20 | 67 | 299 (10 h) |
| Expert | Cosmetics first | 2 | 5 | 26 | 86 | 343 (11 h) |
| Expert | Mixed | 2 | 4 | 21 | 71 | 311 (10 h) |

Rounds to purchase milestones:

| Player | Strategy | First upgrade | Both tier 5 | Both maxed | First cosmetic | All purchasable cosmetics |
|---|---|---|---|---|---|---|
| Casual | Upgrades first | 2 | 101 | 1,030 | 1,036 | 1,300 |
| Casual | Cosmetics first | 181 | 503 | 1,455 | 3 | 441 |
| Casual | Mixed | 2 | 175 | 1,356 | 7 | 1,017 |
| Regular | Upgrades first | 1 | 51 | 517 | 520 | 663 |
| Regular | Cosmetics first | 95 | 258 | 737 | 1 | 238 |
| Regular | Mixed | 1 | 90 | 687 | 3 | 510 |
| Expert | Upgrades first | 1 | 27 | 289 | 291 | 367 |
| Expert | Cosmetics first | 50 | 140 | 407 | 1 | 133 |
| Expert | Mixed | 1 | 46 | 383 | 2 | 286 |

### Reading the results

- **Early pacing is fast by design.** The flat 200 XP for levels 1–5 gives a
  Regular player a level per round at the start and level 10 in ~7 rounds
  (~15 min). The quadratic term then takes over: L20 ≈ 1 h, L30 ≈ 4 h,
  L50 ≈ 17–20 h for a Regular player.
- **Upgrades matter but do not dominate.** Upgrades-first reaches L50 ~13%
  sooner than cosmetics-first (Regular: 510 vs 587 rounds). The first tier is
  affordable after 1–2 rounds, so every player sees the mechanic early.
- **Not inflationary while there is something to buy.** Unspent balances stay
  in the hundreds while players are working through the catalogue (Regular,
  mixed: 397–797 coins at rounds 50–250). Total coin sink today is
  36,050 (upgrades) + 24,100 (cosmetics, 0.4.0 catalogue; was 10,050) =
  60,150 coins. Re-simulated for 0.4.0: Regular/mixed still holds 21–1,591
  coins at rounds 50–500, so the bigger catalogue extends the sink without
  starving upgrades.
- **The sink runs out.** Once everything is bought (Regular ≈ 700 rounds,
  ≈ 23 h), coins accumulate (Regular ≈ 22,000 at round 1,000). This is a
  content-volume limit, not a curve problem: each new purchasable avatar or
  theme extends it. Worth revisiting before release.
- **Skill-gated exclusives.** Score Legend (10,000 in Classic, avatar.unicorn)
  was not reached by the Casual or Regular model in 1,500 rounds; Lightning
  (8 words in 10 s) not by Casual. That is intended for Epic/Legendary
  exclusives but means some players never see them.
- **Not simulated:** Blitz and Zen. Zen is untimed, so a patient player can
  earn far more per round than in Classic; the simulation does not model that.

### Quests (0.3.0 run, mixed strategy, median player)

Quest values: [QUESTS.md](QUESTS.md#rewards). Daily set 350 XP + 90 coins,
weekly set 1,200 XP + 300 coins, Legendary 1,500 XP + 400 coins.

| Player | Daily done | Weekly regular done | Legendary per week | Quest XP/day | Quest coins/day | Quest share of XP | of coins |
|---|---|---|---|---|---|---|---|
| Casual (4 rounds/day) | 45% | 58% | 0% | 192 | 50 | 15% | 28% |
| Regular (8 rounds/day) | 98% | 98% | 61% | 635 | 163 | 14% | 24% |
| Expert (12 rounds/day) | 100% | 100% | 100% | 739 | 191 | 6% | 12% |

Rounds to level, without → with quests (mixed strategy):

| Player | L20 | L30 | L50 | L75 |
|---|---|---|---|---|
| Casual | 64 → 56 | 214 → 186 | 963 → 889 | > 3,000 → 2,958 |
| Regular | 35 → 33 | 121 → 109 | 533 → 494 | 1,737 → 1,630 |
| Expert | 21 → 20 | 71 → 67 | 311 → 299 | 1,014 → 997 |

- **Quests are a supplement, not the main income.** They are 6–15% of XP
  and 12–28% of coins. Because rewards are fixed (no Boost multipliers),
  their relative weight is highest for players who play less, which is the
  intended catch-up effect; they shorten the road to L50 by 4–8%.
- **Legendary is for committed players.** Regular players clear all three
  weekly quests most weeks and finish the Legendary in about 6 of 10 weeks;
  experts every week. The casual model (4 short rounds a day, ~9 words per
  round) almost never clears the weekly Hard quest, so it never sees a
  Legendary. If the Legendary should reach casual players, lower the weekly
  Hard cumulative targets or remove one-round objectives (Big Round, Word
  Storm, Chain Reaction, Blitz Star) from the weekly Hard pool.
- **Daily Hard quests are skill-gated** for the casual model (single-round
  bests such as 4,000 points in one round are above its average of ~1,600).
  Daily Commons are completed at roughly the casual model's daily volume.
- **Mode variety.** Quest-following moves 13–52% of rounds out of Classic
  (Blitz/Zen quests). Previous tables assumed Classic only.
- **Inflation unchanged in kind.** Quests add ~50–190 coins a day; once the
  catalogue is bought, balances still accumulate (see checkpoints). Quest
  exclusives (Aurora, Alien, Kraken, Lunar) are earned, not sold, so
  they do not add a coin sink.

### Recommendation

Keep the provisional values for the beta: the curve meets the brief
(fast start, meaningful mid-game, long tail), and the upgrade prices pace the
two upgrades over roughly the same horizon as levels 40–50. Optional tweaks
to consider with real play data: raise `quadratic` to 9–10 if L50 in ~17 h
feels too quick; add more purchasable content (or a higher-priced Legendary
tier) before coins pile up after ~700 rounds.

## Tuning checklist

- Too many weak boards → raise `minCommonWords` (cost: more attempts).
- Levels too fast/slow → `XP_CURVE.quadratic` (late game) or `flatXp` (early).
- Coins piling up → more purchasable cosmetics or higher Legendary prices.
- Upgrades too strong → lower `PERCENT_PER_TIER`, or raise late tier prices.
- Quests too easy/hard → template `targets` in `questConfig.ts`; quest
  income too high/low → `QUEST_REWARDS` (fixed, never boosted).
- Legendary too rare → lower weekly Hard targets (it unlocks only after all
  three weekly quests) or the Legendary targets.
- After any change: `npm run economy:simulate` and update this page.
