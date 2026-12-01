import { memo } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { palette } from '../../theme/colors';
import type { TileStyle } from '../../theme/cosmetics';
import { durations } from '../../theme/animations';
import { typography } from '../../theme/typography';

/** Flash kinds shared with GameBoard: 0 none, 1 valid, 2 invalid, 3 duplicate. */
export const FLASH = { none: 0, valid: 1, invalid: 2, duplicate: 3 } as const;

interface Props {
  index: number;
  face: string;
  x: number;
  y: number;
  size: number;
  path: SharedValue<number[]>;
  flashTiles: SharedValue<number[]>;
  flashKind: SharedValue<number>;
  flashProgress: SharedValue<number>;
  tileStyle: TileStyle;
  reducedMotion: boolean;
}

/**
 * One letter tile. Re-renders only when the board/layout/style changes;
 * selection and feedback are driven entirely by shared values on the UI thread.
 */
function LetterTileImpl({
  index,
  face,
  x,
  y,
  size,
  path,
  flashTiles,
  flashKind,
  flashProgress,
  tileStyle,
  reducedMotion,
}: Props) {
  const selected = useSharedValue(0);

  useAnimatedReaction(
    () => path.value.includes(index),
    (isSel, wasSel) => {
      if (isSel === wasSel) return;
      selected.value = reducedMotion ? (isSel ? 1 : 0) : withTiming(isSel ? 1 : 0, { duration: durations.tileSelect });
    },
    [index, reducedMotion],
  );

  const animated = useAnimatedStyle(() => {
    const kind = flashTiles.value.includes(index) ? flashKind.value : 0;
    const flashColor =
      kind === 1 ? palette.mint : kind === 2 ? palette.coral : kind === 3 ? palette.amber : tileStyle.face;
    const base = interpolateColor(flashProgress.value * (kind === 0 ? 0 : 1), [0, 1], [tileStyle.face, flashColor]);
    const bg = interpolateColor(selected.value, [0, 1], [base as string, tileStyle.selectedFace]);
    const lift = reducedMotion ? 0 : selected.value;
    return {
      backgroundColor: bg as string,
      transform: [{ scale: 1 + 0.07 * lift }, { translateY: -2 * lift }],
      shadowOpacity: 0.25 + 0.25 * lift,
    };
  });

  const isQu = face === 'QU';
  const fontSize = size * (isQu ? 0.42 : 0.52);
  return (
    <Animated.View
      pointerEvents="none"
      accessible
      accessibilityLabel={isQu ? 'Q U' : face}
      style={[
        styles.tile,
        {
          left: x,
          top: y,
          width: size,
          height: size,
          borderRadius: size * tileStyle.radiusRatio,
          borderBottomColor: tileStyle.faceShadow,
          borderBottomWidth: Math.max(3, size * 0.06),
        },
        animated,
      ]}
    >
      <Text allowFontScaling={false} style={[typography.tile, { fontSize, color: tileStyle.letter }]}>
        {isQu ? 'Qu' : face}
      </Text>
    </Animated.View>
  );
}

export const LetterTile = memo(LetterTileImpl);

const styles = StyleSheet.create({
  tile: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 6,
    elevation: 4,
  },
});
