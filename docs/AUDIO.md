# Audio

One central service (`src/services/audioService.ts`, `PooledAudioService`)
built on `expo-audio` (already the project's audio library), with two
independent buses.

| Bus | What | Volume setting | Toggle |
|---|---|---|---|
| Effects | Tile notes, valid/invalid/duplicate, combo, achievement, level-up, ticks, UI | Settings › Effects volume (0–100%) | Settings › Sound effects |
| Music | One looping track per theme | Settings › Music volume (0–100%) | Settings › Music |

Final level = mix level (`VOLUMES` in `src/services/audioAssets.ts`: effects
0.8, tile notes 0.55, music 0.28) × the player's volume.

## Music behaviour

- **Per theme.** Each theme names a track (`music: 'aurora'` →
  `assets/music/aurora.m4a`). `bindSettingsToServices()` watches the equipped
  theme and calls `audio.setMusicTrack(key)`.
- **Continuous.** The music player lives in the service, not in a screen, so
  it keeps playing across home → game → results → shop. Re-selecting the same
  theme does not restart it.
- **Seamless loop.** Players are created with `loop = true` (native looping).
- **Crossfade.** Changing theme while music is audible starts the new track at
  volume 0 and ramps both linearly over 1.2 s (`MUSIC_CROSSFADE_MS`) in 50 ms
  steps, then removes the old player. While music is off or the app is in the
  background the switch is instant. Pausing mid-fade settles on the new track.
- **Backgrounding.** `useAppLifecycle` in `app/_layout.tsx` pauses music when
  the app leaves the foreground and resumes it on return.
  `shouldPlayInBackground: false`.
- **Interruptions.** Audio mode `interruptionMode: 'mixWithOthers'`: the
  player's own music/podcasts keep playing; calls and alarms pause ours, and
  returning to the app resumes it. `playsInSilentMode: false`: the iPhone
  silent switch mutes the game.
- **Unsupported or missing files.** Unknown keys and files whose player
  cannot be created fall back to the default track (`midnight`); if that also
  fails, music stays silent. Every native call is wrapped, so audio can never
  crash the game. The asset build rejects formats outside
  `.m4a .aac .mp3 .wav .caf`.
- **Offline.** All audio is bundled; nothing is streamed.

## Music file specification

| Property | Recommended |
|---|---|
| Container / codec | `.m4a` (AAC-LC). Accepted: `.aac`, `.mp3`, `.wav`, `.caf` |
| Sample rate | 44.1 kHz |
| Bit rate | 96–128 kbps (64 kbps is fine for mono ambient loops) |
| Channels | Mono or stereo |
| Length | 30–120 s |
| Size | ≤ 4 MB (warning above) |
| Loudness | About −16 LUFS integrated, peaks ≤ −1 dBTP, consistent across themes so crossfades do not jump |
| Loop | Start and end at the same musical point, no fade-in/out baked in, no silence at either end |

Export example (from a WAV master):

```bash
ffmpeg -i deep_sea_master.wav -c:a aac -b:a 128k -ar 44100 assets/music/deep_sea.m4a
npm run assets:build
```

**Gapless looping caveat.** AAC encoders add a few milliseconds of "priming"
silence. Most iOS and Android players honour the gapless metadata written by
`ffmpeg`/Logic/Audition, but some Android devices leave a tiny gap at the
loop point. If a track audibly gaps on a device, export that track as `.wav`
or `.caf` instead (larger, but sample-accurate). This has **not** yet been
verified on physical devices.

## Sound effects

`assets/audio/*.wav`, mapped in `src/services/audioAssets.ts`, preloaded at
boot (two voices per tile note). Replace a file with the same name to change
a sound. 0.3.0 added `quest_complete.wav` (two-note chime, results screen)
and `legendary_reveal.wav` (~1.1 s rising arpeggio for the Legendary quest
reveal), both synthesised by `scripts/generateSounds.py`, with matching
haptic patterns `questComplete` and `legendaryReveal`.

## Testing

`tests/engine/services.test.ts` covers, with a fake player and a manual fade
clock: preloading, effect/music volume independence, enable/request rules,
pause on background, same-track no-restart, crossfade steps and cleanup,
instant switch while muted, mid-fade backgrounding, fallback for unknown and
failing tracks, init failure. Device checks are in
[TESTING.md](TESTING.md) (manual checklist).

Not verified here: actual playback on iOS/Android hardware (loop gaps,
interruption resume, Bluetooth routing). The web export was smoke-tested only.
