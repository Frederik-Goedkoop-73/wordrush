import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { EFFECT_ASSETS, MUSIC_ASSET, TILE_NOTE_ASSETS, VOLUMES } from './audioAssets';
import { PooledAudioService } from './audioService';

/** Production audio service backed by expo-audio. */
export function createExpoAudioService(): PooledAudioService {
  return new PooledAudioService(
    (asset) => createAudioPlayer(asset),
    { effects: EFFECT_ASSETS, notes: TILE_NOTE_ASSETS, music: MUSIC_ASSET, volumes: VOLUMES },
    // Respect the iPhone silent switch (players expect a muted phone to stay
    // quiet) and mix with the player's own music/podcasts instead of stopping it.
    () => setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }),
  );
}
