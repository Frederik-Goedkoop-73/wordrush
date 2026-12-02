# Quests (0.3.0)

Daily and weekly quests give short-term goals on top of lifetime
achievements. They are fully offline, tracked automatically from finished
rounds, and paid automatically, exactly once, with **fixed** XP and coins.
There are no streaks, streak penalties, paid rerolls or new currencies.

## Structure

| Set | Quests | Resets (device local time) |
|---|---|---|
| Daily | 3: Common, Common, Hard | Every day at midnight |
| Weekly | 3: Common, Common, Hard | Monday at midnight |
| Weekly Legendary | 1, revealed only after all three weekly quests are complete | With the weekly set |

- Legendary quests never appear in the daily pool. This is enforced three
  times: the daily target type has no `legendary` key, the generator refuses
  it, and `sanitize` drops a daily quest marked Legendary.
- Legendary progress starts at the moment it is unlocked. The round that
  completes the third weekly quest does not count towards it.
- No two quests in the same set share an objective. "Same objective" means
  same type and same mode (`words_found` in Zen and `words_found` in any mode
  are different; `long_words` with 5+ and with 6+ letters are the same). The
  Legendary also differs from the three regular weekly objectives.
- The previous period's templates are avoided when possible, so consecutive
  days rarely repeat a quest.

## Screen

Home → **Quests** (new nav button between Awards and Shop). A gold dot on
the button means a Legendary is waiting to be revealed.

- Segmented **Daily / Weekly** tabs (same style as the shop tabs).
- Completed counter (`2/3 completed`, `3/4` once the Legendary is revealed)
  and a live countdown to the next reset (`Resets in 5h 07m`, `2d 4h`).
- Each card: title, objective, rarity badge, progress bar, `progress/target`,
  `+XP` and `+coins`; a ✓ when complete.
- Card border colour by rarity (`src/theme/questRarity.ts`):

  | Rarity | Colour | Source |
  |---|---|---|
  | Common | `#8D9BD0` grey | identical to the Normal cosmetic rarity (`RARITY_COLOR.normal`) |
  | Hard | `#FF5A5F` red | quest-only |
  | Legendary | `#FFD34D` gold | identical to the Legendary cosmetic rarity (`RARITY_COLOR.legendary`) |

- Weekly tab before the reveal: a dashed gold "??? Legendary quest" card
  saying how many weekly quests remain.
- **Legendary reveal** (once per Legendary, `LegendaryReveal.tsx`): the card
  flips in from edge-on with a spring while a gold ring flares and fades
  (~700 ms), with its own sound (`legendary_reveal.wav`, ~1.1 s rising
  arpeggio) and haptic pattern (`legendaryReveal`: light, medium, medium,
  heavy, success over 520 ms). Reduced motion: a plain fade, same sound and
  haptic. The screen opens on the Weekly tab when a reveal is pending. The
  reveal is recorded immediately, so leaving mid-animation never replays it.
- Results screen: a "Quests complete" card lists quests finished by that
  round with their rewards, any level-up bonus caused by quest XP, and
  "Legendary quest unlocked!". Completion plays `quest_complete.wav` and the
  `questComplete` haptic.

## Mechanics

### Periods and keys

`src/quests/questClock.ts`. Daily key = local date `YYYY-MM-DD`; weekly key
= local date of that week's Monday. Built with local `Date` constructors, so
daylight-saving days (23 h / 25 h) still reset at local midnight (tested in
Europe/Brussels). Keys compare chronologically as strings.

### Refresh (rollover)

`refreshQuests(profile, now)` runs on launch, on return to the foreground,
when the Quests screen gains focus, when its countdown rolls over, and before
every tracked round. For each period:

1. Pay any quest that is complete but unpaid (defensive; normally none).
2. If there is no set, or the current key is **later** than the stored key,
   count the unfinished quests as `stats.expired` (informational only: no
   penalty) and generate the new set.
3. If the current key is **earlier** (device clock moved back), keep the
   stored set. Setting the clock back and forth therefore cannot regenerate
   or reroll quests.

A round that starts before midnight and ends after it counts towards the new
day's quests (it is tracked when it finishes).

### Generation

`src/quests/questGenerator.ts`. Deterministic: seeded from
`player id + period + period key`. Regenerating the same period (crash,
corrupted set repaired on load) produces the identical quests, so there is
nothing to farm. The scarcer Hard slot is filled first; then the Commons,
each excluding objectives already in the set. A config that cannot fill a
set without duplicates throws (caught by the config tests, never in play).

### Tracking

`src/quests/questTracker.ts`. Quests read a `QuestEvent` built from the
engine's `RoundSummary` (`roundEvent()`); the engine itself knows nothing
about quests.

| Objective | Counts | Progress |
|---|---|---|
| `words_found` | words found | cumulative |
| `long_words` | words with ≥ `minLength` letters | cumulative |
| `rounds_played` | completed rounds | cumulative |
| `total_score` | points | cumulative |
| `coins_earned` | word coins **before** Coin Boost | cumulative |
| `round_score` | points in one round | best round |
| `round_words` | words in one round | best round |
| `combo` | best combo in one round | best round |

Any objective can be limited to one mode (`mode: 'blitz'`). Progress is
clamped to the target; completed quests never change again. Each event id
(the round id) is processed once (`processedEvents`, last 50).

### Rewards

`src/quests/questRewards.ts`. Rewards are snapshotted into each quest when
it is generated, so a balance change never alters an active quest.

- Fixed: XP/Coin Boost multipliers and the reward carry are not used.
- XP that crosses a level pays the normal fixed level-up coins.
- Paid exactly once: a quest is paid only if `rewardedAt` is empty **and**
  its id is not in the reward ledger (`rewardHistory`, last 200). Quest ids
  are `period:periodKey:slot` and therefore unique forever.
- Order after a round: round rewards (`applyRound`, boosted) → quest
  tracking → quest rewards (fixed) → Legendary unlock → `settleProgress`
  (quest achievements and exclusive cosmetics). Score is never touched.

Current values (`src/config/questConfig.ts`, `QUEST_REWARDS`):

| | Common | Hard | Legendary |
|---|---|---|---|
| Daily | 75 XP, 20 coins | 200 XP, 50 coins | — |
| Weekly | 300 XP, 75 coins | 600 XP, 150 coins | 1,500 XP, 400 coins |

Full set per period: daily 350 XP + 90 coins; weekly 1,200 XP + 300 coins,
plus 1,500 XP + 400 coins for the Legendary.

## Templates

14 templates in `QUEST_TEMPLATES`. A template lists target pools per period
and rarity; it only enters the pools it has targets for. Example:

```ts
{
  id: 'quest.words',               // stable, never reused
  title: 'Word Collector',
  text: 'Find {n} words in any mode.',
  objective: { type: 'words_found' },
  targets: {
    daily:  { common: [25, 30, 40], hard: [80, 100] },
    weekly: { common: [150, 200], hard: [400, 500], legendary: [900, 1200] },
  },
  weight: 2,                       // optional pick weight
}
```

Balancing = edit targets, weights or `QUEST_REWARDS`; no code changes. Add a
quest = add a template with a new id. `tests/quests/questConfig.test.ts`
checks ids, positive targets, no daily Legendary, two Common + one Hard
slots, and that every pool has enough distinct objectives.

## Achievements and exclusive cosmetics

| Achievement | Condition | Coins | Exclusive |
|---|---|---|---|
| Quest Starter | 1 quest | 20 | — |
| Quest Seeker | 25 quests | 75 | Theme **Expedition** (Epic, SVG background) |
| Pathfinder | 100 quests | 200 | Avatar **Compass** (Epic, SVG) |
| Quest Master | 300 quests | 400 | — |
| Legend Hunter | 1 Legendary quest | 100 | Avatar **Laurel** (Legendary, SVG) |
| Mythmaker | 10 Legendary quests | 300 | Theme **Mythic** (Legendary, SVG background) |

Counts include daily, weekly and Legendary quests (`stats.completed`);
Legendary ones are also counted in `stats.legendaryCompleted`. New condition
types: `quests_completed`, `legendary_quests_completed`. Art is placeholder
SVG (`assets/avatars/compass.svg`, `laurel.svg`,
`assets/themes/backgrounds/expedition.svg`, `mythic.svg`); the two themes
reuse the Slate and Nebula music until bespoke tracks exist.

## Persistence

Stored in `profile.quests` (save schema v3, see [DATA_MODEL.md](DATA_MODEL.md)):
assignments, progress, completion and reward timestamps, the Legendary and
its reveal time, lifetime stats, the reward ledger and processed event ids.
Saved with the rest of the profile (checksummed primary + backup).
`sanitize` repairs damaged quest data without inventing progress: a
malformed set is dropped and regenerated identically for the same period; an
unfinished quest cannot claim full progress; a quest the ledger lists as paid
stays paid.

## Code map

| File | Role |
|---|---|
| `src/types/quests.ts` | Types |
| `src/config/questConfig.ts` | Templates, rewards, slots, limits |
| `src/quests/questClock.ts` | Local periods, keys, countdown |
| `src/quests/questGenerator.ts` | Deterministic set and Legendary generation |
| `src/quests/questTracker.ts` | Event → progress |
| `src/quests/questRewards.ts` | Fixed payout, ledger, level-up coins |
| `src/quests/questService.ts` | Refresh, process event, Legendary unlock, settle |
| `src/quests/questSanitize.ts` | Load-time repair |
| `src/theme/questRarity.ts` | Rarity colours and labels |
| `src/components/quests/*` | `QuestCard`, `LegendaryReveal`, `QuestCountdown` |
| `app/quests.tsx` | Quests screen |
| `src/store/playerStore.ts` | `applyRoundResult` (round then quests), `refreshQuests`, `markLegendaryRevealed` |

Debug screen (development builds): current period keys, a button per active
quest to complete it through the real reward path, and "Refresh quests now".

## Tests

`tests/quests/` (64 tests) and `tests/components/quests.test.tsx`:
generation (counts, rarities, no daily Legendary over 1,200 sets, no repeated
objectives, determinism, template-driven), resets (midnight, Monday,
month/year edges, DST, clock moved back, long absence), tracking
(cumulative/best/mode), Legendary (hidden until three done, starts at zero,
paid once, removed at reset, reveal once), save persistence (round trip,
restart, v2 → v3 migration, repair), duplicate reward prevention (ledger,
event ids, store-level double application), achievements and exclusives, and
the screen (rarity colours, counter, countdown, reveal sound/haptic once).
