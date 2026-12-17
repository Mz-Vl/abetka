import { describe, expect, it } from 'vitest';
import {
  DICTATION_MAX_LETTERS, DICTATION_MIN_LETTERS, DICTATION_ROUND_SIZE, EXTRA_MAGNETS, fitsDictation, dictationFill, dictationLetters, dictationPool, dictationRepeat,
  dictationSpeech, dictationWords, isNextLetter, magnetColour, magnetsFor, makeDictationRound,
} from '../../js/data/dictation.js';
import { LADDER_STARTER_LETTERS } from '../../js/data/reading.js';
import { ownPools } from '../../js/data/own-reading.js';
import { letterSource } from '../../js/data/letter-reading.js';

const seq = (...values) => { let i = 0; return () => values[i++ % values.length]; };
const sorted = (s) => [...s].sort().join('');

describe('dictationWords', () => {
  it('only words of the given letters, 3 to 5 letters long, shortest first', () => {
    const words = dictationWords(['М', 'А', 'Т', 'О', 'К', 'С', 'И', 'Л', 'Р', 'У', 'Н', 'І']);
    expect(words.length).toBeGreaterThan(5);
    for (const { word } of words) {
      expect([...word].length).toBeGreaterThanOrEqual(DICTATION_MIN_LETTERS);
      expect([...word].length).toBeLessThanOrEqual(DICTATION_MAX_LETTERS);
      expect([...word].every((ch) => 'матоксилруні'.includes(ch))).toBe(true);
    }
    const lengths = words.map((w) => [...w.word].length);
    expect(lengths).toEqual([...lengths].sort((a, b) => a - b));
    expect(words.map((w) => w.word)).toContain('мама');
    expect(words.map((w) => w.word)).not.toContain('молоко'); // 6 letters
  });
});

describe('dictationLetters', () => {
  it('the learned letters when they make words, else the starter letters', () => {
    const few = dictationLetters(['А']);
    expect(few.fallback).toBe(true);
    expect(few.letters).toEqual(LADDER_STARTER_LETTERS);
    const many = dictationLetters(['М', 'А', 'Т', 'О', 'К', 'С', 'И', 'Л']);
    expect(many).toEqual({ letters: ['М', 'А', 'Т', 'О', 'К', 'С', 'И', 'Л'], fallback: false });
  });
});

describe('makeDictationRound', () => {
  it('five different words, shorter first', () => {
    const round = makeDictationRound(LADDER_STARTER_LETTERS, seq(0.1, 0.7, 0.3, 0.9, 0.5));
    expect(round).toHaveLength(DICTATION_ROUND_SIZE);
    expect(new Set(round.map((w) => w.word)).size).toBe(DICTATION_ROUND_SIZE);
    const lengths = round.map((w) => [...w.word].length);
    expect(lengths).toEqual([...lengths].sort((a, b) => a - b));
  });

  it('own words: those that fit, with a picture or not (the voice says the word)', () => {
    const own = { own: true, dictation: [{ word: 'лото', picture: '🎲' }, { word: 'малина', picture: '🫐' }, { word: 'ок', picture: '' }, { word: 'кіт', picture: '' }] };
    expect(makeDictationRound(own, () => 0).map((w) => w.word)).toEqual(['кіт', 'лото']);
  });

  it('an older own source without the dictation list: its pictures', () => {
    const own = { own: true, pictures: [{ word: 'лото', picture: '🎲' }, { word: 'малина', picture: '🫐' }] };
    expect(dictationPool(own).map((w) => w.word)).toEqual(['лото']);
  });

  it('two own words: both, and the round topped up to five from the fill letters', () => {
    const own = { own: true, dictation: [{ word: 'мавпа', picture: '🐒' }, { word: 'мозок', picture: '🧠' }] };
    const round = makeDictationRound(own, seq(0.2, 0.6, 0.9), null, undefined, ['М', 'А']);
    expect(round).toHaveLength(DICTATION_ROUND_SIZE);
    const words = round.map((w) => w.word);
    expect(words).toEqual(expect.arrayContaining(['мавпа', 'мозок']));
    expect(new Set(words).size).toBe(DICTATION_ROUND_SIZE);
    const starter = new Set([...LADDER_STARTER_LETTERS, 'М', 'А'].map((ch) => ch.toLowerCase()));
    for (const w of words.filter((x) => !['мавпа', 'мозок'].includes(x))) expect([...w].every((ch) => starter.has(ch))).toBe(true);
    const lengths = words.map((w) => [...w].length);
    expect(lengths).toEqual([...lengths].sort((a, b) => a - b));
  });

  it('no fill: a short source stays short («Читай з літерою» keeps to its letter)', () => {
    const own = { own: true, dictation: [{ word: 'мавпа', picture: '🐒' }, { word: 'мозок', picture: '🧠' }] };
    expect(makeDictationRound(own, () => 0)).toHaveLength(2);
  });

  it('letters that make few words are topped up too', () => {
    const few = dictationWords(['Л', 'О', 'Т']);
    expect(few.length).toBeLessThan(DICTATION_ROUND_SIZE);
    expect(makeDictationRound(['Л', 'О', 'Т'], () => 0.5, null, undefined, ['Л', 'О', 'Т'])).toHaveLength(DICTATION_ROUND_SIZE);
  });

  it('dictationFill: the fill words leave out those already in the round, and nothing without fill letters', () => {
    const pool = dictationWords(LADDER_STARTER_LETTERS).slice(0, 3);
    const fill = dictationFill(pool, []);
    expect(fill.length).toBeGreaterThan(0);
    expect(fill.some((w) => pool.some((p) => p.word === w.word))).toBe(false);
    expect(dictationFill(pool, null)).toEqual([]);
  });

  it('never a word with an apostrophe or a capital', () => {
    const own = { own: true, pictures: [{ word: "м'яч", picture: '⚽' }, { word: 'Київ', picture: '🏙️' }, { word: 'сир', picture: '🧀' }] };
    expect(makeDictationRound(own, () => 0).map((w) => w.word)).toEqual(['сир']);
  });
});

describe('magnetsFor', () => {
  it('the letters of the word and four it does not have: vowels and consonants by turns', () => {
    const magnets = magnetsFor('кіт', ['К', 'І', 'Т', 'А', 'М', 'О', 'С'], seq(0.2, 0.8, 0.5, 0.1));
    expect(magnets).toHaveLength(3 + EXTRA_MAGNETS);
    const extra = [...magnets];
    for (const ch of 'кіт') extra.splice(extra.indexOf(ch), 1);
    expect(extra).toHaveLength(4);
    expect(extra.filter((ch) => 'аоуеиіяюєї'.includes(ch))).toHaveLength(2);
    expect(extra.every((ch) => 'амос'.includes(ch))).toBe(true);
  });

  it('a letter twice in the word is there twice', () => {
    const magnets = magnetsFor('мама', ['М', 'А', 'Т', 'О'], () => 0.3);
    expect(magnets.filter((ch) => ch === 'м')).toHaveLength(2);
    expect(magnets.filter((ch) => ch === 'а')).toHaveLength(2);
    expect(sorted(magnets)).toBe(sorted('маматo'.replace('o', 'о')));
  });

  it('fewer extras when the letters run out, and no soft sign or apostrophe as an extra', () => {
    expect(sorted(magnetsFor('мама', ['М', 'А', 'Ь', "'"], () => 0.5))).toBe(sorted('мама'));
    expect(magnetsFor('мама', ['М', 'А', 'К', 'Л'], () => 0.5)).toHaveLength(6); // two consonants when no vowel is left
  });

  it('mixes them: not always the word in its order', () => {
    const orders = new Set(Array.from({ length: 20 }, (_, i) => magnetsFor('сова', ['С', 'О', 'В', 'А', 'К', 'И'], seq(i / 20, (i * 7 % 20) / 20, 0.33)).join('')));
    expect(orders.size).toBeGreaterThan(3);
  });
});

describe('the rest', () => {
  it('isNextLetter', () => {
    expect(isNextLetter('мама', 0, 'м')).toBe(true);
    expect(isNextLetter('мама', 1, 'м')).toBe(false);
    expect(isNextLetter('мама', 3, 'а')).toBe(true);
    expect(isNextLetter('мама', 4, 'а')).toBe(false);
  });
  it('magnetColour', () => {
    expect(['а', 'к', 'ь', 'ї'].map(magnetColour)).toEqual(['m-red', 'm-blue', 'm-sign', 'm-red']);
  });
  it('speech', () => {
    expect(dictationSpeech('сова')).toBe('Склади слово: сова.');
    expect(dictationRepeat('сова')).toBe('Послухай ще раз: со, ва.');
    expect(dictationRepeat('кіт')).toBe('Послухай ще раз: кіт.');
  });
});

describe('the own lists and «Читай з літерою» give the dictation its words', () => {
  it('ownPools: all short own words, a picture or not', () => {
    const pools = ownPools({ words: [{ word: 'кіт', picture: '' }, { word: 'малина', picture: '🫐' }, { word: 'лото', picture: '🎲' }] });
    expect(pools.dictation.map((w) => w.word)).toEqual(['кіт', 'лото']);
  });

  it('letterSource: short words with the letter and a picture, widened until there are enough', () => {
    // with these letters only two of the picture words with «р» are short: the dictation widens on its own
    const learned = ['А', 'О', 'У', 'И', 'І', 'М', 'Н', 'В', 'Л', 'С'];
    const src = letterSource('Р', learned);
    expect(src.pictures.filter((w) => fitsDictation(w.word)).length).toBeLessThan(3);
    expect(src.dictation.length).toBeGreaterThanOrEqual(3);
    for (const w of src.dictation) {
      expect(w.word).toContain('р');
      expect(w.picture).toBeTruthy();
      expect(fitsDictation(w.word)).toBe(true);
    }
  });
});
