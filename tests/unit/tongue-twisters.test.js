import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NUSH_LETTER_GROUPS, UKRAINIAN_ALPHABET_ORDER } from '../../js/data/alphabet.js';
import {
  TONGUE_TWISTERS, TWISTERS, TWISTER_LETTERS, lineSpeech, markLetter, nextTwister, openRhymeOf, rhymesOf, twisterOf,
  wholeSpeech,
} from '../../js/data/tongue-twisters.js';
import { TongueProgress } from '../../js/state/tongue-progress.js';

describe('чистомовки: the rhymes', () => {
  it('a group a letter, at least 5 rhymes each, 2–3 lines and a picture each', () => {
    const letters = TONGUE_TWISTERS.map((g) => g.letter);
    expect(new Set(letters).size).toBe(letters.length);
    expect(letters.length).toBeGreaterThanOrEqual(18);
    for (const g of TONGUE_TWISTERS) {
      expect(UKRAINIAN_ALPHABET_ORDER).toContain(g.letter);
      expect(g.rhymes.length, g.letter).toBeGreaterThanOrEqual(5);
      for (const t of g.rhymes) {
        expect(t.lines.length, g.letter).toBeGreaterThanOrEqual(2);
        expect(t.lines.length, g.letter).toBeLessThanOrEqual(3);
        expect(t.picture.length).toBeGreaterThan(0);
      }
    }
  });

  it('no line is said twice, and no two rhymes of a letter end with the same word', () => {
    const all = TWISTERS.flatMap((t) => t.lines);
    expect(new Set(all).size).toBe(all.length);
    for (const letter of TWISTER_LETTERS) {
      const ends = rhymesOf(letter).flatMap((t) => t.lines.map((l) => l.replace(/[.!?]$/, '').split(' ').at(-1).toLowerCase()));
      expect(new Set(ends).size, letter).toBe(ends.length);
    }
  });

  it('every line: a chant of three same syllables with the sound, a dash, a rhyme with a stop at the end', () => {
    for (const t of TWISTERS) {
      for (const line of t.lines) {
        const m = /^([А-ЯҐЄІЇ][а-яґєіїь’]+)-([а-яґєіїь’]+)-([а-яґєіїь’]+) — [^—]+[.!?]$/.exec(line);
        expect(m, line).not.toBeNull();
        const [, a, b, c] = m;
        expect(a.toLowerCase(), line).toBe(b);
        expect(b, line).toBe(c);
        // «Ма-ма-ма» or «Ам-ам-ам»: the syllable has the sound of the rhyme
        expect(b, line).toContain(t.letter.toLowerCase());
        // a word does not start with «и»
        expect(a[0], line).not.toBe('И');
        // the rhyme ends with the sound of the chant («Ма-ма-ма — … зима»)
        const lastWord = line.replace(/[.!?]$/, '').split(' ').at(-1);
        expect(lastWord.endsWith(b), line).toBe(true);
      }
    }
  });

  it('in the order the letters are learned (NUSH), each letter’s rhymes numbered in a row', () => {
    const order = NUSH_LETTER_GROUPS.flatMap((g) => g.letters);
    const idx = TWISTER_LETTERS.map((l) => order.indexOf(l));
    expect(idx.every((v) => v >= 0)).toBe(true);
    expect(idx).toEqual([...idx].sort((x, y) => x - y));
    expect(TWISTERS[0]).toMatchObject({ id: 'М1', letter: 'М', n: 1, count: 5 });
    expect(TWISTERS.map((t) => t.letter)).toEqual(TWISTER_LETTERS.flatMap((l) => rhymesOf(l).map(() => l)));
    for (const l of TWISTER_LETTERS) {
      const rs = rhymesOf(l);
      expect(rs.map((t) => t.n)).toEqual(rs.map((_, i) => i + 1));
      expect(rs.map((t) => t.id)).toEqual(rs.map((_, i) => `${l}${i + 1}`));
      expect(rs.every((t) => t.count === rs.length)).toBe(true);
    }
    expect(TWISTERS).toHaveLength(TONGUE_TWISTERS.reduce((n, g) => n + g.rhymes.length, 0));
  });

  it('found by the id or by the letter (its first rhyme), in any case; none for a vowel', () => {
    expect(twisterOf('г').id).toBe('Г1');
    expect(twisterOf('Г').lines[0]).toBe('Га-га-га — мама в нас дорога.');
    expect(twisterOf('г3').id).toBe('Г3');
    expect(twisterOf('Г3').lines[0]).toBe('Іг-іг-іг — випав білий сніг.');
    expect(twisterOf('Г9')).toBeNull();
    expect(twisterOf('А')).toBeNull();
    expect(twisterOf(undefined)).toBeNull();
    expect(rhymesOf('р').map((t) => t.id)).toEqual(['Р1', 'Р2', 'Р3', 'Р4', 'Р5']);
    expect(rhymesOf('А')).toEqual([]);
  });

  it('a letter opens on its first rhyme not done yet, or on the first one when all are done', () => {
    expect(openRhymeOf('Р').id).toBe('Р1');
    expect(openRhymeOf('р', (id) => ['Р1', 'Р2'].includes(id)).id).toBe('Р3');
    expect(openRhymeOf('Р', (id) => id !== 'Р4').id).toBe('Р4');
    expect(openRhymeOf('Р', () => true).id).toBe('Р1');
    expect(openRhymeOf('А')).toBeNull();
  });
});

describe('чистомовки: what is said and shown', () => {
  it('the chant is said syllable by syllable; «з-за» stays one word', () => {
    expect(lineSpeech('Ма-ма-ма — в нас іде зима.')).toBe('Ма, ма, ма — в нас іде зима.');
    expect(lineSpeech('Ри-ри-ри — сонце з-за гори.')).toBe('Ри, ри, ри — сонце з-за гори.');
    expect(wholeSpeech({ lines: ['Ма-ма-ма — зима.', 'Му-му-му — кому?'] })).toBe('Ма, ма, ма — зима. Му, му, му — кому?');
  });

  it('the sound of the rhyme is marked, capital and small', () => {
    expect(markLetter('Ма-ма — зима.', 'М')).toEqual([
      { text: 'М', mark: true }, { text: 'а-', mark: false }, { text: 'м', mark: true }, { text: 'а — зи', mark: false },
      { text: 'м', mark: true }, { text: 'а.', mark: false },
    ]);
    const parts = markLetter('Ри-ри-ри — сонце з-за гори.', 'р');
    expect(parts.filter((p) => p.mark).map((p) => p.text).join('')).toBe('Ррр' + 'р');
    expect(parts.map((p) => p.text).join('')).toBe('Ри-ри-ри — сонце з-за гори.');
  });
});

describe('чистомовки: what comes next', () => {
  const ids = TWISTERS.map((t) => t.id);

  it('the next one in order — the same letter first — skipping the ones done; round again; none when all are done', () => {
    expect(nextTwister('М1').id).toBe('М2');
    expect(nextTwister('М5').id).toBe('М1');
    expect(nextTwister('М5', (id) => id.startsWith('М')).id).toBe(rhymesOf(TWISTER_LETTERS[1])[0].id);
    expect(nextTwister(null).id).toBe(ids[0]);
    const last = TWISTERS.at(-1);
    expect(nextTwister(last.id).id).toBe(`${last.letter}1`);
    expect(nextTwister(last.id, (id) => id.startsWith(last.letter)).id).toBe(ids[0]);
    // the sound is said to the end first: from the last one back to the ones left
    expect(nextTwister('М5', (id) => id !== 'М1' && id !== 'Н1').id).toBe('М1');
    expect(nextTwister('М3', (id) => id === 'М4' || id === 'М5').id).toBe('М1');
    const done = new Set(['М2', 'М3']);
    expect(nextTwister('М1', (id) => done.has(id)).id).toBe('М4');
    // the one open now is checked last
    expect(nextTwister('М1', (id) => id !== 'М1').id).toBe('М1');
    expect(nextTwister('М1', () => true)).toBeNull();
  });
});

describe('чистомовки: progress', () => {
  beforeEach(() => TongueProgress.reset());

  it('counts each rhyme said to the end', () => {
    expect(TongueProgress.count()).toBe(0);
    TongueProgress.finish('М1');
    TongueProgress.finish('М1');
    TongueProgress.finish('Р3');
    expect(TongueProgress.times('М1')).toBe(2);
    expect(TongueProgress.isDone('Р3')).toBe(true);
    expect(TongueProgress.isDone('Р1')).toBe(false);
    expect(TongueProgress.count()).toBe(2);
    TongueProgress.reset();
    expect(TongueProgress.count()).toBe(0);
  });
});

describe('чистомовки: progress saved before there were five rhymes a letter', () => {
  it('a key with the letter alone is the letter’s first rhyme', async () => {
    const store = new Map();
    vi.stubGlobal('localStorage', { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) });
    vi.resetModules();
    localStorage.setItem('abetka-tongue-v1', JSON.stringify({ done: { М: 2, М1: 1, Р3: 1, Н: 0 } }));
    const { TongueProgress: fresh } = await import('../../js/state/tongue-progress.js');
    expect(fresh.times('М1')).toBe(3);
    expect(fresh.isDone('М')).toBe(false);
    expect(fresh.isDone('Р3')).toBe(true);
    expect(fresh.isDone('Н1')).toBe(false);
    expect(fresh.count()).toBe(2);
    fresh.reset();
    expect(JSON.parse(store.get('abetka-tongue-v1'))).toEqual({ done: {} });
    vi.unstubAllGlobals();
  });
});
