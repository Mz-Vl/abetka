import { describe, expect, it } from 'vitest';
import {
  BLEND_TASK_SPEECH, BLEND_VOWELS, LONG_CONSONANTS, ROUND_SIZE, SHORT_CONSONANTS, STARTER_LETTERS,
  blendSyllables, blendTask, consonantShare, letterFill, makeBlendRound, readingLetters, stretchOf,
} from '../../js/data/reading.js';
import { UKRAINIAN_ALPHABET_ORDER } from '../../js/data/alphabet.js';

/** A seeded random: the same sequence every run. */
const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

describe('syllables for blending', () => {
  it('are a consonant and a hard vowel, from the given letters only, in any case', () => {
    const list = blendSyllables(['М', 'а', 'Т', 'Я', 'Ь']);
    expect(list.map((s) => s.text)).toEqual(['ма', 'та']);
    expect(list[0]).toEqual({ text: 'ма', consonant: 'м', vowel: 'а', long: true });
    expect(list[1].long).toBe(false);
  });

  it('long consonants come first, then the short ones', () => {
    const list = blendSyllables(['Т', 'А', 'С', 'О']);
    expect(list.map((s) => s.text)).toEqual(['са', 'со', 'та', 'то']);
  });

  it('every consonant of the alphabet except й and ь is long or short, never both', () => {
    for (const c of LONG_CONSONANTS) expect(SHORT_CONSONANTS).not.toContain(c);
    const consonants = UKRAINIAN_ALPHABET_ORDER.map((c) => c.toLowerCase())
      .filter((c) => !'аоуеиіяюєїйь'.includes(c));
    expect([...LONG_CONSONANTS, ...SHORT_CONSONANTS].sort()).toEqual(consonants.sort());
  });

  it('the whole alphabet gives every consonant with every hard vowel', () => {
    const all = blendSyllables(UKRAINIAN_ALPHABET_ORDER);
    expect(all).toHaveLength((LONG_CONSONANTS.length + SHORT_CONSONANTS.length) * BLEND_VOWELS.length);
  });

  it('no syllable without a consonant and a vowel', () => {
    expect(blendSyllables(['А', 'О'])).toEqual([]);
    expect(blendSyllables(['М', 'Н'])).toEqual([]);
  });
});

describe('letters to read with', () => {
  it('learned letters when they make a syllable', () => {
    expect(readingLetters(['Л', 'А'])).toEqual({ letters: ['Л', 'А'], fallback: false });
  });

  it('the first NUSH stage when the learned letters make no syllable', () => {
    for (const learned of [[], ['А'], ['М', 'Н'], ['А', 'Я', 'Ь']]) {
      expect(readingLetters(learned)).toEqual({ letters: STARTER_LETTERS, fallback: true });
    }
    expect(blendSyllables(STARTER_LETTERS).length).toBeGreaterThan(ROUND_SIZE);
  });
});

describe('a round', () => {
  it(`has ${ROUND_SIZE} different syllables when there are enough`, () => {
    for (let seed = 1; seed < 60; seed++) {
      const round = makeBlendRound(STARTER_LETTERS, seeded(seed));
      expect(round).toHaveLength(ROUND_SIZE);
      expect(new Set(round.map((s) => s.text)).size).toBe(ROUND_SIZE);
    }
  });

  it('never has the same consonant twice in a row when other consonants are there', () => {
    for (let seed = 1; seed < 60; seed++) {
      const round = makeBlendRound(['М', 'Н', 'Л', 'А', 'О', 'У'], seeded(seed));
      for (let i = 1; i < round.length; i++) expect(round[i].consonant).not.toBe(round[i - 1].consonant);
    }
  });

  it('reads the long consonants first when there are enough of them', () => {
    for (let seed = 1; seed < 40; seed++) {
      const round = makeBlendRound(['М', 'Н', 'Т', 'К', 'А', 'О', 'У'], seeded(seed));
      expect(round.every((s) => s.long)).toBe(true);
    }
  });

  it('goes over a few syllables again, never the same one twice in a row', () => {
    const round = makeBlendRound(['М', 'А', 'О'], seeded(3));
    expect(round).toHaveLength(ROUND_SIZE);
    for (let i = 1; i < round.length; i++) expect(round[i].text).not.toBe(round[i - 1].text);
    expect(makeBlendRound(['М', 'А'], seeded(3)).map((s) => s.text)).toEqual(Array(ROUND_SIZE).fill('ма'));
  });

  it('the last syllable of a round does not open the next one', () => {
    for (let seed = 1; seed < 60; seed++) {
      const prev = makeBlendRound(STARTER_LETTERS, seeded(seed));
      const last = prev[prev.length - 1].text;
      expect(makeBlendRound(STARTER_LETTERS, seeded(seed + 1000), last)[0].text).not.toBe(last);
    }
  });

  it('is empty without a syllable', () => {
    expect(makeBlendRound(['А'], seeded(1))).toEqual([]);
  });
});

describe('stretching a syllable along the path', () => {
  const ma = blendSyllables(['М', 'А'])[0];
  const ta = blendSyllables(['Т', 'А'])[0];

  it('a long consonant is stretched as long as the vowel, a short one is said once', () => {
    expect(stretchOf(ma)).toBe('мммааа');
    expect(stretchOf(ta)).toBe('тааа');
    expect(consonantShare(ma)).toBe(0.5);
    expect(consonantShare(ta)).toBe(0.25);
  });

  it('the consonant fills first, then the vowel, never backwards', () => {
    expect(letterFill(ma, 0)).toEqual({ consonant: 0, vowel: 0 });
    expect(letterFill(ma, 0.25)).toEqual({ consonant: 0.5, vowel: 0 });
    expect(letterFill(ma, 0.5)).toEqual({ consonant: 1, vowel: 0 });
    expect(letterFill(ma, 0.75)).toEqual({ consonant: 1, vowel: 0.5 });
    expect(letterFill(ma, 1)).toEqual({ consonant: 1, vowel: 1 });
    expect(letterFill(ta, 0.25)).toEqual({ consonant: 1, vowel: 0 });
    expect(letterFill(ma, 1.5)).toEqual({ consonant: 1, vowel: 1 });
    expect(letterFill(ma, -1)).toEqual({ consonant: 0, vowel: 0 });
    let prev = { consonant: 0, vowel: 0 };
    for (let p = 0; p <= 1; p += 0.05) {
      const f = letterFill(ta, p);
      expect(f.consonant).toBeGreaterThanOrEqual(prev.consonant);
      expect(f.vowel).toBeGreaterThanOrEqual(prev.vowel);
      prev = f;
    }
  });
});

describe('what the child reads and hears', () => {
  it('the task on the screen shows how to stretch the syllable', () => {
    const [ma] = blendSyllables(['М', 'А']);
    const [ta] = blendSyllables(['Т', 'А']);
    expect(blendTask(ma)).toBe('Веди пальцем і тягни голосом: «мммааа».');
    expect(blendTask(ta)).toBe('«т» — коротко, і одразу тягни «ааа».');
  });

  it('the voice never says a single sound or a stretched one: devices read them wrong («ем», «мммеа»)', () => {
    expect(BLEND_TASK_SPEECH).toBe('Веди пальцем і читай.');
    expect(BLEND_TASK_SPEECH).not.toMatch(/«/);
  });
});
