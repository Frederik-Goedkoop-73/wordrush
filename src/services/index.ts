/**
 * Service container. Production code reads services from here; tests call
 * configureServices() with fakes. This is the seam for future backends
 * (e.g. a cloud-sync KeyValueStore) without touching game logic.
 */
import type { AudioService } from './audioService';
import { NullAudioService } from './audioService';
import { HapticService, nullHapticDriver } from './hapticService';
import { MemoryStore, SaveRepository } from './storageService';

export interface Services {
  audio: AudioService;
  haptics: HapticService;
  saves: SaveRepository;
}

let current: Services = {
  audio: new NullAudioService(),
  haptics: new HapticService(nullHapticDriver),
  saves: new SaveRepository(new MemoryStore()),
};

export function services(): Services {
  return current;
}

export function configureServices(next: Partial<Services>): Services {
  current = { ...current, ...next };
  return current;
}
