# Progression system (0.3.0)

The progression system applies gamification principles from Phil's master's
thesis: **clear goals** (visible level, next upgrade tier, unlock
requirements), **immediate feedback** (results screen breakdown, toasts),
**progression** (hybrid XP curve), **fixed rewards** (level-up and achievement
coins are fixed and announced), **prize pacing** (frequent early levels,
scheduled level and achievement unlocks), **personalisation** (one avatar, one
theme) and **achievement-based rewards** (coins and exclusive cosmetics).

Since 0.3.0 the game has **daily and weekly quests** (see
[QUESTS.md](QUESTS.md)), added at Phil's request and overriding the earlier
"no daily quests in beta" decision. It still deliberately has **no** streaks
or streak penalties, paid rerolls, loot boxes, consumable boosters or second
currency.

## The economy in one table

| Element | Earned from | Spent on | Config |
|---|---|---|---|
| Score | Words × combo (pure skill) | Nothing; personal bests and score achievements | `scoringConfig.ts` |
| XP | Words + round completion, × XP Boost | Nothing; drives levels | `progressionConfig.ts` |
| Level | XP curve | Level-reward cosmetics, minimum level for some purchases | `progressionConfig.ts` |
| Coins | Words × Coin Boost; fixed level-up, achievement and quest bonuses | Upgrades, avatars, themes | `upgradeConfig.ts`, `avatarConfig.ts`, `themeConfig.ts` |
| Upgrades | Coins | Permanent XP/Coin multipliers | `upgradeConfig.ts` |
| Quests | 3 daily + 3 weekly (+1 weekly Legendary) objectives | Fixed XP and coins (never boosted) | `questConfig.ts` |
| Achievements | Lifetime milestones (incl. quest totals) | Coins and/or exclusive cosmetics | `achievementConfig.ts` |
| Avatars, themes | Coins, levels, achievements | Personalisation | `avatarConfig.ts`, `themeConfig.ts` |

Removed in 0.2.0: mascot characters, tile skins, trails and celebration
effects as separate categories (their visuals are now part of each theme).
Owners were refunded (see [DATA_MODEL.md](DATA_MODEL.md)).

## Score

Unchanged from 0.1: `SCORE_TABLE[length] × combo multiplier`, rounded to 10.
Score is computed in the game engine before any progression code runs, and
upgrades never read or modify it (`tests/progression/rewardEngine.test.ts`
"never changes the score").

## XP and levels

- XP per word: `10 + 5 × (length − 3)`; +25 per completed round (unchanged).
- XP to go from level L to L+1 (`XP_CURVE` in `progressionConfig.ts`):
  - L = 1…5: **200**
  - L ≥ 6: **200 + 8 × (L − 5)²**
- Cap: level 99.

| Reach level | 2 | 5 | 6 | 10 | 20 | 30 | 40 | 50 |
|---|---|---|---|---|---|---|---|---|
| Step into it (XP) | 200 | 200 | 200 | 328 | 1,768 | 4,808 | 9,448 | 15,688 |
| Cumulative XP | 200 | 800 | 1,000 | 2,040 | 11,920 | 45,000 | 117,280 | 244,760 |

Level-up coins (fixed, not boosted): `20 + 10 × floor(newLevel / 5)`.

## Permanent upgrades

Two upgrades, ten tiers each, identical price list:

| Tier | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | Total |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Price | 100 | 175 | 300 | 500 | 800 | 1,250 | 1,900 | 2,800 | 4,200 | 6,000 | 18,025 |
| Multiplier after | 1.1× | 1.2× | 1.3× | 1.4× | 1.5× | 1.6× | 1.7× | 1.8× | 1.9× | 2.0× | |

- **Additive**: multiplier = 1.0 + 0.10 × tier (stored as integer percent
  100 + 10 × tier). Tier 3 is 1.3×, not 1.1³.
- **XP Boost** multiplies the round's XP (word XP + completion XP).
- **Coin Boost** multiplies the round's word coins.
- **Not boosted**: achievement coins, level-up coins, quest XP and coins, score.

### Fractional rewards

Rewards are integers; multipliers produce fractions (1.1 × 37 = 40.7).
`applyMultiplier` works in hundredths with exact integer arithmetic: it pays
the whole part and stores the remainder (0–99 hundredths) in
`profile.rewardCarry`, which is added to the next round. Over any number of
rounds the player receives exactly `base × multiplier`, neither rounded up
(inflation) nor down (unfair). Tested over 1,000 rounds.

## Avatars and themes

Data-driven registries with stable ids (`avatar.*`, `theme.*`), four
rarities (Common, Rare, Epic, Legendary, taken from the art's folder) and one
unlock rule each:

| Rule | Behaviour |
|---|---|
| `default` | Owned from the start (Cat, Midnight) |
| `purchase` (+ optional `minLevel`) | Bought in the shop; locked below the minimum level |
| `level` | Granted automatically on reaching the level; never sold |
| `achievement` | Granted automatically when the achievement unlocks; never sold |

Current catalogue (0.4.0 art; every theme has its own SVG background, music
shared from the 7 bundled tracks):

| Id | Rarity | Unlock |
|---|---|---|
| avatar.cat | Common | Starter |
| avatar.dog | Common | 150 coins |
| avatar.frog | Common | 200 coins |
| avatar.rabbit | Common | 250 coins |
| avatar.bear | Common | 300 coins |
| avatar.panda | Common | 350 coins |
| avatar.owl | Rare | Level 5 |
| avatar.penguin | Rare | 400 coins, level 5+ |
| avatar.koala | Rare | 550 coins, level 8+ |
| avatar.fox | Rare | 700 coins, level 10+ |
| avatar.raccoon | Rare | Level 10 |
| avatar.axolotl | Rare | 900 coins, level 12+ |
| avatar.robot | Epic | 1,500 coins, level 15+ |
| avatar.astronaut | Epic | Level 20 |
| avatar.wizard | Epic | Achievement Word Giant |
| avatar.ninja | Epic | Achievement Lightning |
| avatar.ghost | Epic | Achievement Curator |
| avatar.alien | Epic | Achievement Pathfinder (100 quests) |
| avatar.phoenix | Legendary | 5,000 coins, level 30+ |
| avatar.sun_guardian | Legendary | 8,000 coins, level 35+ |
| avatar.dragon | Legendary | Level 40 |
| avatar.moon_guardian | Legendary | Level 50 |
| avatar.unicorn | Legendary | Achievement Score Legend |
| avatar.kraken | Legendary | Achievement Legend Hunter (1 Legendary quest) |
| theme.midnight | Common | Starter |
| theme.sage | Common | 250 coins |
| theme.dusk | Common | 350 coins |
| theme.forest | Rare | 600 coins, level 5+ |
| theme.ocean | Rare | 900 coins, level 8+ |
| theme.desert | Rare | 1,200 coins, level 12+ |
| theme.synthwave | Epic | Level 15 |
| theme.crystal | Epic | 2,500 coins, level 20+ |
| theme.aurora | Epic | Achievement Quest Seeker (25 quests) |
| theme.celestial | Legendary | Achievement Centurion |
| theme.ember | Legendary | Achievement Word Legend |
| theme.lunar | Legendary | Achievement Mythmaker (10 Legendary quests) |

One avatar and one theme are equipped at a time. The avatar shows on the
home screen (top-left and as the hero), the game screen footer, the results
header and the profile. The theme drives the screen background (plus
optional SVG), board, tile, selection and connection-line colours, the word
celebration colours, the current-word text colour, and the music track.

## Achievements

27 lifetime achievements in seven groups: total words, word length, speed,
high scores, games completed, cosmetic collection and quests (plus Personal
Best and Combo King from 0.1). The six quest achievements (0.3.0) count
completed quests and completed Legendary quests; see
[QUESTS.md](QUESTS.md#achievements-and-exclusive-cosmetics). All 12 ids from 0.1 are kept. Each unlocks once
(stored with its timestamp). Rewards: fixed coins and/or the exclusive
cosmetics that reference the achievement id.

Evaluation order after a round (`rewardEngine.applyRound`):

1. Stats and personal bests.
2. Boosted XP and word coins (with carry).
3. Fixed level-up coins for every level crossed.
4. `settleProgress`: unlock achievements → grant their coins → grant
   level/achievement cosmetics → repeat until nothing changes (a cosmetic
   unlock can complete a collection achievement, which can unlock another
   cosmetic). Bounded and idempotent.

5. Quests (`questService.processQuestEvent`, via the player store): track
   the round, pay completed quests their fixed XP/coins (plus normal
   level-up coins if quest XP crosses a level), reveal the weekly Legendary
   if all three weekly quests are done, then `settleProgress` again for
   quest achievements and exclusives.

`settleProgress` also runs after shop purchases and after loading a save, so
retroactive unlocks (e.g. existing players who already have 10 games) are
granted once.

## Double-application guards

| Risk | Guard |
|---|---|
| Round paid twice (crash, re-render) | `processedRounds` (last 50 round ids) |
| Achievement paid twice | Unlocked ids are skipped; coins paid only on first unlock |
| Cosmetic bought twice | `already_owned` refusal; no coins deducted |
| Upgrade double tap | UI passes the tier it displayed; a stale tier is refused (`stale_tier`) |
| Exclusive bought with coins | `not_purchasable` for `level`/`achievement`/`default` rules |
| Migration re-run | Version-gated; refunds happen only in the v1 → v2 step |
| Quest paid twice | `rewardedAt` on the quest **and** the reward ledger (`rewardHistory`) must both allow it |
| Round counted twice for quests | Round already in `processedRounds` skips quests; quest `processedEvents` as a second guard |
| Quests rerolled by restart or clock changes | Deterministic generation per player + period; a set is replaced only when the period key moves forward |

## Code map

| File | Role |
|---|---|
| `src/config/progressionConfig.ts` | XP per word/round, curve, level-up coins |
| `src/config/upgradeConfig.ts` | Prices, percent per tier, upgrade names |
| `src/config/avatarConfig.ts`, `themeConfig.ts`, `cosmeticConfig.ts` | Registries and lookups |
| `src/config/achievementConfig.ts` | Achievement definitions |
| `src/progression/xpEngine.ts` | Curve, level lookup (binary search over a cumulative table) |
| `src/progression/upgradeEngine.ts` | Multipliers, carry arithmetic, upgrade purchases |
| `src/progression/shopEngine.ts` | Cosmetic purchase/equip, requirement labels |
| `src/progression/unlockEngine.ts` | Automatic level/achievement unlocks |
| `src/progression/rewardEngine.ts` | Round application, `settleProgress` |
| `src/config/questConfig.ts`, `src/quests/*` | Quests (see [QUESTS.md](QUESTS.md#code-map)) |
| `src/store/playerStore.ts` | Store actions: `applyRoundResult` (round, then quests), `refreshQuests`, `purchase`, `purchaseUpgrade`, `equip` |
