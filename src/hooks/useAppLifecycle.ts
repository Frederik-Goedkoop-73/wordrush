import { useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

/**
 * Calls onBackground when the app leaves the foreground (including the iOS
 * 'inactive' state for calls/Control Centre) and onForeground on return.
 */
export function useAppLifecycle(onBackground: () => void, onForeground?: () => void): void {
  const bg = useRef(onBackground);
  const fg = useRef(onForeground);
  useEffect(() => {
    bg.current = onBackground;
    fg.current = onForeground;
  }, [onBackground, onForeground]);
  useEffect(() => {
    let prev: string | null | undefined = AppState.currentState;
    const sub = AppState.addEventListener('change', (next: AppStateStatus) => {
      if (prev === 'active' && next !== 'active') bg.current();
      if (prev !== 'active' && next === 'active') fg.current?.();
      prev = next;
    });
    return () => sub.remove();
  }, []);
}
