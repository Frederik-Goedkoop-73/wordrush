import { checkWord } from '../../src/engine/wordValidator';
import { boardA, idx, smallDictionary } from '../helpers/fixtures';

const CAT = [idx(0, 0), idx(0, 1), idx(0, 2)];

describe('checkWord', () => {
  it('accepts a valid word', () => {
    expect(checkWord(boardA, CAT, new Set(), smallDictionary)).toEqual({ status: 'valid', word: 'cat' });
  });
  it('flags duplicates without rejecting', () => {
    expect(checkWord(boardA, CAT, new Set(['cat']), smallDictionary).status).toBe('duplicate');
  });
  it('rejects words that are too short', () => {
    const v = checkWord(boardA, [idx(0, 0), idx(0, 1)], new Set(), smallDictionary);
    expect(v).toMatchObject({ status: 'rejected', reason: 'too_short' });
  });
  it('rejects words not in the dictionary', () => {
    const v = checkWord(boardA, [idx(0, 1), idx(0, 2), idx(0, 3)], new Set(), smallDictionary); // "ats"
    expect(v).toMatchObject({ status: 'rejected', reason: 'not_a_word', word: 'ats' });
  });
  it('rejects disconnected paths', () => {
    const v = checkWord(boardA, [idx(0, 0), idx(0, 1), idx(3, 3)], new Set(), smallDictionary);
    expect(v).toMatchObject({ status: 'rejected', reason: 'invalid_path' });
  });
  it('ignores taps and single tiles', () => {
    expect(checkWord(boardA, [], new Set(), smallDictionary).status).toBe('ignored');
    expect(checkWord(boardA, [0], new Set(), smallDictionary).status).toBe('ignored');
  });
  it('counts Qu as two letters, so Qu+2 tiles can be a 4-letter word', () => {
    const quit = [idx(2, 0), idx(2, 1), idx(2, 2)];
    expect(checkWord(boardA, quit, new Set(), smallDictionary)).toEqual({ status: 'valid', word: 'quit' });
  });
});
