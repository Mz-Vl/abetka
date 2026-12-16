import { describe, expect, it } from 'vitest';
import {
  SENTENCES, SENTENCE_MIN, SENTENCE_ROUND_SIZE, SENTENCE_STARTER_LETTERS, makeSentenceRound, readableSentences,
  sentenceLetters, sentenceLettersFor, sentenceWords,
} from '../../js/data/sentences.js';
import { letterSource } from '../../js/data/letter-reading.js';
import { UKRAINIAN_ALPHABET_ORDER } from '../../js/data/alphabet.js';
import { SYLLABLE_BLOCKLIST, randomPick } from '../../js/data/reading.js';

/** A seeded random: the same sequence every run. */
const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const PICTURE = /\p{Extended_Pictographic}/u;

describe('sentences to read', () => {
  it('each is a short sentence with a picture: a capital letter, 2–5 words, a full stop or «!» at the end', () => {
    const texts = new Set();
    for (const { text, picture } of SENTENCES) {
      expect(text, text).toMatch(/^[А-ЯҐЄІЇ]/u);
      expect(text, text).toMatch(/[.!]$/u);
      const words = sentenceWords(text);
      expect(words.length, text).toBeGreaterThanOrEqual(2);
      expect(words.length, text).toBeLessThanOrEqual(5);
      for (const w of words) expect(w.text, text).toMatch(/^[а-яґєіїА-ЯҐЄІЇ’]+$/u);
      expect(PICTURE.test(picture), text).toBe(true);
      expect(texts.has(text), text).toBe(false);
      texts.add(text);
      for (const bad of SYLLABLE_BLOCKLIST) expect(words.map((w) => w.say), text).not.toContain(bad);
    }
  });

  it(`there are enough to read with NUSH stages 1–2 (the fallback) and with every letter learned`, () => {
    expect(readableSentences(SENTENCE_STARTER_LETTERS).length).toBeGreaterThanOrEqual(15);
    expect(readableSentences(UKRAINIAN_ALPHABET_ORDER)).toHaveLength(SENTENCES.length);
  });

  it('the words of a sentence: as written, to be said (small), and the punctuation after them', () => {
    expect(sentenceWords('Кіт на килимі.')).toEqual([
      { text: 'Кіт', say: 'кіт', tail: '' },
      { text: 'на', say: 'на', tail: '' },
      { text: 'килимі', say: 'килимі', tail: '.' },
    ]);
    expect(sentenceWords('Ось ракета!').at(-1)).toEqual({ text: 'ракета', say: 'ракета', tail: '!' });
    expect(sentenceLetters('Ось ракета!').join('')).toBe('осьракета');
  });

  it('only sentences of the given letters are read, shorter first', () => {
    const list = readableSentences(['К', 'І', 'Т', 'Н', 'А', 'И', 'Л', 'М']);
    expect(list.map((s) => s.text)).toEqual(['Кіт на килимі.']);
    const all = readableSentences(SENTENCE_STARTER_LETTERS).map((s) => sentenceLetters(s.text).length);
    expect(all).toEqual(all.slice().sort((a, b) => a - b));
  });

  it(`while the learned letters make fewer than ${SENTENCE_MIN}, the letters of NUSH stages 1–2 are read`, () => {
    expect(sentenceLettersFor(['А', 'М'])).toEqual({ letters: SENTENCE_STARTER_LETTERS, fallback: true });
    expect(sentenceLettersFor(SENTENCE_STARTER_LETTERS).fallback).toBe(false);
  });

  it(`a round: ${SENTENCE_ROUND_SIZE} different sentences, shorter first, not the last one of the round before`, () => {
    const rnd = seeded(3);
    const round = makeSentenceRound(SENTENCE_STARTER_LETTERS, rnd, null, randomPick(rnd));
    expect(round).toHaveLength(SENTENCE_ROUND_SIZE);
    expect(new Set(round.map((s) => s.text)).size).toBe(SENTENCE_ROUND_SIZE);
    const lens = round.map((s) => sentenceLetters(s.text).length);
    expect(lens).toEqual(lens.slice().sort((a, b) => a - b));
    // of four, three are picked: never the one to avoid
    const four = { sentences: SENTENCES.slice(0, 4) };
    for (let i = 0; i < 10; i++) {
      const next = makeSentenceRound(four, rnd, SENTENCES[0].text, randomPick(rnd));
      expect(next.map((s) => s.text)).not.toContain(SENTENCES[0].text);
    }
    // from a source of its own sentences (one letter)
    const own = makeSentenceRound({ sentences: SENTENCES.slice(0, 2) }, rnd, null, randomPick(rnd));
    expect(own).toHaveLength(2);
  });

  it('with one letter: sentences with it, those of the learned letters first', () => {
    const learned = ['А', 'О', 'У', 'И', 'І', 'М', 'Н', 'В', 'Л', 'С', 'К', 'П', 'Р', 'Т', 'Е'];
    const s = letterSource('С', learned).sentences;
    expect(s.length).toBeGreaterThanOrEqual(3);
    const set = new Set(learned.map((c) => c.toLowerCase()));
    for (const x of s) {
      expect(sentenceLetters(x.text), x.text).toContain('с');
      expect(sentenceLetters(x.text).every((c) => set.has(c)), x.text).toBe(true);
    }
    // a letter of no sentence: none
    expect(letterSource('Ґ', learned).sentences.every((x) => sentenceLetters(x.text).includes('ґ'))).toBe(true);
  });
});
