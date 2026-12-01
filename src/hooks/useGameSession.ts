/**
 * Glue between the board gestures, the game store and feedback services.
 * Keeps side effects (haptics, sound, navigation, rewards) out of the pure
 * engine and out of the presentational components.
 */
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, type RefObject } from 'react';
import type { GameBoardHandle } from '../components/game/GameBoard';
import { pathToWord } from '../engine/pathValidator';
import type { PathChange } from '../gestures/pathReducer';
import { services } from '../services';
import { useGameStore } from '../store/gameStore';
import { usePlayerStore } from '../store/playerStore';
import { debugFlags } from '../utils/debugFlags';
import { createLogger } from '../utils/logger';
import { useAppLifecycle } from './useAppLifecycle';
import { useGameTimer } from './useGameTimer';

const log = createLogger('session');
const VERY_LONG = 8;

export function useGameSession(boardRef: RefObject<GameBoardHandle | null>) {
  const status = useGameStore((s) => s.session?.status ?? null);
  const completing = useRef(false);

  useGameTimer(status === 'playing');

  const onPathChange = useCallback((path: number[], change: PathChange) => {
    const s = useGameStore.getState().session;
    if (!s || s.status !== 'playing') return;
    useGameStore.getState().setCurrentWord(pathToWord(s.board, path));
    if (debugFlags.showPathInspector) useGameStore.getState().setDebugPath(path);
    const sv = services();
    if (change === 'start') {
      sv.haptics.trigger('tileStart');
      sv.audio.playTile(0);
    } else if (change === 'extend') {
      sv.haptics.trigger('tileConnect');
      sv.audio.playTile(path.length - 1);
    } else if (change === 'backtrack') {
      sv.haptics.trigger('backtrack');
      sv.audio.play('backtrack');
    }
  }, []);

  const onSubmit = useCallback(
    (path: number[]) => {
      const event = useGameStore.getState().submit(path);
      const sv = services();
      switch (event.type) {
        case 'accepted': {
          boardRef.current?.flash(path, 'valid');
          const veryLong = event.word.length >= VERY_LONG;
          if (event.isLongWord) {
            sv.haptics.trigger(veryLong ? 'veryLongWord' : 'longWord');
            sv.audio.play('longWord');
          } else {
            sv.haptics.trigger('valid');
            sv.audio.play('valid');
          }
          if (event.comboMilestone) {
            // Slight delay so the combo flourish lands after the word confirmation.
            setTimeout(() => {
              sv.haptics.trigger('combo');
              sv.audio.play('combo');
            }, 160);
          }
          break;
        }
        case 'duplicate':
          boardRef.current?.flash(path, 'duplicate');
          sv.haptics.trigger('duplicate');
          sv.audio.play('duplicate');
          break;
        case 'rejected':
          boardRef.current?.flash(path, 'invalid');
          sv.haptics.trigger('invalid');
          sv.audio.play('invalid');
          break;
        case 'ignored':
          break;
      }
    },
    [boardRef],
  );

  const onCancel = useCallback(() => {
    useGameStore.getState().setCurrentWord('');
  }, []);

  // Countdown ticks in the final five seconds.
  useEffect(
    () =>
      useGameStore.subscribe((state, prev) => {
        const s = state.session;
        const p = prev.session;
        if (!s || !p || s.durationMs === null || s.status !== 'playing') return;
        const now = Math.ceil((s.durationMs - s.elapsedMs) / 1000);
        const before = Math.ceil((p.durationMs! - p.elapsedMs) / 1000);
        if (now !== before && now <= 5 && now > 0) services().audio.play('tick');
      }),
    [],
  );

  const complete = useCallback(() => {
    if (completing.current) return;
    completing.current = true;
    const summary = useGameStore.getState().finish();
    if (!summary) return;
    const rewards = usePlayerStore.getState().applyRoundResult(summary);
    useGameStore.getState().setRewards(rewards);
    services().audio.play('gameOver');
    log.info('round complete', { score: summary.score, words: summary.wordsFound, seed: summary.seed });
    // Next board is prepared while the results screen animates in.
    setTimeout(() => useGameStore.getState().prepareNextBoard(), 50);
    router.replace('/results');
  }, []);

  // Timer expiry -> results.
  useEffect(() => {
    if (status === 'finished') complete();
  }, [status, complete]);

  // Leaving the app pauses the round and cancels any half-finished word.
  useAppLifecycle(() => {
    const s = useGameStore.getState().session;
    if (s?.status === 'playing') useGameStore.getState().pause();
    void services().saves.flush();
  });

  return {
    status,
    onPathChange,
    onSubmit,
    onCancel,
    pause: () => useGameStore.getState().pause(),
    resume: () => useGameStore.getState().resume(),
    endRound: complete,
    quit: () => {
      completing.current = true;
      useGameStore.getState().abandon();
      router.replace('/');
    },
  };
}
