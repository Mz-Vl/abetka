import { describe, expect, it } from 'vitest';
import { LETTER_MIN_SYLLABLES, canReadWith, letterSource, readWithScreen } from '../../js/data/letter-reading.js';
import { LADDER_MIN_WORDS, MIX_KINDS, ROUND_SIZE, SYLLABLE_BLOCKLIST, makeBlendRound, wordSyllables } from '../../js/data/reading.js';

const LEARNED = ['А', 'О', 'У', 'И', 'І', 'М', 'Н', 'Л', 'С', 'В', 'Р'];
const texts = (list) => list.map((s) => s.text);
const words = (list) => list.map((w) => w.word);
/** A seeded random: the same sequence every run. */
const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

describe('«Читай з літерою»: the syllables and words of one letter', () => {
  it('its syllables: open, closed and of three letters, each with the letter, made of the learned letters and it', () => {
    const s = letterSource('Г', LEARNED);
    expect(s.letter).toBe('г');
    expect(texts(s.open)).toEqual(['га', 'го', 'гу', 'ги', 'гі']);
    expect(texts(s.closed)).toEqual(['аг', 'ог', 'уг', 'иг', 'іг']);
    expect(s.cvc.length).toBeGreaterThan(10);
    const allowed = new Set([...LEARNED.map((c) => c.toLowerCase()), 'г']);
    for (const syl of [...s.open, ...s.closed, ...s.cvc]) {
      expect(syl.text, syl.text).toContain('г');
      expect([...syl.text].every((c) => allowed.has(c)), syl.text).toBe(true);
      expect(SYLLABLE_BLOCKLIST).not.toContain(syl.text);
    }
    expect(texts(s.cluster)).toEqual(['гра', 'гро', 'гру', 'гри', 'грі', 'гла', 'гло', 'глу', 'гли', 'глі'].filter((t) => [...t].every((c) => allowed.has(c))));
    expect(s.vcv.every((x) => x.kind === 'vcv' && x.text[1] === 'г')).toBe(true);
    expect(texts(s.syllables)).toEqual([...texts(s.open), ...texts(s.closed), ...texts(s.cvc), ...texts(s.vcv), ...texts(s.cluster)]);
  });

  it('a vowel letter: its syllables with every learned consonant', () => {
    const s = letterSource('О', LEARNED);
    expect(texts(s.open)).toEqual(['мо', 'но', 'ло', 'со', 'во', 'ро']);
    expect(texts(s.closed)).toEqual(['ом', 'он', 'ол', 'ос', 'ов', 'ор']);
  });

  it(`with too few learned letters (fewer than ${LETTER_MIN_SYLLABLES} open syllables) the first NUSH letters are added`, () => {
    expect(texts(letterSource('Г', []).open)).toEqual(['га', 'го', 'гу', 'ги', 'гі']);
    expect(texts(letterSource('Г', ['Г', 'А']).open)).toEqual(['га', 'го', 'гу', 'ги', 'гі']);
    // enough learned: only them
    expect(texts(letterSource('Г', ['Г', 'А', 'О', 'У']).open)).toEqual(['га', 'го', 'гу']);
  });

  it('a round with the letter is like the usual one: open syllables, then the other kinds', () => {
    const s = letterSource('Г', LEARNED);
    const round = makeBlendRound(s, seeded(7));
    expect(round).toHaveLength(ROUND_SIZE);
    // two open ones, then three other kinds of the four, each once, in the order of MIX_KINDS
    const kinds = round.map((x) => x.kind);
    expect(kinds.slice(0, 2)).toEqual(['open', 'open']);
    const rest = kinds.slice(2);
    expect(rest).toEqual(MIX_KINDS.filter((k) => rest.includes(k)));
    expect(new Set(rest).size).toBe(3);
    for (const x of round) expect(x.text).toContain('г');
  });

  it('its words have the letter: first those the child can read with the learned letters', () => {
    const s = letterSource('Л', LEARNED);
    const allowed = new Set([...LEARNED.map((c) => c.toLowerCase()), 'л']);
    for (const list of [s.ladder, s.sylwords, s.pictures]) {
      expect(list.length).toBeGreaterThanOrEqual(LADDER_MIN_WORDS);
      for (const w of list) {
        expect(w.word).toContain('л');
        expect([...w.word].every((c) => allowed.has(c)), w.word).toBe(true);
      }
    }
    expect(s.ladder.every((w) => [...w.word].length <= 6)).toBe(true);
    expect(s.sylwords.every((w) => wordSyllables(w.word).length >= 2)).toBe(true);
    expect(s.pictures.every((w) => w.picture)).toBe(true);
    // fewer syllables first, then shorter
    const key = (w) => wordSyllables(w.word).length * 100 + [...w.word].length;
    const k = s.ladder.map(key);
    expect(k).toEqual(k.slice().sort((a, b) => a - b));
  });

  it(`too few readable words (fewer than ${LADDER_MIN_WORDS}): more are taken, all still with the letter`, () => {
    // with nothing learned there are still words with «г» (of the first NUSH letters, then any)
    const s = letterSource('Г', []);
    expect(s.ladder.length).toBeGreaterThanOrEqual(LADDER_MIN_WORDS);
    expect(words(s.ladder).every((w) => w.includes('г'))).toBe(true);
    // «ґ» has no words: none, and no others instead
    expect(letterSource('Ґ', LEARNED).ladder).toEqual([]);
  });

  it('я, ю, є: its soft syllables first («ля»), then «ям»; ї: «їм»; a consonant gets its soft ones when я is learned', () => {
    const ya = letterSource('Я', LEARNED);
    expect(texts(ya.open)).toEqual(['ня', 'ля', 'ся', 'ря']);
    expect(ya.open.every((s) => s.kind === 'soft')).toBe(true);
    expect(texts(ya.closed).slice(0, 3)).toEqual(['ям', 'ян', 'ял']);
    expect(ya.soft).toEqual([]);
    const yi = letterSource('Ї', LEARNED);
    expect(texts(yi.open)).toEqual(['їм', 'їн', 'їл', 'їс', 'їв', 'їр']);
    expect(yi.closed).toEqual([]);
    expect(makeBlendRound(yi, seeded(1)).every((s) => s.text.startsWith('ї'))).toBe(true);
    // nothing learned: the letters of NUSH stages 1–2 come in
    expect(texts(letterSource('Ю', []).open)).toEqual(['ню', 'лю', 'сю', 'рю', 'тю']);
    expect(texts(letterSource('Л', [...LEARNED, 'Я']).soft)).toEqual(['ля']);
    expect(letterSource('Л', LEARNED).soft).toEqual([]);
  });

  it('there is something to read with every letter of the syllables, я, ю, є, ї included; й and ь — words only', () => {
    for (const ch of 'АБВГҐДЕЖЗИІКЛМНОПРСТУФХЦЧШЩЯЮЄЇ') expect(canReadWith(ch, LEARNED), ch).toBe(true);
    // no syllables with й or ь yet, but plain words to read («малий», «осінь»)
    for (const ch of 'ЙЬ') {
      expect(canReadWith(ch, LEARNED), ch).toBe(true);
      const src = letterSource(ch, LEARNED);
      expect(src.syllables, ch).toEqual([]);
      expect(src.pictures.length + src.dictation.length, ch).toBe(0);
      expect(src.ladder.length + src.sylwords.length, ch).toBeGreaterThan(0);
    }
    expect(letterSource('Й', LEARNED).sylwords.map((w) => w.word)).toContain('малий');
  });

  it('«📖 Читай з …» starts on «Склади», or — with no syllables of the letter — on «По складах»', () => {
    expect(readWithScreen('М', LEARNED)).toBe('reading');
    expect(readWithScreen('Я', LEARNED)).toBe('reading');
    expect(readWithScreen('Й', LEARNED)).toBe('sylwords');
    expect(readWithScreen('Ь', LEARNED)).toBe('sylwords');
  });
});
