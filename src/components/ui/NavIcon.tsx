import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from '../../theme/colors';

export type NavIconName = 'trophy' | 'quests' | 'shop' | 'profile' | 'settings' | 'debug' | 'pause' | 'home' | 'replay';

/** Original line icons (24px grid). */
export function NavIcon({
  name,
  size = 26,
  color = colors.text,
}: {
  name: NavIconName;
  size?: number;
  color?: string;
}) {
  const p = {
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'trophy' && (
        <>
          <Path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" {...p} />
          <Path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 20h8" {...p} />
        </>
      )}
      {name === 'quests' && (
        <>
          <Path d="M6 21V4" {...p} />
          <Path d="M6 4h11l-2.5 4L17 12H6" {...p} />
        </>
      )}
      {name === 'shop' && (
        <>
          <Path d="M4 8h16l-1.5 11a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1L4 8Z" {...p} />
          <Path d="M9 8V6a3 3 0 0 1 6 0v2" {...p} />
        </>
      )}
      {name === 'profile' && (
        <>
          <Circle cx={12} cy={8} r={4} {...p} />
          <Path d="M4 20c1.5-4 4.5-5 8-5s6.5 1 8 5" {...p} />
        </>
      )}
      {name === 'settings' && (
        <>
          <Circle cx={12} cy={12} r={3} {...p} />
          <Path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" {...p} />
        </>
      )}
      {name === 'debug' && (
        <>
          <Rect x={7} y={8} width={10} height={12} rx={5} {...p} />
          <Path d="M12 8V5M4 13h3M17 13h3M5 8l2 2M19 8l-2 2M5 19l2-2M19 19l-2-2" {...p} />
        </>
      )}
      {name === 'pause' && <Path d="M9 6v12M15 6v12" {...p} strokeWidth={3} />}
      {name === 'home' && <Path d="M4 11 12 4l8 7v9h-5v-6H9v6H4v-9Z" {...p} />}
      {name === 'replay' && <Path d="M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4" {...p} />}
    </Svg>
  );
}
