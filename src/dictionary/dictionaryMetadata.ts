/**
 * Human-readable dictionary information for the Settings and Debug screens,
 * and rejection explanations that don't require shipping the denylist.
 */
import metadata from '../../assets/dictionary/metadata.json';
import { MIN_WORD_LENGTH } from '../config/gameConfig';
import type { DictionaryLookup } from './dictionaryService';

export const DICTIONARY_METADATA = metadata;

export const DICTIONARY_CREDIT =
  'Word list derived from SCOWL (Spell Checker Oriented Word Lists) by Kevin Atkinson, ' +
  'filtered and curated for WordRush. See THIRD_PARTY_NOTICES.md.';

export interface WordExplanation {
  accepted: boolean;
  tier: 'common' | 'extended' | null;
  reason: string;
}

/** Explain why a typed word is or is not accepted (debug tool + docs). */
export function explainWord(raw: string, dict: DictionaryLookup): WordExplanation {
  const word = raw.trim().toLowerCase();
  if (!/^[a-z]+$/.test(word)) {
    return { accepted: false, tier: null, reason: 'Only the letters A-Z are allowed.' };
  }
  if (word.length < MIN_WORD_LENGTH) {
    return { accepted: false, tier: null, reason: `Words need at least ${MIN_WORD_LENGTH} letters.` };
  }
  if (/q(?!u)/.test(word)) {
    return { accepted: false, tier: null, reason: 'Contains a Q without U; the board only has Qu tiles.' };
  }
  const tier = dict.tierOf(word);
  if (tier === 'common') return { accepted: true, tier, reason: 'Common word (SCOWL level <= 35 or curated).' };
  if (tier === 'extended')
    return {
      accepted: true,
      tier,
      reason: 'Less common word (SCOWL level 40-50): accepted, not used for board rating.',
    };
  if (word.length === 3) {
    return {
      accepted: false,
      tier: null,
      reason: 'Three-letter words must be on the curated list (data/dictionary/commonThreeLetterWords.txt).',
    };
  }
  return {
    accepted: false,
    tier: null,
    reason:
      'Not in the WordRush dictionary: unknown, too obscure (SCOWL level > 50), a proper name/abbreviation, or denylisted.',
  };
}
