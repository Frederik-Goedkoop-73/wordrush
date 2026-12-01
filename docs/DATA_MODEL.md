# Data model and persistence

## Save document (schema v1)

```ts
SaveData {
  schemaVersion: 1
  updatedAt: ISO string
  settings: { haptics: bool, sound: bool, music: bool, reducedMotion: 'system'|'on'|'off' }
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
    unlockedItems: shopItemId[]   // always includes the free starter items
    equipped: { avatar, character, theme, tile, trail, celebration }
    processedRounds: roundId[]    // last 50: duplicate-reward protection
  }
}
```

All achievement and shop ids are stable strings (`ach.*`, `avatar.*`, …) and
must never be renamed or reused.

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

- **Migrations** (`MIGRATIONS[fromVersion]`) run step by step to the current
  version. v0 → v1 converts the pre-release prototype shape and doubles as the
  worked example; Debug › Storage migration simulates it.
- **sanitize** clamps invalid numbers, restores missing starter items,
  un-equips items the player does not own, drops malformed achievement
  entries, fills missing modes, and **keeps unknown fields and ids** so data
  written by a newer app version (or for items added later) is not lost.
- A newer-schema save is loaded best-effort (never overwritten with defaults).
- Duplicate rewards: `rewardEngine.applyRound` refuses a round id already in
  `processedRounds`; achievements unlock only if not yet present.

## Future online accounts

The local profile is designed to be uploaded once:

1. On first sign-in, POST the whole `SaveData` with the local `profile.id` to
   `/v1/players/import`. The server validates it with the same `sanitize`
   rules (shared package) and stores it as the account's profile, recording
   `importedFromLocalId` to make the import idempotent.
2. Server tables map 1:1: `players(id, xp, coins, created_at, …)`,
   `player_stats(player_id, …)`, `player_best_scores(player_id, mode, score)`,
   `player_achievements(player_id, achievement_id, unlocked_at)`,
   `player_items(player_id, item_id)`, `player_equipped(player_id, slot, item_id)`.
3. Conflict policy when both exist: union of achievements and items, max of
   bests/xp/lifetime counters, coins from the server plus coins earned
   locally since the last sync (track with a sync cursor field added in a v2
   schema).
4. After import the client keeps the local save as an offline cache and adds a
   `SyncingKeyValueStore` implementation behind the existing `KeyValueStore`
   interface, so the engine and stores do not change.
5. For anti-cheat, rounds can be re-validated server-side by replaying
   `(seed, submitted paths)` through the same pure engine.
