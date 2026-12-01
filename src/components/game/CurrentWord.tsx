import { StyleSheet, Text, View } from 'react-native';
import { loadBundledDictionary } from '../../dictionary/dictionaryService';
import { useCosmetics } from '../../hooks/useCosmetics';
import { useGameStore } from '../../store/gameStore';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { MIN_WORD_LENGTH } from '../../config/gameConfig';

/**
 * The word under the player's finger. Re-renders only when a tile is added or
 * removed (not per frame). Tints mint when the word would be accepted and
 * amber when it was already found: a live hint that costs one Set lookup.
 */
export function CurrentWord() {
  const word = useGameStore((s) => s.currentWord);
  const found = useGameStore((s) => (word ? (s.session?.foundSet.has(word) ?? false) : false));
  const isWord = word.length >= MIN_WORD_LENGTH && loadBundledDictionary().has(word);
  // Neutral text follows the equipped theme; the live hints (mint/amber) are fixed.
  const { text } = useCosmetics();
  const color = !word ? colors.textSubtle : found ? colors.warning : isWord ? colors.accent : text.primary;
  return (
    <View style={styles.wrap} accessibilityLiveRegion="polite">
      <Text
        style={[typography.display, styles.text, { color }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={1.2}
        testID="current-word"
      >
        {word ? word.toUpperCase() : ' '}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { height: 52, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16 },
  text: { letterSpacing: 3 },
});
