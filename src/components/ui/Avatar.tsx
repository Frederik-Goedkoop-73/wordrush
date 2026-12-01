/**
 * Renders an avatar by id from the data-driven registry (avatarConfig) and
 * the generated SVG registry. Missing artwork shows a rarity-coloured
 * placeholder with the avatar's initial, so content can ship before art.
 */
import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { SVG_AVATARS } from '../../assets/generated/svgRegistry';
import { AVATARS, DEFAULT_AVATAR_ID } from '../../config/avatarConfig';
import { RARITY_COLOR } from '../../theme/rarity';
import type { AvatarDefinition } from '../../types/progression';

export function findAvatar(id: string): AvatarDefinition {
  return (AVATARS.find((a) => a.id === id) ?? AVATARS.find((a) => a.id === DEFAULT_AVATAR_ID)) as AvatarDefinition;
}

export function hasAvatarArt(def: AvatarDefinition): boolean {
  return !!def.art && !!SVG_AVATARS[def.art];
}

function AvatarImpl({ avatarId, size, dimmed = false }: { avatarId: string; size: number; dimmed?: boolean }) {
  const def = findAvatar(avatarId);
  const xml = def.art ? SVG_AVATARS[def.art] : undefined;
  return (
    <View
      style={[{ width: size, height: size, opacity: dimmed ? 0.45 : 1 }]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${def.name} avatar`}
      testID={`avatar-${def.id}`}
    >
      {xml ? (
        <SvgXml xml={xml} width={size} height={size} />
      ) : (
        <View
          style={[
            styles.placeholder,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              borderColor: RARITY_COLOR[def.rarity],
              borderWidth: Math.max(2, size * 0.06),
            },
          ]}
        >
          <Text
            allowFontScaling={false}
            style={[styles.initial, { fontSize: size * 0.42, color: RARITY_COLOR[def.rarity] }]}
          >
            {def.name.charAt(0).toUpperCase()}
          </Text>
        </View>
      )}
    </View>
  );
}

export const Avatar = memo(AvatarImpl);

const styles = StyleSheet.create({
  placeholder: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.06)' },
  initial: { fontWeight: '800' },
});
