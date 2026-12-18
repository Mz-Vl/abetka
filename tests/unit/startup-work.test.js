import { describe, expect, it } from 'vitest';
import { numberUk } from '../../js/utils/plural.js';
import { ALPHABET_DATA, RAW_LETTERS_SHAPES } from '../../js/data/letters.js';
import { UKRAINIAN_ALPHABET_ORDER } from '../../js/data/alphabet.js';
import { wordSyllables } from '../../js/data/reading.js';

// What the app does at the start is kept small: on a slow phone every 0.1 s of work delays the first screen.
describe('less work at the start', () => {
  it('numberUk writes a number as toLocaleString(«uk-UA») does, without loading the locale data', () => {
    for (const n of [0, 7, 42, 999, 1000, 1234, 12345, 100000, 1234567]) expect(numberUk(n), String(n)).toBe(n.toLocaleString('uk-UA'));
  });

  it('a letter\'s geometry is built when it is first used, once; every letter is still there', () => {
    expect(Object.keys(ALPHABET_DATA)).toEqual(UKRAINIAN_ALPHABET_ORDER);
    expect(Object.keys(RAW_LETTERS_SHAPES)).toHaveLength(33);
    // not built yet at the import: a getter
    expect(typeof Object.getOwnPropertyDescriptor(ALPHABET_DATA, 'Ж').get).toBe('function');
    expect(typeof Object.getOwnPropertyDescriptor(RAW_LETTERS_SHAPES, 'Ж').get).toBe('function');
    const first = ALPHABET_DATA.Ж;
    expect(first.uppercase.scriptStrokes.length).toBeGreaterThan(0);
    // built once: the same object, kept as a plain value
    expect(ALPHABET_DATA.Ж).toBe(first);
    expect(Object.getOwnPropertyDescriptor(ALPHABET_DATA, 'Ж')).toMatchObject({ value: first, enumerable: true });
  });

  it('wordSyllables splits a word once, and the caller gets its own copy', () => {
    const a = wordSyllables('молоко');
    expect(a).toEqual(['мо', 'ло', 'ко']);
    a.push('x');
    expect(wordSyllables('молоко')).toEqual(['мо', 'ло', 'ко']);
  });
});
