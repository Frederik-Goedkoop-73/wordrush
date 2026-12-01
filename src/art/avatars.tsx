/**
 * Original placeholder avatar art as small SVG components. Each avatar is a
 * pure function of size so it can be replaced by an image later without
 * touching callers: swap the entry in AVATAR_ART (see docs/ARCHITECTURE.md
 * "How to add a new avatar").
 */
import type { ReactElement } from 'react';
import Svg, { Circle, Path, Rect, G } from 'react-native-svg';

type Art = (size: number) => ReactElement;

const face = (eyeY = 44, smile = 'M38 60 Q50 70 62 60') => (
  <G>
    <Circle cx={39} cy={eyeY} r={4.5} fill="#121A3A" />
    <Circle cx={61} cy={eyeY} r={4.5} fill="#121A3A" />
    <Path d={smile} stroke="#121A3A" strokeWidth={4} strokeLinecap="round" fill="none" />
  </G>
);

export const AVATAR_ART: Record<string, Art> = {
  spark: (s) => (
    <Svg width={s} height={s} viewBox="0 0 100 100">
      <Circle cx={50} cy={50} r={48} fill="#3EE8B5" />
      <Path
        d="M50 8 L58 30 L80 22 L66 42 L88 52 L64 58 L70 82 L50 66 L30 82 L36 58 L12 52 L34 42 L20 22 L42 30 Z"
        fill="#B8FBE6"
        opacity={0.55}
      />
      {face()}
    </Svg>
  ),
  comet: (s) => (
    <Svg width={s} height={s} viewBox="0 0 100 100">
      <Circle cx={50} cy={50} r={48} fill="#9EC9FF" />
      <Path d="M6 30 Q40 34 56 46 L44 58 Q30 42 6 30 Z" fill="#FFFFFF" opacity={0.6} />
      {face(46)}
    </Svg>
  ),
  leaf: (s) => (
    <Svg width={s} height={s} viewBox="0 0 100 100">
      <Circle cx={50} cy={50} r={48} fill="#8EDB7A" />
      <Path d="M50 4 Q66 16 58 30 Q50 22 50 4 Z" fill="#3F8F3A" />
      {face(48, 'M40 62 Q50 68 60 62')}
    </Svg>
  ),
  wave: (s) => (
    <Svg width={s} height={s} viewBox="0 0 100 100">
      <Circle cx={50} cy={50} r={48} fill="#5AA9FF" />
      <Path d="M4 70 Q20 60 34 70 T64 70 T96 70 L96 90 Q50 110 4 90 Z" fill="#2E6FD0" opacity={0.7} />
      {face(42)}
    </Svg>
  ),
  crown: (s) => (
    <Svg width={s} height={s} viewBox="0 0 100 100">
      <Circle cx={50} cy={50} r={48} fill="#FFD34D" />
      <Path d="M26 30 L34 14 L42 28 L50 10 L58 28 L66 14 L74 30 Z" fill="#E59A00" />
      {face(50, 'M38 64 Q50 74 62 64')}
    </Svg>
  ),
};

/** Mascot characters shown on the home screen. */
export const CHARACTER_ART: Record<string, Art> = {
  pip: (s) => (
    <Svg width={s} height={s} viewBox="0 0 100 100">
      <Rect x={14} y={18} width={72} height={72} rx={18} fill="#F5F1E6" />
      <Rect x={14} y={78} width={72} height={12} rx={6} fill="#C9C0A8" />
      <Circle cx={38} cy={46} r={5} fill="#121A3A" />
      <Circle cx={62} cy={46} r={5} fill="#121A3A" />
      <Path d="M40 60 Q50 70 60 60" stroke="#121A3A" strokeWidth={4} strokeLinecap="round" fill="none" />
      <Circle cx={30} cy={58} r={4} fill="#FF9FB0" opacity={0.7} />
      <Circle cx={70} cy={58} r={4} fill="#FF9FB0" opacity={0.7} />
    </Svg>
  ),
  mo: (s) => (
    <Svg width={s} height={s} viewBox="0 0 100 100">
      <Path d="M50 50 Q14 10 8 46 Q10 74 50 58 Z" fill="#C9B8FF" />
      <Path d="M50 50 Q86 10 92 46 Q90 74 50 58 Z" fill="#C9B8FF" />
      <Circle cx={50} cy={56} r={18} fill="#F2EEFF" />
      <Circle cx={44} cy={54} r={3} fill="#121A3A" />
      <Circle cx={56} cy={54} r={3} fill="#121A3A" />
      <Path
        d="M44 22 Q40 10 34 8 M56 22 Q60 10 66 8"
        stroke="#8D7BD6"
        strokeWidth={3}
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  ),
  tumble: (s) => (
    <Svg width={s} height={s} viewBox="0 0 100 100">
      <G rotation={-8} origin="50, 50">
        <Rect x={18} y={18} width={64} height={64} rx={14} fill="#FF7A7A" />
        <Circle cx={36} cy={36} r={5} fill="#FFFFFF" />
        <Circle cx={64} cy={64} r={5} fill="#FFFFFF" />
        <Circle cx={40} cy={56} r={4} fill="#121A3A" />
        <Circle cx={60} cy={44} r={4} fill="#121A3A" />
        <Path d="M42 68 Q52 74 60 64" stroke="#121A3A" strokeWidth={3.5} strokeLinecap="round" fill="none" />
      </G>
    </Svg>
  ),
};

export function renderAvatar(artId: string, size: number): ReactElement {
  return (AVATAR_ART[artId] ?? (AVATAR_ART.spark as Art))(size);
}

export function renderCharacter(artId: string, size: number): ReactElement {
  return (CHARACTER_ART[artId] ?? (CHARACTER_ART.pip as Art))(size);
}
