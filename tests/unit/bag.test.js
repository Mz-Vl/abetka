import { describe, expect, it } from 'vitest';
import { FAVOR_SHARE, drawFavored, drawFromBag, hasSound } from '../../js/data/bag.js';
import { ROUND_SIZE, blendSyllables, makeBlendRound, makeLadderRound, randomPick } from '../../js/data/reading.js';

/** A seeded random: the same sequence every run. */
const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

describe('the reading bag: every item comes out once before any comes back', () => {
  const keys = 'abcdefghij'.split('');

  it('each pass draws every key exactly once', () => {
    const rnd = seeded(5);
    let seen = [];
    const drawn = [];
    for (let r = 0; r < 10; r++) { // 10 rounds of 3 = 3 passes over 10 keys
      const out = drawFromBag(keys, seen, 3, rnd);
      expect(new Set(out.picked).size).toBe(3);
      drawn.push(...out.picked);
      seen = out.seen;
    }
    // the first pass: the first 10 keys drawn are all different
    expect(new Set(drawn.slice(0, 10)).size).toBe(10);
  });

  it('nothing comes back in the very next round, also across the end of a pass', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const rnd = seeded(seed);
      let seen = [];
      let prev = [];
      for (let r = 0; r < 40; r++) {
        const { picked, seen: next } = drawFromBag(keys, seen, 3, rnd);
        for (const k of picked) expect(prev).not.toContain(k);
        prev = picked;
        seen = next;
      }
    }
  });

  it('between two showings of a key there is always a whole round of others, and on average a whole pass', () => {
    const rnd = seeded(11);
    let seen = [];
    const order = [];
    for (let r = 0; r < 60; r++) {
      const out = drawFromBag(keys, seen, 3, rnd);
      order.push(...out.picked);
      seen = out.seen;
    }
    const gaps = [];
    for (const k of keys) {
      const at = order.flatMap((x, i) => (x === k ? [i] : []));
      for (let i = 1; i < at.length; i++) gaps.push(at[i] - at[i - 1]);
    }
    expect(Math.min(...gaps)).toBeGreaterThan(3);
    expect(gaps.reduce((a, g) => a + g, 0) / gaps.length).toBeGreaterThanOrEqual(keys.length - 0.5);
  });

  it('keeps what was seen of other keys (another letter set), and forgets keys seen twice', () => {
    const { seen } = drawFromBag(['a', 'b', 'c', 'd'], ['x', 'y', 'a'], 2, seeded(2));
    expect(seen).toEqual(expect.arrayContaining(['x', 'y', 'a']));
    expect(seen).toHaveLength(5);
    expect(new Set(seen).size).toBe(seen.length);
    // all four drawn: a new pass starts, «x», «y» stay
    const second = drawFromBag(['a', 'b', 'c', 'd'], seen, 3, seeded(2));
    expect(second.seen).toEqual(expect.arrayContaining(['x', 'y']));
    expect(second.seen.filter((k) => !['x', 'y'].includes(k))).toEqual(second.picked);
  });

  it('fewer keys than asked: all of them; the avoided key is left out when another can be drawn', () => {
    expect(drawFromBag(['a', 'b'], [], 3, seeded(1)).picked.sort()).toEqual(['a', 'b']);
    for (let seed = 1; seed <= 30; seed++) expect(drawFromBag(keys, [], 3, seeded(seed), 'a').picked).not.toContain('a');
    expect(drawFromBag(['a'], [], 1, seeded(1), 'a').picked).toEqual(['a']);
  });

  it('the rounds take a picker: a ladder round is the words the picker gives, shorter first', () => {
    const letters = ['м', 'а', 'л', 'и', 'о', 'с', 'к', 'т', 'н', 'і', 'р'];
    const round = makeLadderRound(letters, seeded(1), null, (items) => items.filter((w) => ['молоко', 'сом', 'мама'].includes(w.word)));
    expect(round.map((w) => w.word)).toEqual(['сом', 'мама', 'молоко']);
    // the plain picker: random, without the avoided word
    for (let seed = 1; seed <= 20; seed++) {
      const items = [{ word: 'a' }, { word: 'b' }, { word: 'c' }, { word: 'd' }];
      expect(randomPick(seeded(seed))(items, 3, 'a').map((w) => w.word)).not.toContain('a');
    }
  });

  it('with the bag, a syllable round mixes long and short consonants (long ones still first)', () => {
    const letters = ['м', 'н', 'л', 'с', 'а', 'о', 'у', 'т', 'к', 'п'];
    const all = blendSyllables(letters);
    let seen = [];
    const pick = (items, n, avoid) => {
      const out = drawFromBag(items.map((s) => s.text), seen, n, seeded(seen.length + 3), avoid);
      seen = out.seen;
      return out.picked.map((t) => items.find((s) => s.text === t));
    };
    const shown = new Set();
    const perRound = makeBlendRound(letters, seeded(1)).filter((s) => s.kind === 'open').length;
    for (let r = 0; r < Math.ceil(all.length / perRound); r++) {
      const round = makeBlendRound(letters, seeded(r + 1), null, pick);
      expect(round).toHaveLength(ROUND_SIZE);
      const kinds = round.filter((s) => s.kind === 'open').map((s) => s.long);
      expect(kinds).toEqual([...kinds].sort((a, b) => b - a)); // long first
      round.filter((s) => s.kind === 'open').forEach((s) => shown.add(s.text));
    }
    // one pass shows every syllable, the short ones too
    expect(shown.size).toBe(all.length);
    // without the bag: only the long ones while there are enough
    expect(makeBlendRound(letters, seeded(1)).filter((s) => s.kind === 'open').every((s) => s.long)).toBe(true);
  });
});

describe('the child\'s sounds in reading: about half of a round has them', () => {
  const words = ['шапка', 'мама', 'каша', 'сок', 'тато', 'миша', 'кіт', 'ліс'];
  const isFav = (w) => hasSound(w, ['ш']);
  // the bag, simplified: the first k of the list
  const first = (list, k) => list.slice(0, k);

  it('a sound in a text, any case', () => {
    expect(hasSound('Шапка', ['ш'])).toBe(true);
    expect(hasSound('мама', ['ш', 'л'])).toBe(false);
    expect(hasSound('ліс', ['ш', 'л'])).toBe(true);
  });

  it('a round of 4: two with the sound, two without, all different', () => {
    for (let seed = 1; seed < 20; seed++) {
      const round = drawFavored(words, 4, isFav, first, seeded(seed));
      expect(round.filter(isFav)).toHaveLength(Math.ceil(4 * FAVOR_SHARE));
      expect(new Set(round).size).toBe(4);
    }
  });

  it('a round of 5 with only one such word: it and four others; too few others — the rest with the sound', () => {
    const one = ['шапка', 'мама', 'сок', 'тато', 'кіт', 'ліс'];
    expect(drawFavored(one, 5, isFav, first, seeded(3)).filter(isFav)).toEqual(['шапка']);
    const many = ['шапка', 'каша', 'миша', 'шия', 'мама'];
    const round = drawFavored(many, 4, isFav, first, seeded(3));
    expect(round).toHaveLength(4);
    expect(round).toContain('мама');
  });

  it('none with the sound, or all of them: drawn as usual', () => {
    const plain = ['мама', 'сок', 'тато'];
    expect(drawFavored(plain, 2, isFav, first, seeded(1))).toEqual(['мама', 'сок']);
    expect(drawFavored(['шия', 'каша'], 2, isFav, first, seeded(1))).toEqual(['шия', 'каша']);
  });

  it('one item: with the sound about half of the time', () => {
    const rnd = seeded(11);
    let fav = 0;
    for (let i = 0; i < 400; i++) if (isFav(drawFavored(words, 1, isFav, first, rnd)[0])) fav += 1;
    expect(fav).toBeGreaterThan(140);
    expect(fav).toBeLessThan(260);
  });

  it('syllables: a round from М, А, Ш, О, Л, С has the sound in about half of it', async () => {
    const { ReadingBag } = await import('../../js/state/reading-bag.js');
    ReadingBag.reset();
    ReadingBag.favor(['ш']);
    const rnd = seeded(7);
    const pick = ReadingBag.picker('blend', (it) => it.text, rnd);
    let withSound = 0;
    for (let r = 0; r < 20; r++) withSound += makeBlendRound(['М', 'А', 'Ш', 'О', 'Л', 'С'], rnd, null, pick, 'open').filter((s) => s.text.includes('ш')).length;
    // of the 8 open syllables two have «ш» (ша, шо): by chance a quarter of a round; favoured — both, every round
    expect(withSound).toBe(20 * 2);
    expect(ROUND_SIZE).toBe(5);
    ReadingBag.favor([]);
    expect(ReadingBag.favored()).toEqual([]);
  });
});
