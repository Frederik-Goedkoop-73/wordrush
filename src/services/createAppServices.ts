/** Real device services. Imported only by app/_layout.tsx. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createExpoAudioService } from './expoAudio';
import { expoHapticDriver } from './expoHapticDriver';
import { HapticService } from './hapticService';
import { configureServices } from './index';
import { SaveRepository } from './storageService';

export function installAppServices(): void {
  configureServices({
    audio: createExpoAudioService(),
    haptics: new HapticService(expoHapticDriver),
    saves: new SaveRepository(AsyncStorage),
  });
}
