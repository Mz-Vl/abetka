import { describe, expect, it } from 'vitest';
import { APOSTROPHE, addApostrophes, misplacedApostrophe, normalizeApostrophes } from '../../js/data/apostrophe.js';
import { buildWordItems, mergeContinuousStrokes } from '../../js/geometry/joins.js';

const fix = (w) => addApostrophes(w).word;
const ap = (w) => w.replaceAll("'", APOSTROPHE);

describe('addApostrophes', () => {
  it.each([
    // labial at the start, after a vowel or р
    ['мята', "м'ята"], ['пять', "п'ять"], ['бю', "б'ю"], ['сімя', "сім'я"], ['обєм', "об'єм"],
    ['кровю', "кров'ю"], ['вербя', "верб'я"], ['торфяний', "торф'яний"],
    // any consonant before ї
    ['зїв', "з'їв"], ['підїзд', "під'їзд"], ['пірї', "пір'ї"],
    // after a prefix
    ['відємний', "від'ємний"], ['розяснити', "роз'яснити"], ['зєднати', "з'єднати"], ['зявитися', "з'явитися"],
    // labial right after a prefix
    ['звязок', "зв'язок"], ['розвязати', "розв'язати"], ['змякшити', "зм'якшити"],
    // р at the end of a syllable: known stems and nouns in -гір’я, -вір’я, -зір’я
    ['піря', "пір'я"], ['Піря', "Пір'я"], ['пірячко', "пір'ячко"], ['бурян', "бур'ян"], ['курєр', "кур'єр"],
    ['карєра', "кар'єра"], ['Марян', "Мар'ян"], ['матірю', "матір'ю"], ['подвіря', "подвір'я"],
    ['подвірям', "подвір'ям"], ['довіря', "довір'я"], ['сузіря', "сузір'я"], ['міжгіря', "міжгір'я"],
  ])('%s → %s', (word, expected) => {
    expect(fix(word)).toBe(ap(expected));
  });

  it.each([
    'свято', 'цвях', 'тьмяний', 'мавпячий', 'морквяний', // labial after a consonant
    'бюро', 'пюре', 'зюйд', // loanwords
    'буря', 'Надя', 'зябра', // meaning-dependent or no apostrophe
    'моряк', 'ряд', 'рюкзак', 'горять', 'зоряний', 'звіря', 'звірятко', // soft р
    'вірю', 'вірять', 'повірю', 'перевірять', 'мірять', // verbs, not nouns in -вір’я
    'Київ', 'звір', 'безмежний', 'мама',
  ])('leaves «%s» as it is', (word) => {
    expect(addApostrophes(word)).toEqual({ word, added: [] });
  });

  it('keeps the case of the first letter', () => {
    expect(fix('МЯЧ'.charAt(0) + 'яч')).toBe(ap("М'яч"));
  });

  it('keeps an apostrophe typed by hand and does not add a second one', () => {
    expect(addApostrophes(ap("м'ята"))).toEqual({ word: ap("м'ята"), added: [] });
    expect(addApostrophes("пір'я")).toEqual({ word: ap("пір'я"), added: [] });
  });

  it('reports where the apostrophe was added', () => {
    expect(addApostrophes('сімя').added).toEqual([3]);
  });
});

describe('normalizeApostrophes', () => {
  it('turns every typed apostrophe into one character', () => {
    for (const c of ["'", 'ʼ', '`', '´', '‘', '’']) expect(normalizeApostrophes(`м${c}ята`)).toBe(ap("м'ята"));
  });
});

describe('misplacedApostrophe', () => {
  it.each([["м'ята", false], ["ма'ма", true], ["'мама", true], ["мам'", true], ["а'я", true]])('%s → %s', (w, bad) => {
    expect(misplacedApostrophe(ap(w))).toBe(bad);
  });
});

describe('apostrophe in the written word', () => {
  const word = ap("в'юн");
  const items = buildWordItems(word);
  const span = (pts) => [Math.min(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[0]))];

  it('is drawn as its own short stroke above the row', () => {
    const mark = items.filter((it) => it.ch === APOSTROPHE);
    expect(mark).toHaveLength(1);
    expect(mark[0].kind).toBe('letter');
    // y grows downward on screen: the whole stroke sits above the base line and the mid line
    const base = items.find((it) => it.kind === 'letter' && it.li === 0).pts;
    expect(Math.max(...mark[0].pts.map((p) => p[1]))).toBeLessThan(Math.max(...base.map((p) => p[1])));
  });

  it('is written after the letters, and the letters around it are not joined', () => {
    const last = items[items.length - 1];
    expect(last.ch).toBe(APOSTROPHE);
    expect(items.some((it) => it.kind === 'join' && it.li === 2)).toBe(false); // «в» → «ю»
    expect(items.some((it) => it.kind === 'join' && it.li === 3)).toBe(true); // «ю» → «н»
  });

  it('does not overlap the letters next to it', () => {
    const [ax0, ax1] = span(items.find((it) => it.ch === APOSTROPHE).pts);
    const [, vx1] = span(items.filter((it) => it.li === 0 && it.kind === 'letter').flatMap((it) => it.pts));
    const [yx0] = span(items.filter((it) => it.li === 2 && it.kind === 'letter').flatMap((it) => it.pts));
    expect(ax1).toBeGreaterThan(vx1 - 30); // close to «в» …
    expect(ax0).toBeGreaterThan(vx1 - 30);
    expect(ax0).toBeLessThan(yx0 + 30); // … and before «ю»
  });

  it('is a separate move when tracing', () => {
    const moves = mergeContinuousStrokes(items);
    expect(moves[moves.length - 1]).toMatchObject({ kind: 'letter', ch: APOSTROPHE });
  });
});
