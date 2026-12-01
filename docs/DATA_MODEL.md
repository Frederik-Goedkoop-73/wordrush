# Data model and persistence

## Save document (schema v2, app 0.2.0)

```ts
SaveData {
  schemaVersion: 2
  updatedAt: ISO string
  settings: {
    haptics: bool, sound: bool, music: bool,
    musicVolume: 0..1, sfxVolume: 0..1,          // new in v2
    reducedMotion: 'system'|'on'|'off'
  }
  profile: {
    id: 'local-…'                 // random local id
    createdAt: ISO string
    xp, coins: integers >= 0      // level is derived from xp, never stored
    stats: {
      totalWordsFound, totalGamesPlayed, totalPlayTimeMs, longestWord, bestCombo,
      bestScores:  { classic, blitz, zen },
      gamesByMode: { classic, blitz, zen }
    }
    achievements: { [achievementId]: { unlockedAt } }
    unlockedItems: cosmeticId[]   // avatars + themes; always includes the starters
    equipped: { avatar, theme }   // v1 had six slots
    upgrades: { xpBoost: 0..10, coinBoost: 0..10 }     // new in v2
    rewardCarry: { xp: 0..99, coins: 0..99 }           // new in v2, hundredths
    processedRounds: roundId[]    // last 50: duplicate-reward protection
    migrationLog: [{ at, fromVersion, toVersion, notes[] }]  // new in v2
  }
}
```

All achievement and cosmetic ids are stable strings (`ach.*`, `avatar.*`,
`theme.*`) and must never be renamed or reused.

## v1 → v2 migration (0.1.0 → 0.2.0)

`MIGRATIONS[1]` in `src/services/migrationService.ts`. Nothing is discarded
silently: every change is written to `profile.migrationLog`.

| v1 data | v2 result |
|---|---|
| `xp` (old curve: L→L+1 = 200 + 75 × (L − 1)) | **Level and % progress kept** on the new curve: `newXp = total(L) + floor(progress × step(L))`. Example: 4,950 XP = level 10 + 51% → 2,245 XP = level 10 + 51%. Tested for every level 1–99. No level-up coins are paid for carried-over levels. |
| `coins` | Kept, plus refunds below |
| `achievements` | Kept with original timestamps |
| `stats`, personal bests, `processedRounds`, profile `id` | Kept unchanged |
| Owned avatars `avatar.spark/comet/leaf/wave/crown` | Kept (same ids) |
| Owned themes `theme.midnight/aurora/plum` | Kept (same ids) |
| Mascots `char.mo` (300), `char.tumble` (450) | Removed, price refunded |
| Tiles `tile.slate` (200), `tile.candy` (300) | Removed, price refunded |
| Trails `trail.sunset` (150), `trail.comet` (220) | Removed, price refunded |
| Effect `fx.confetti` (350) | Removed, price refunded |
| Free starters `char.pip`, `tile.paper`, `trail.mint`, `fx.sparkle` | Removed (no cost to refund) |
| `equipped` (6 slots) | `{ avatar, theme }` kept if still owned, else the default |
| — | `upgrades` tier 0, `rewardCarry` 0, volumes 100% |

Why level-preserving rather than keeping raw XP: the new curve is gentler up
to about level 17 and steeper after. Keeping raw XP would have pushed
low-level players up several levels at once (free levels, skewed level
rewards) and dropped very high-level players down. Keeping the level is what
players see and remember. The old XP value is recorded in the migration log.

After migration (and on every load) `settleProgress` grants **retroactive**
unlocks once: new achievements whose stored-stat conditions are already met
(e.g. Regular for 10+ games, with its coins) and level/achievement cosmetics
(e.g. Owl at level 5). Round-only achievements (speed, personal best) are not
retroactive.

The v1 curve constants and retired-item prices are frozen inside the
migration module (`V1_CURVE`, `V1_RETIRED_ITEMS`) so later config changes
cannot alter how old saves migrate.

## Storage

- One AsyncStorage key `wordrush:save` plus a mirror `wordrush:save:backup`.
- Value = `{"checksum": fnv1a(payload), "payload": "<SaveData JSON>"}`.
- Writes are serialised through a promise chain; primary first, then backup.
  A crash between the two writes leaves one intact copy.
- Saves are flushed when the app is backgrounded.

## Loading

```mermaid
flowchart TD
  P[read primary] -->|valid checksum| M[migrateSave]
  P -->|missing / corrupt / read error| B[read backup]
  B -->|valid checksum| M
  B -->|missing / corrupt| N[default profile]
  M --> S[sanitize: repair every field, keep unknown ones]
  S --> R[ready; re-save if migrated or repaired]
  N --> R
```

- **Migrations** (`MIGRATIONS[fromVersion]`) run step by step: v0 (prototype)
  → v1 → v2. A v0 save therefore also gets the v2 level mapping.
- **sanitize** clamps invalid numbers (including upgrade tiers 0–10, carry
  0–99, volumes 0–1), restores missing starter items, un-equips items the
  player does not own or that are the wrong kind, drops malformed achievement
  entries, fills missing modes, and **keeps unknown fields and ids** so data
  written by a newer app version (or for items added later) is not lost.
- **settleProgress** then grants any retroactive achievements/unlocks (idempotent).
- A newer-schema save is loaded best-effort (never overwritten with defaults).
- Duplicate rewards: `rewardEngine.applyRound` refuses a round id already in
  `processedRounds`; achievements unlock only if not yet present; cosmetics
  refuse `already_owned`; upgrades refuse a stale displayed tier. See
  [PROGRESSION.md](PROGRESSION.md#double-application-guards).

## Future online accounts

The local profile is designed to be uploaded once:

1. On first sign-in, POST the whole `SaveData` with the local `profile.id` to
   `/v1/players/import`. The server validates it with the same `sanitize`
   rules (shared package) and stores it as the account's profile, recording
   `importedFromLocalId` to make the import idempotent.
2. Server tables map 1:1: `players(id, xp, coins, created_at, …)`,
   `player_stats(player_id, …)`, `player_best_scores(player_id, mode, score)`,
   `player_achievements(player_id, achievement_id, unlocked_at)`,
   `player_items(player_id, item_id)`, `player_equipped(player_id, slot, item_id)`,
   `player_upgrades(player_id, kind, tier)`.
3. Conflict policy when both exist: union of achievements and items, max of
   bests/xp/lifetime counters, coins from the server plus coins earned
   locally since the last sync (track with a sync cursor field added in a
   future schema). Upgrade tiers: max of both.
4. After import the client keeps the local save as an offline cache and adds a
   `SyncingKeyValueStore` implementation behind the existing `KeyValueStore`
   interface, so the engine and stores do not change.
5. For anti-cheat, rounds can be re-validated server-side by replaying
   `(seed, submitted paths)` through the same pure engine.
