/**
 * Board-level gesture recognition (one pan gesture for the whole board).
 *
 * Everything in the hot path runs as worklets on the UI thread:
 *   touch -> interpolate segment -> hit-test samples -> apply selection rules
 *   -> write `path` shared value (tiles + trail animate from it directly).
 * The JS thread is only called when the selection actually changes (for
 * haptics, sound and the current-word label) and once on release (submit).
 * No React state is touched per frame.
 */
import { usePanGesture } from 'react-native-gesture-handler';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { BOARD_LAYOUT } from '../config/gameConfig';
import { cellAt, type BoardGeometry } from './hitTesting';
import { tilesAlongSegment } from './pathInterpolation';
import { applyTile, applyTiles, type PathChange } from './pathReducer';

export interface FingerState {
  x: number;
  y: number;
  active: boolean;
}

export interface BoardGestureCallbacks {
  /** Selection changed (JS thread). `path` is a fresh copy. */
  onPathChange: (path: number[], change: PathChange) => void;
  /** Finger lifted normally (JS thread). */
  onSubmit: (path: number[]) => void;
  /** Gesture interrupted by the system (call, notification shade, ...). */
  onCancel: (path: number[]) => void;
}

export interface BoardGestureState {
  gesture: ReturnType<typeof usePanGesture>;
  path: SharedValue<number[]>;
  finger: SharedValue<FingerState>;
}

export function useBoardGesture(
  geometry: SharedValue<BoardGeometry | null>,
  enabled: SharedValue<boolean>,
  callbacks: BoardGestureCallbacks,
): BoardGestureState {
  const path = useSharedValue<number[]>([]);
  const finger = useSharedValue<FingerState>({ x: 0, y: 0, active: false });
  const last = useSharedValue<{ x: number; y: number }>({ x: 0, y: 0 });
  const { onPathChange, onSubmit, onCancel } = callbacks;
  const stepRatio = BOARD_LAYOUT.interpolationStepRatio;

  const gesture = usePanGesture({
    minDistance: 0,
    maxPointers: 1,
    shouldCancelWhenOutside: false,
    onBegin: (e) => {
      'worklet';
      const g = geometry.value;
      if (!g || !enabled.value) return;
      last.value = { x: e.x, y: e.y };
      finger.value = { x: e.x, y: e.y, active: true };
      const tile = cellAt(e.x, e.y, g);
      const u = applyTile([], tile, g.size);
      path.value = u.path;
      if (u.change !== 'none') scheduleOnRN(onPathChange, u.path.slice(), u.change);
    },
    onUpdate: (e) => {
      'worklet';
      const g = geometry.value;
      if (!g || !enabled.value || !finger.value.active) return;
      finger.value = { x: e.x, y: e.y, active: true };
      const from = last.value;
      last.value = { x: e.x, y: e.y };
      let current = path.value;
      if (current.length === 0) {
        // Touch started in a gap or outside: the first tile entered starts the word.
        const t = cellAt(e.x, e.y, g);
        const s = applyTile(current, t, g.size);
        if (s.change === 'none') return;
        path.value = s.path;
        scheduleOnRN(onPathChange, s.path.slice(), s.change);
        return;
      }
      const tiles = tilesAlongSegment(from.x, from.y, e.x, e.y, g, stepRatio);
      if (tiles.length === 0) return;
      const u = applyTiles(current, tiles, g.size);
      if (u.change === 'none') return;
      current = u.path;
      path.value = current;
      scheduleOnRN(onPathChange, current.slice(), u.change);
    },
    onFinalize: (e) => {
      'worklet';
      const selected = path.value;
      const wasActive = finger.value.active;
      finger.value = { x: finger.value.x, y: finger.value.y, active: false };
      path.value = [];
      if (!wasActive) return;
      if (e.canceled || !enabled.value) scheduleOnRN(onCancel, selected.slice());
      else scheduleOnRN(onSubmit, selected.slice());
    },
  });

  return { gesture, path, finger };
}
