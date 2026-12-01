import { useCallback, useEffect, useImperativeHandle, useMemo, useState, type Ref } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import { useSharedValue, withTiming, cancelAnimation, Easing } from 'react-native-reanimated';
import { BOARD_LAYOUT } from '../../config/gameConfig';
import type { Board } from '../../engine/types';
import { computeGeometry, tileCenter, type BoardGeometry } from '../../gestures/hitTesting';
import { useBoardGesture, type BoardGestureCallbacks } from '../../gestures/useBoardGesture';
import { durations } from '../../theme/animations';
import type { BoardThemeStyle, TileStyle, TrailStyle } from '../../theme/cosmetics';
import { ConnectionPath } from './ConnectionPath';
import { FLASH, LetterTile } from './LetterTile';

export type FlashKind = 'valid' | 'invalid' | 'duplicate';

export interface GameBoardHandle {
  /** Briefly tint tiles to show the verdict for a submitted path. Non-blocking. */
  flash(path: readonly number[], kind: FlashKind): void;
  /** Current selection (debug inspector). */
  getPath(): number[];
  /** Geometry in use (debug hitbox overlay). */
  getGeometry(): BoardGeometry | null;
}

interface Props extends BoardGestureCallbacks {
  board: Board;
  enabled: boolean;
  theme: BoardThemeStyle;
  tileStyle: TileStyle;
  trail: TrailStyle;
  reducedMotion: boolean;
  showHitboxes?: boolean;
  ref?: Ref<GameBoardHandle>;
}

export function GameBoard({
  board,
  enabled,
  theme,
  tileStyle,
  trail,
  reducedMotion,
  showHitboxes = false,
  onPathChange,
  onSubmit,
  onCancel,
  ref,
}: Props) {
  const [side, setSide] = useState(0);
  const geometry = useSharedValue<BoardGeometry | null>(null);
  const enabledSV = useSharedValue(enabled);
  useEffect(() => {
    enabledSV.set(enabled);
  }, [enabled, enabledSV]);

  const flashTiles = useSharedValue<number[]>([]);
  const flashKind = useSharedValue(0);
  const flashProgress = useSharedValue(0);

  const { gesture, path, finger } = useBoardGesture(geometry, enabledSV, { onPathChange, onSubmit, onCancel });

  const geo = useMemo(
    () =>
      side > 0
        ? computeGeometry(
            side,
            board.size,
            BOARD_LAYOUT.paddingRatio,
            BOARD_LAYOUT.gapRatio,
            BOARD_LAYOUT.hitRadiusRatio,
          )
        : null,
    [side, board.size],
  );
  useEffect(() => {
    geometry.set(geo);
  }, [geo, geometry]);

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    const s = Math.floor(Math.min(width, height, BOARD_LAYOUT.maxBoardSide));
    setSide((prev) => (prev === s ? prev : s));
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      flash(p, kind) {
        cancelAnimation(flashProgress);
        flashTiles.value = p.slice();
        flashKind.value = kind === 'valid' ? FLASH.valid : kind === 'invalid' ? FLASH.invalid : FLASH.duplicate;
        flashProgress.value = 1;
        flashProgress.value = withTiming(0, {
          duration: reducedMotion ? durations.tileFlash / 2 : durations.tileFlash,
          easing: Easing.out(Easing.quad),
        });
      },
      getPath: () => path.value.slice(),
      getGeometry: () => geometry.value,
    }),
    [flashKind, flashProgress, flashTiles, geometry, path, reducedMotion],
  );

  return (
    <View style={styles.wrap} onLayout={onLayout}>
      {geo && (
        <GestureDetector gesture={gesture}>
          <View
            style={[
              styles.board,
              {
                width: side,
                height: side,
                backgroundColor: theme.board,
                borderColor: theme.boardBorder,
                borderRadius: geo.tileSize * 0.38,
              },
            ]}
            accessibilityRole="adjustable"
            accessibilityLabel={`Letter board. ${boardDescription(board)}`}
            testID="game-board"
          >
            {board.tiles.map((face, i) => {
              const c = tileCenter(i, geo);
              return (
                <LetterTile
                  key={`${board.seed}-${i}`}
                  index={i}
                  face={face}
                  x={c.x - geo.tileSize / 2}
                  y={c.y - geo.tileSize / 2}
                  size={geo.tileSize}
                  path={path}
                  flashTiles={flashTiles}
                  flashKind={flashKind}
                  flashProgress={flashProgress}
                  tileStyle={tileStyle}
                  reducedMotion={reducedMotion}
                />
              );
            })}
            <ConnectionPath
              side={side}
              geometry={geometry}
              path={path}
              finger={finger}
              trail={trail}
              tileSize={geo.tileSize}
            />
            {showHitboxes && <HitboxOverlay geo={geo} count={board.tiles.length} />}
          </View>
        </GestureDetector>
      )}
    </View>
  );
}

/** Debug-only: draws the drag hit circles. */
function HitboxOverlay({ geo, count }: { geo: BoardGeometry; count: number }) {
  const r = geo.hitRadiusRatio * (geo.tileSize + geo.gap);
  return (
    <>
      {Array.from({ length: count }, (_, i) => {
        const c = tileCenter(i, geo);
        return (
          <View
            key={i}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: c.x - r,
              top: c.y - r,
              width: r * 2,
              height: r * 2,
              borderRadius: r,
              borderWidth: 1,
              borderColor: 'rgba(255,80,80,0.9)',
              backgroundColor: 'rgba(255,80,80,0.12)',
            }}
          />
        );
      })}
    </>
  );
}

function boardDescription(board: Board): string {
  const rows: string[] = [];
  for (let r = 0; r < board.size; r++) {
    rows.push(
      board.tiles
        .slice(r * board.size, (r + 1) * board.size)
        .map((t) => (t === 'QU' ? 'Qu' : t))
        .join(' '),
    );
  }
  return rows.map((row, i) => `Row ${i + 1}: ${row}`).join('. ');
}

const styles = StyleSheet.create({
  wrap: { width: '100%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  board: { borderWidth: 2, overflow: 'visible' },
});
