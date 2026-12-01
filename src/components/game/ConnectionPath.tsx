import { memo } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedProps, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { tileCenter, type BoardGeometry } from '../../gestures/hitTesting';
import type { FingerState } from '../../gestures/useBoardGesture';
import type { TrailStyle } from '../../theme/cosmetics';

const AnimatedPath = Animated.createAnimatedComponent(Path);

interface Props {
  side: number;
  geometry: SharedValue<BoardGeometry | null>;
  path: SharedValue<number[]>;
  finger: SharedValue<FingerState>;
  trail: TrailStyle;
  tileSize: number;
}

/**
 * Trail drawn through the centres of the selected tiles plus a live segment
 * to the finger. The SVG `d` string is built on the UI thread.
 */
function ConnectionPathImpl({ side, geometry, path, finger, trail, tileSize }: Props) {
  const animatedProps = useAnimatedProps(() => {
    const g = geometry.value;
    const p = path.value;
    if (!g || p.length === 0) return { d: 'M0 0', strokeOpacity: 0 };
    let d = '';
    for (let i = 0; i < p.length; i++) {
      const c = tileCenter(p[i] as number, g);
      d += `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)} ${c.y.toFixed(1)}`;
    }
    const f = finger.value;
    if (f.active) d += `L${f.x.toFixed(1)} ${f.y.toFixed(1)}`;
    return { d, strokeOpacity: 1 };
  });

  const width = tileSize * trail.widthRatio;
  return (
    <Svg width={side} height={side} style={StyleSheet.absoluteFill} pointerEvents="none" opacity={0.85}>
      <AnimatedPath
        animatedProps={animatedProps}
        stroke={trail.glow}
        strokeWidth={width * 2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* Dark outline keeps the trail visible on top of highlighted tiles. */}
      <AnimatedPath
        animatedProps={animatedProps}
        stroke="rgba(6,11,30,0.55)"
        strokeWidth={width * 1.45}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <AnimatedPath
        animatedProps={animatedProps}
        stroke={trail.color}
        strokeWidth={width}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

export const ConnectionPath = memo(ConnectionPathImpl);
