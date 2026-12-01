/**
 * Settings live inside the player save document (one authoritative source,
 * one atomic write). This module is the settings-facing API over playerStore
 * and keeps audio/haptic services in sync with the stored values.
 */
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { services } from '../services';
import type { Settings } from '../types/player';
import { usePlayerStore } from './playerStore';

export function useSettings(): Settings {
  return usePlayerStore((s) => s.save.settings);
}

export function updateSettings(patch: Partial<Settings>): void {
  usePlayerStore.getState().updateSettings(patch);
}

/** Push current settings into the services (call once at app start). */
export function bindSettingsToServices(): () => void {
  const apply = (s: Settings) => {
    const sv = services();
    sv.haptics.enabled = s.haptics;
    sv.audio.setEffectsEnabled(s.sound);
    sv.audio.setMusicEnabled(s.music);
  };
  apply(usePlayerStore.getState().save.settings);
  return usePlayerStore.subscribe((state, prev) => {
    if (state.save.settings !== prev.save.settings) apply(state.save.settings);
  });
}

/** Effective reduced-motion flag: explicit setting, or the OS preference. */
export function useReducedMotion(): boolean {
  const pref = usePlayerStore((s) => s.save.settings.reducedMotion);
  const [system, setSystem] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => alive && setSystem(v))
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setSystem);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return pref === 'on' || (pref === 'system' && system);
}
