import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SPEECH_SOUNDS, MAX_SPEECH_SOUNDS, MIRROR_MODE_IDS, SPEECH_GROUPS, SPEECH_SOUNDS, cleanSpeechSounds, mirrorRound,
  mirrorRoundDone, sayable,
} from '../../js/data/speech.js';
import { SOUND_FILES } from '../../js/audio/slide-sound.js';

describe('«Вимова»: the sounds', () => {
  it('every sound is in one group, is a consonant and has a recording', () => {
    expect(new Set(SPEECH_SOUNDS).size).toBe(SPEECH_SOUNDS.length);
    for (const s of SPEECH_SOUNDS) {
      expect(SOUND_FILES[s]).toBeTruthy();
      expect('аоуиеіяюєї').not.toContain(s);
    }
    expect(SPEECH_GROUPS.map((g) => g.id)).toEqual(['whistling', 'hushing', 'sonorant', 'back', 'other']);
  });

  it('a new child starts with the sounds most often swallowed in words: в, л, ш, ж, ч, щ', () => {
    expect(DEFAULT_SPEECH_SOUNDS).toEqual(['в', 'л', 'ш', 'ж', 'ч', 'щ']);
    // in the order of the groups, as the grown-up sees them
    expect(cleanSpeechSounds(null)).toEqual(['ш', 'ж', 'ч', 'щ', 'л', 'в']);
    expect(cleanSpeechSounds(undefined)).toEqual(cleanSpeechSounds(null));
  });

  it('saved sounds: known ones only, capitals made small, in the order of the groups, at most MAX', () => {
    expect(cleanSpeechSounds(['Р', 'с', 'я', 'x', 'р'])).toEqual(['с', 'р']);
    expect(cleanSpeechSounds([])).toEqual([]);
    expect(cleanSpeechSounds(SPEECH_SOUNDS)).toHaveLength(MAX_SPEECH_SOUNDS);
  });
});

describe('«Туди й назад»: the rounds', () => {
  it('pairs: the sound with every vowel, one way and the other', () => {
    expect(mirrorRound('к')).toEqual([
      { there: 'ка', back: 'ак' }, { there: 'ко', back: 'ок' }, { there: 'ку', back: 'ук' },
      { there: 'ки', back: 'ик' }, { there: 'ке', back: 'ек' }, { there: 'кі', back: 'ік' },
    ]);
    expect(mirrorRound('К', 'pairs')[0]).toEqual({ there: 'ка', back: 'ак' });
  });

  it('a chain: three vowels, the other three, then all six — and back', () => {
    expect(mirrorRound('ш', 'chain')).toEqual([
      { there: 'ша-шо-шу', back: 'аш-ош-уш' },
      { there: 'ши-ше-ші', back: 'иш-еш-іш' },
      { there: 'ша-шо-шу-ши-ше-ші', back: 'аш-ош-уш-иш-еш-іш' },
    ]);
  });

  it('between the vowels: the same vowel on both sides, then two different; no way back', () => {
    const r = mirrorRound('л', 'between');
    expect(r.map((x) => x.there)).toEqual(['ала', 'оло', 'улу', 'или', 'ало', 'олу', 'ула', 'ила']);
    expect(r.every((x) => x.back === null)).toBe(true);
  });

  it('every mode has items; an unknown sound or a vowel has none', () => {
    for (const m of MIRROR_MODE_IDS) expect(mirrorRound('с', m).length).toBeGreaterThan(0);
    expect(mirrorRound('а')).toEqual([]);
    expect(mirrorRound('')).toEqual([]);
    expect(mirrorRound(null)).toEqual([]);
  });

  it('a chain is said syllable by syllable', () => {
    expect(sayable('ка-ко-ку')).toBe('ка, ко, ку');
    expect(sayable('ак')).toBe('ак');
  });

  it('the end of a round counts the clean ones the grown-up marked', () => {
    expect(mirrorRoundDone(4, 6)).toBe('Молодець! Чисто: 4 з 6 ⭐');
    expect(mirrorRoundDone(0, 6)).toBe('Молодець! Наступного разу — ще чистіше.');
    expect(mirrorRoundDone(0, 0)).toBe('Молодець!');
  });
});
