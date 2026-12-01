import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import {
  DEFAULT_MUSIC_KEY,
  EFFECT_ASSETS,
  MUSIC_CROSSFADE_MS,
  MUSIC_TRACKS,
  TILE_NOTE_ASSETS,
  VOLUMES,
} from './audioAssets';
import { PooledAudioService } from './audioService';

/** Production audio service backed by expo-audio. */
export function createExpoAudioService(): PooledAudioService {
  return new PooledAudioService(
    (asset) => createAudioPlayer(asset),
    {
      effects: EFFECT_ASSETS,
      notes: TILE_NOTE_ASSETS,
      music: MUSIC_TRACKS,
      defaultMusic: DEFAULT_MUSIC_KEY,
      volumes: VOLUMES,
    },
    {
      crossfadeMs: MUSIC_CROSSFADE_MS,
      // Respect the iPhone silent switch (players expect a muted phone to stay
      // quiet), mix with the player's own music/podcasts instead of stopping
      // it, and never play in the background. Interruptions (calls, alarms)
      // pause playback; useAppLifecycle re-requests music on return.
      configureSession: () =>
        setAudioModeAsync({
          playsInSilentMode: false,
          interruptionMode: 'mixWithOthers',
          shouldPlayInBackground: false,
        }),
    },
  );
}
