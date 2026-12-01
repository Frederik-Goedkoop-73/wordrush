/**
 * Sound asset map. Replace a sound by swapping the file in assets/audio
 * (same name) or pointing an entry at a new file. Generated originals:
 * scripts/generateSounds.py.
 */

export type SoundEffect =
  | 'backtrack'
  | 'valid'
  | 'longWord'
  | 'invalid'
  | 'duplicate'
  | 'combo'
  | 'achievement'
  | 'levelUp'
  | 'tick'
  | 'gameOver'
  | 'uiTap';

export const EFFECT_ASSETS: Record<SoundEffect, number> = {
  backtrack: require('../../assets/audio/backtrack.wav'),
  valid: require('../../assets/audio/valid.wav'),
  longWord: require('../../assets/audio/long_word.wav'),
  invalid: require('../../assets/audio/invalid.wav'),
  duplicate: require('../../assets/audio/duplicate.wav'),
  combo: require('../../assets/audio/combo.wav'),
  achievement: require('../../assets/audio/achievement.wav'),
  levelUp: require('../../assets/audio/level_up.wav'),
  tick: require('../../assets/audio/tick.wav'),
  gameOver: require('../../assets/audio/game_over.wav'),
  uiTap: require('../../assets/audio/ui_tap.wav'),
};

/** Rising notes for successive tiles in a word (index = tiles selected - 1). */
export const TILE_NOTE_ASSETS: readonly number[] = [
  require('../../assets/audio/tile_0.wav'),
  require('../../assets/audio/tile_1.wav'),
  require('../../assets/audio/tile_2.wav'),
  require('../../assets/audio/tile_3.wav'),
  require('../../assets/audio/tile_4.wav'),
  require('../../assets/audio/tile_5.wav'),
  require('../../assets/audio/tile_6.wav'),
  require('../../assets/audio/tile_7.wav'),
  require('../../assets/audio/tile_8.wav'),
  require('../../assets/audio/tile_9.wav'),
];

export const MUSIC_ASSET: number = require('../../assets/audio/music_loop.wav');

export const VOLUMES = { effects: 0.8, tiles: 0.55, music: 0.28 } as const;
