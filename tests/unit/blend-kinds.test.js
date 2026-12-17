import { describe, expect, it } from 'vitest';
import {
  BLEND_KINDS, BLEND_KIND_NAME, FEW_OF_KIND, blendKindCount, MIX_KINDS, MIX_OTHERS, ONSETS, ROUND_SIZE, SYLLABLE_BLOCKLIST, STARTER_LETTERS,
  blendLists, clusterSyllables, hasBlendKind, makeBlendRound, makeSyllable, vcvSyllables,
} from '../../js/data/reading.js';
import { ownPools } from '../../js/data/own-reading.js';
import { letterSource } from '../../js/data/letter-reading.js';

/** A seeded random: the same sequence every run. */
const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const texts = (list) => list.map((s) => s.text);

describe('kinds of syllables', () => {
  it('a syllable knows its kind', () => {
    expect(['ма', 'ам', 'мак', 'ама', 'сто', 'ост', 'стра'].map((t) => makeSyllable(t).kind))
      .toEqual(['open', 'closed', 'cvc', 'vcv', 'cluster', 'cluster', 'cluster']);
  });

  it('«сто»: two consonants that start Ukrainian syllables, then a vowel — only of the given letters', () => {
    const list = texts(clusterSyllables(['С', 'Т', 'К', 'Р', 'А', 'О']));
    expect(list).toEqual(['ста', 'сто', 'ска', 'ско', 'тра', 'тро', 'кра', 'кро']);
    // «кт», «тс» do not start a syllable
    expect(list.some((t) => /^(кт|тс|рк)/u.test(t))).toBe(false);
    expect(ONSETS.every((o) => [...o].length === 2)).toBe(true);
    expect(clusterSyllables(['М', 'А'])).toEqual([]);
  });

  it('«ама»: a vowel, a consonant, a vowel — never starting with «и»', () => {
    const list = texts(vcvSyllables(['М', 'А', 'И', 'О']));
    expect(list).toContain('ама');
    expect(list).toContain('оми');
    expect(list.some((t) => t.startsWith('и'))).toBe(false);
    expect(list).toHaveLength(2 * 3);
    for (const t of list) expect(SYLLABLE_BLOCKLIST).not.toContain(t);
  });

  it('every kind has a name for the parent, with its example', () => {
    expect(Object.keys(BLEND_KIND_NAME)).toEqual(BLEND_KINDS);
    for (const k of MIX_KINDS) expect(BLEND_KIND_NAME[k]).toMatch(/\(\p{L}+/u);
  });
});

describe('a round of one kind', () => {
  const LETTERS = ['М', 'Н', 'С', 'Т', 'Р', 'А', 'О', 'У'];

  for (const kind of ['open', 'closed', 'cvc', 'vcv', 'cluster']) {
    it(`«${kind}»: all ${ROUND_SIZE} of it, from the letters, no syllable twice in a row`, () => {
      for (let seed = 1; seed <= 20; seed++) {
        const round = makeBlendRound(LETTERS, seeded(seed), null, null, kind);
        expect(round).toHaveLength(ROUND_SIZE);
        expect(round.every((s) => s.kind === kind)).toBe(true);
        const allowed = new Set(LETTERS.map((c) => c.toLowerCase()));
        for (const s of round) expect([...s.text].every((c) => allowed.has(c)), s.text).toBe(true);
        for (let i = 1; i < round.length; i++) expect(round[i].text).not.toBe(round[i - 1].text);
      }
    });
  }

  it('a kind the letters do not make: a mixed round', () => {
    expect(hasBlendKind(['М', 'А'], 'cluster')).toBe(false);
    expect(hasBlendKind(['М', 'А'], 'vcv')).toBe(true);
    expect(hasBlendKind(['М', 'А'], 'mix')).toBe(true);
    const round = makeBlendRound(['М', 'А'], seeded(1), null, null, 'cluster');
    expect(round.map((s) => s.kind)).toEqual(makeBlendRound(['М', 'А'], seeded(1)).map((s) => s.kind));
  });

  it('the mix: open ones first, then one of each other kind — «ам» always, at most MIX_OTHERS', () => {
    const seen = new Set();
    for (let seed = 1; seed <= 40; seed++) {
      // seeds far apart: the first number of a small seed is always close to 0
      const kinds = makeBlendRound(LETTERS, seeded(seed * 104729)).map((s) => s.kind);
      expect(kinds).toHaveLength(ROUND_SIZE);
      expect(kinds.slice(0, ROUND_SIZE - MIX_OTHERS).every((k) => k === 'open')).toBe(true);
      const rest = kinds.slice(ROUND_SIZE - MIX_OTHERS);
      expect(rest[0]).toBe('closed');
      expect(rest).toEqual(MIX_KINDS.filter((k) => rest.includes(k)));
      seen.add(rest.join());
    }
    // the kinds left out change from round to round
    expect(seen.size).toBe(3);
  });

  it('fewer kinds than MIX_OTHERS: the open ones fill the round', () => {
    // the starter letters make no «сто»
    expect(blendLists(STARTER_LETTERS).cluster).toEqual([]);
    expect(makeBlendRound(['М', 'А'], seeded(2)).map((s) => s.kind)).toEqual(['open', 'open', 'closed', 'cvc', 'vcv']);
  });

  it('own syllables: the round of the kind, or all of them when none is of it', () => {
    const own = { own: true, ...ownPools({ syllables: ['ма', 'мо', 'ам', 'сто', 'кра'] }) };
    expect(hasBlendKind(own, 'cluster')).toBe(true);
    expect(hasBlendKind(own, 'vcv')).toBe(false);
    // only two of the kind: they take every other place, the other own syllables fill the rest
    const round = texts(makeBlendRound(own, seeded(3), null, null, 'cluster'));
    expect(round).toHaveLength(5);
    for (const i of [0, 2, 4]) expect(['сто', 'кра'], round.join(' ')).toContain(round[i]);
    for (const i of [1, 3]) expect(['ма', 'мо', 'ам'], round.join(' ')).toContain(round[i]);
    expect(new Set(texts(makeBlendRound(own, seeded(3), null, null, 'vcv')))).toEqual(new Set(['ма', 'мо', 'ам', 'сто', 'кра']));
  });

  it('a kind the letters make only once or twice: it takes turns with the open ones, never twice in a row', () => {
    expect(blendKindCount(['Л', 'О', 'Я'], 'soft')).toBe(1);
    expect(FEW_OF_KIND).toBe(2);
    for (let seed = 1; seed <= 20; seed++) {
      expect(texts(makeBlendRound(['Л', 'О', 'Я'], seeded(seed), null, null, 'soft'))).toEqual(['ля', 'ло', 'ля', 'ло', 'ля']);
      const two = texts(makeBlendRound(['Л', 'Н', 'А', 'О', 'Я'], seeded(seed), null, null, 'soft'));
      expect(two).toHaveLength(5);
      for (const i of [0, 2, 4]) expect(['ля', 'ня'], two.join(' ')).toContain(two[i]);
      for (const i of [1, 3]) expect(['ла', 'ло', 'на', 'но'], two.join(' ')).toContain(two[i]);
      // both soft ones are read
      expect(new Set(two.filter((t) => t.endsWith('я'))).size, two.join(' ')).toBe(2);
      for (let i = 1; i < 5; i++) expect(two[i], two.join(' ')).not.toBe(two[i - 1]);
    }
    // three or more: a round of the kind only, as before
    expect(blendKindCount(['Л', 'Н', 'Т', 'А', 'Я', 'Ю'], 'soft')).toBeGreaterThan(FEW_OF_KIND);
    expect(makeBlendRound(['Л', 'Н', 'Т', 'А', 'Я', 'Ю'], seeded(5), null, null, 'soft').every((s) => s.kind === 'soft')).toBe(true);
  });

  it('one letter («Читай з літерою»): the round of the kind with that letter', () => {
    const src = letterSource('Р', ['А', 'О', 'У', 'И', 'І', 'М', 'Н', 'С', 'Т', 'К']);
    expect(hasBlendKind(src, 'cluster')).toBe(true);
    const round = makeBlendRound(src, seeded(4), null, null, 'cluster');
    expect(round.every((s) => s.kind === 'cluster' && s.text.includes('р'))).toBe(true);
  });
});
