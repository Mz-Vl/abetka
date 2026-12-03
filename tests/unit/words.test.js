import { describe, expect, it } from 'vitest';
import {
  MAX_SUGGESTED, WORD_BANK, normalizeTrainingWord, suggestWordsFor, syllablesFor, withCapitals, wordsForLetter,
} from '../../js/data/words.js';
import { buildWordItems } from '../../js/geometry/joins.js';
import { pluralUk } from '../../js/utils/plural.js';

const isCap = (w) => w[0] !== w[0].toLowerCase();
const LESSONS = [
  ['М', 'А', 'Н', 'О', 'У', 'И', 'І'],
  ['Н', 'А', 'О', 'У', 'І'],
  ['Л', 'И', 'С', 'А'],
  ['М', 'А'],
  ['Я', 'Ю', 'М', 'Л'],
  ['Б', 'Е', 'Р', 'К', 'О'],
];

describe('withCapitals', () => {
  it('capitalizes about 20% of the list, but at least one', () => {
    expect(withCapitals(['а', 'б', 'в', 'г', 'д', 'е', 'є', 'ж', 'з', 'и']).filter(isCap)).toHaveLength(2);
    expect(withCapitals(['ма', 'на', 'ну']).filter(isCap)).toHaveLength(1);
  });

  it('keeps the first item lowercase and is deterministic', () => {
    const list = ['ма', 'мо', 'ом', 'му', 'ми', 'мама', 'сом', 'сон'];
    expect(withCapitals(list)[0]).toBe('ма');
    expect(withCapitals(list)).toEqual(withCapitals(list));
  });

  it('counts names that already start with a capital', () => {
    expect(withCapitals(['ма', 'на', 'ну', 'мама', 'Ніна'])).toEqual(['ма', 'на', 'ну', 'мама', 'Ніна']);
  });

  it('leaves short lists alone', () => {
    expect(withCapitals(['ма', 'на'])).toEqual(['ма', 'на']);
  });
});

describe('syllablesFor', () => {
  it('mixes consonant-first and vowel-first syllables', () => {
    const s = syllablesFor(['Н', 'А', 'О', 'У', 'І']);
    expect(s).toEqual(expect.arrayContaining(['на', 'но', 'ну', 'ні', 'он', 'ін']));
    const vowelFirst = s.filter((x) => 'аоуіи'.includes(x[0]));
    expect(vowelFirst.length).toBeGreaterThan(0);
    expect(vowelFirst.length).toBeLessThan(s.length / 2);
  });

  it.each([['М', 'Я'], ['Б', 'Ю'], ['В', 'Є'], ['З', 'Ї'], ['Р', 'Я']])('skips «%s%s», which needs an apostrophe', (c, v) => {
    expect(syllablesFor([c, v])).not.toContain((c + v).toLowerCase());
  });
});

describe('suggestWordsFor', () => {
  it.each(LESSONS.map((l) => [l.join(''), l]))('%s: no duplicates (ignoring case), at most 8, some capitals', (_, letters) => {
    const list = suggestWordsFor(letters);
    const lower = list.map((w) => w.toLowerCase());
    expect(new Set(lower).size).toBe(list.length);
    expect(list.length).toBeLessThanOrEqual(MAX_SUGGESTED);
    expect(list.filter(isCap).length).toBeGreaterThanOrEqual(1);
    expect(list.filter(isCap).length).toBeLessThanOrEqual(Math.ceil(list.length * 0.3));
  });

  it('leaves room for real words, not only syllables', () => {
    const list = suggestWordsFor(LESSONS[0]);
    expect(list.some((w) => w.length > 2)).toBe(true);
  });

  it('skips words that are already in the lesson, ignoring case', () => {
    expect(suggestWordsFor(['М', 'А'], ['Мама', 'МА']).map((w) => w.toLowerCase())).not.toContain('мама');
  });
});

describe('wordsForLetter', () => {
  it.each(['А', 'М', 'Л', 'Ь', 'Г'])('finds words for «%s» regardless of case and keeps the first lowercase', (ch) => {
    const list = wordsForLetter(ch);
    expect(list.every((w) => w.toLowerCase().includes(ch.toLowerCase()))).toBe(true);
    expect(isCap(list[0])).toBe(false);
  });
});

describe('normalizeTrainingWord', () => {
  it.each([
    ['Оля', 'Оля'], ['МАМА', 'Мама'], ['мАмА', 'мама'],
  ])('%s → %s', (raw, word) => {
    expect(normalizeTrainingWord(raw)).toEqual({ ok: true, word, apostropheAdded: false });
  });

  it.each([
    ["м'ята", 'м’ята', false], ['мʼята', 'м’ята', false], ['мята', 'м’ята', true], ['МЯЧ', 'М’яч', true],
  ])('apostrophe: %s → %s (added: %s)', (raw, word, apostropheAdded) => {
    expect(normalizeTrainingWord(raw)).toEqual({ ok: true, word, apostropheAdded });
  });

  it('rejects an apostrophe in a wrong place', () => {
    expect(normalizeTrainingWord("ма'ма")).toMatchObject({ ok: false, msg: expect.stringContaining('Апостроф') });
  });

  it('does not count the apostrophe as a letter in the length limit', () => {
    expect(normalizeTrainingWord('пʼятдесятий').ok).toBe(true);
  });

  it('rejects a word that starts with a capital Ь', () => {
    expect(normalizeTrainingWord('Ьом').ok).toBe(false);
  });
});

describe('words with a capital letter', () => {
  const ink = (word) => buildWordItems(word).filter((i) => i.kind === 'letter' && i.li === 0).flatMap((i) => i.pts);
  const height = (pts) => Math.max(...pts.map((p) => p[1])) - Math.min(...pts.map((p) => p[1]));

  it('draws the first letter as a script capital, taller than the small one', () => {
    expect(height(ink('Мама'))).toBeGreaterThan(height(ink('мама')) * 1.3);
  });

  it('joins a capital to the next letter (М → а)', () => {
    expect(buildWordItems('Мама').some((i) => i.kind === 'join' && i.li === 1)).toBe(true);
  });

  it.each(['Г', 'Ґ', 'Р', 'Ф'])('writes the letter after capital «%s» separately', (cap) => {
    expect(buildWordItems(`${cap}ам`).some((i) => i.kind === 'join' && i.li === 1)).toBe(false);
  });

  it('every bank word can be built', () => {
    WORD_BANK.forEach((w) => expect(buildWordItems(w).length).toBeGreaterThan(0));
  });
});

describe('pluralUk', () => {
  it.each([[1, 'раз'], [2, 'рази'], [4, 'рази'], [5, 'разів'], [11, 'разів'], [12, 'разів'], [21, 'раз'], [22, 'рази'], [111, 'разів']])(
    '%i → %s', (n, form) => expect(pluralUk(n, ['раз', 'рази', 'разів'])).toBe(form),
  );
});

describe('join into a small «ф»', () => {
  it('reaches the left side of its oval, not its middle', () => {
    const items = buildWordItems('торф');
    const join = items.find((it) => it.kind === 'join' && it.ch === 'ф');
    const f = items.filter((it) => it.kind === 'letter' && it.ch === 'ф').flatMap((it) => it.pts);
    const fStart = items.find((it) => it.kind === 'letter' && it.ch === 'ф').pts[0];
    const end = join.pts[join.pts.length - 1];
    const left = Math.min(...f.map((p) => p[0]));
    expect(end[0]).toBeLessThan(fStart[0] - 15); // not at the start point in the middle
    expect(end[0] - left).toBeLessThan(25); // close to the left edge of the oval
  });
});
