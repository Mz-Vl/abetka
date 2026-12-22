import { describe, expect, it } from 'vitest';
import {
  SIMILAR_FIND_TILES, SIMILAR_PAIRS, allPairs, findTiles, gapIn, gapText, makeSimilarRound, ownPair, pairLabel, parseOwnPairs,
  similarQuestion, similarRight, similarRoundDone, similarWrong,
} from '../../js/data/similar.js';
import { UKRAINIAN_ALPHABET_ORDER as ABC } from '../../js/data/alphabet.js';

/** Seeded numbers, so a round is the same every run. */
const seeded = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

describe('«Схожі літери»: the pairs', () => {
  it('и/н first; every pair two different letters with a tip each and words that have them', () => {
    expect(SIMILAR_PAIRS[0].letters).toEqual(['И', 'Н']);
    const ids = new Set();
    for (const p of SIMILAR_PAIRS) {
      expect(p.letters).toHaveLength(2);
      expect(p.letters[0]).not.toBe(p.letters[1]);
      p.letters.forEach((l) => expect(ABC).toContain(l));
      p.letters.forEach((l) => expect(p.tips[l]).toMatch(/\S{3}/));
      expect(ids.has(p.id)).toBe(false);
      ids.add(p.id);
      for (const w of p.words) expect(p.letters.some((l) => w.includes(l.toLowerCase())), `${p.id}: ${w}`).toBe(true);
      // a gap task for each letter
      p.letters.forEach((l) => expect(p.words.some((w) => w.includes(l.toLowerCase())), `${p.id}: ${l}`).toBe(true));
    }
    expect(pairLabel(SIMILAR_PAIRS[0])).toBe('и · н');
  });

  it('a tip never names the letter it is the tip of', () => {
    for (const p of SIMILAR_PAIRS) for (const l of p.letters) expect(p.tips[l].toLowerCase()).not.toMatch(new RegExp(`(^|\\s)${l.toLowerCase()}(\\s|$)`));
  });

  it('own pairs: two different letters, by commas; the rest is told back; a built-in one is not added twice', () => {
    expect(parseOwnPairs('вд, Т Ш; аа, абв, 1х, д-в')).toEqual({ pairs: ['вд', 'тш', 'дв'], skipped: ['аа', 'абв', '1х'] });
    expect(parseOwnPairs('')).toEqual({ pairs: [], skipped: [] });
    const all = allPairs(['вд', 'ни', 'ин']);
    expect(all.length).toBe(SIMILAR_PAIRS.length + 1);
    expect(all.at(-1)).toMatchObject({ id: 'вд', letters: ['В', 'Д'], own: true });
    expect(all.at(-1).words.every((w) => /[вд]/.test(w))).toBe(true);
    expect(ownPair('Н', 'И')).toMatchObject({ id: 'ин', own: true });
  });
});

describe('«Схожі літери»: a round', () => {
  it('10 tasks: 3 printed, 2 script, 2 heard, a gap for each letter, the table last; both letters as often', () => {
    const pair = SIMILAR_PAIRS[0];
    for (let s = 1; s < 30; s++) {
      const round = makeSimilarRound(pair, seeded(s));
      const kinds = round.map((t) => t.kind);
      expect(kinds.filter((k) => k === 'print')).toHaveLength(3);
      expect(kinds.filter((k) => k === 'script')).toHaveLength(2);
      expect(kinds.filter((k) => k === 'hear')).toHaveLength(2);
      expect(kinds.filter((k) => k === 'gap')).toHaveLength(2);
      expect(kinds.at(-1)).toBe('find');
      const first = round.slice(0, -1);
      const nI = first.filter((t) => t.letter === 'И').length;
      expect(Math.abs(nI - (first.length - nI))).toBeLessThanOrEqual(1);
      // never three of the same letter in a row
      first.forEach((t, i) => { if (i >= 2) expect(t.letter === first[i - 1].letter && t.letter === first[i - 2].letter).toBe(false); });
      for (const t of round.filter((x) => x.kind === 'gap')) expect([...t.word][t.at].toUpperCase()).toBe(t.letter);
    }
  });

  it('the table: 12 tiles, half of each letter, printed and script, capitals and small ones', () => {
    const tiles = findTiles(SIMILAR_PAIRS.find((p) => p.id === 'бд'), seeded(3));
    expect(tiles).toHaveLength(SIMILAR_FIND_TILES);
    expect(tiles.filter((t) => t.letter === 'Б')).toHaveLength(6);
    for (const form of ['print', 'script']) for (const c of ['upper', 'lower']) expect(tiles.some((t) => t.form === form && t.caseKey === c)).toBe(true);
  });

  it('a word with its gap', () => {
    const g = gapIn('диня', { letters: ['Н'] });
    expect(g).toEqual({ word: 'диня', at: 2, letter: 'Н' });
    expect(gapText(g)).toBe('ди_я');
    expect(gapIn('сад', { letters: ['Н'] })).toBeNull();
  });
});

describe('«Схожі літери»: the words', () => {
  const pair = SIMILAR_PAIRS[0];
  it('the question never names the letter shown; heard — it is said', () => {
    expect(similarQuestion({ kind: 'print', letter: 'И' }).speech).toBe('Яка це буква?');
    expect(similarQuestion({ kind: 'script', letter: 'Н' }).text).toBe('Яка це писана буква?');
    expect(similarQuestion({ kind: 'hear', letter: 'Н' }).speech).toBe('Покажи букву Ен.');
    expect(similarQuestion({ kind: 'gap', letter: 'И' }).text).toBe('Якої букви не вистачає?');
    expect(similarQuestion({ kind: 'find', letter: 'И' }).text).toBe('Знайди всі И');
  });

  it('wrong: both letters told apart, the same words whichever is on the screen', () => {
    const a = similarWrong({ kind: 'print', letter: 'И', caseKey: 'lower' }, pair);
    const b = similarWrong({ kind: 'print', letter: 'Н', caseKey: 'lower' }, pair);
    expect(a).toEqual(b);
    expect(a.text).toBe('Ні. Порівняй: у «и» риска йде навскіс угору, як гірка, а у «н» риска рівна посередині, як сходинка.');
    expect(similarWrong({ kind: 'hear', letter: 'Н' }, pair).speech).toBe('Ні. Послухай ще раз: букву Ен.');
  });

  it('right and the end of the round', () => {
    expect(similarRight({ kind: 'print', letter: 'Н', caseKey: 'upper' }, pair).text).toBe('Так! Це «Н»: риска рівна посередині, як сходинка ⭐');
    expect(similarRight({ kind: 'gap', letter: 'Н', word: 'ніс' }, pair).text).toBe('Так! «ніс» ⭐');
    expect(similarRoundDone(10, 10, pair).text).toContain('«и» і «н» ти не сплутаєш');
    expect(similarRoundDone(7, 10, pair).text).toBe('Готово! З першого разу — 7 з 10 ⭐');
  });
});
