import { beforeEach, describe, expect, it } from 'vitest';
import { NUSH_LETTER_GROUPS, UKRAINIAN_ALPHABET_ORDER } from '../../js/data/alphabet.js';
import {
  TONGUE_TWISTERS, TWISTERS, lineSpeech, markLetter, nextTwister, twisterOf, wholeSpeech,
} from '../../js/data/tongue-twisters.js';
import { TongueProgress } from '../../js/state/tongue-progress.js';

describe('чистомовки: the rhymes', () => {
  it('one rhyme a letter, 2–3 lines, a picture', () => {
    const letters = TONGUE_TWISTERS.map((t) => t.letter);
    expect(new Set(letters).size).toBe(letters.length);
    expect(letters.length).toBeGreaterThanOrEqual(18);
    for (const t of TONGUE_TWISTERS) {
      expect(UKRAINIAN_ALPHABET_ORDER).toContain(t.letter);
      expect(t.lines.length, t.letter).toBeGreaterThanOrEqual(2);
      expect(t.lines.length, t.letter).toBeLessThanOrEqual(3);
      expect(t.picture.length).toBeGreaterThan(0);
    }
  });

  it('every line: a chant of three same syllables of the letter, a dash, a rhyme with a stop at the end', () => {
    for (const t of TONGUE_TWISTERS) {
      for (const line of t.lines) {
        const m = /^([А-ЯҐЄІЇ][а-яґєії’]+)-([а-яґєії’]+)-([а-яґєії’]+) — [^—]+[.!?]$/.exec(line);
        expect(m, line).not.toBeNull();
        const [, a, b, c] = m;
        expect(a.toLowerCase(), line).toBe(b);
        expect(b, line).toBe(c);
        expect(a[0], line).toBe(t.letter);
        // the rhyme ends with the sound of the chant («Ма-ма-ма — … зима»)
        const lastWord = line.replace(/[.!?]$/, '').split(' ').at(-1);
        expect(lastWord.endsWith(b), line).toBe(true);
      }
    }
  });

  it('in the order the letters are learned (NUSH)', () => {
    const order = NUSH_LETTER_GROUPS.flatMap((g) => g.letters);
    const idx = TWISTERS.map((t) => order.indexOf(t.letter));
    expect(idx.every((v) => v >= 0)).toBe(true);
    expect(idx).toEqual([...idx].sort((x, y) => x - y));
    expect(TWISTERS[0].letter).toBe('М');
    expect(TWISTERS).toHaveLength(TONGUE_TWISTERS.length);
  });

  it('found by the letter in any case; none for a vowel', () => {
    expect(twisterOf('г').letter).toBe('Г');
    expect(twisterOf('Г').lines[0]).toBe('Га-га-га — мама в нас дорога.');
    expect(twisterOf('А')).toBeNull();
    expect(twisterOf(undefined)).toBeNull();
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
  const order = TWISTERS.map((t) => t.letter);

  it('the next one in order, skipping the ones done; round again; none when all are done', () => {
    expect(nextTwister('М').letter).toBe(order[1]);
    expect(nextTwister(null).letter).toBe(order[0]);
    expect(nextTwister(order.at(-1)).letter).toBe(order[0]);
    const done = new Set([order[1], order[2]]);
    expect(nextTwister('М', (l) => done.has(l)).letter).toBe(order[3]);
    // the one open now is checked last
    expect(nextTwister('М', (l) => l !== 'М').letter).toBe('М');
    expect(nextTwister('М', () => true)).toBeNull();
  });
});

describe('чистомовки: progress', () => {
  beforeEach(() => TongueProgress.reset());

  it('counts each rhyme said to the end', () => {
    expect(TongueProgress.count()).toBe(0);
    TongueProgress.finish('М');
    TongueProgress.finish('М');
    TongueProgress.finish('Р');
    expect(TongueProgress.times('М')).toBe(2);
    expect(TongueProgress.isDone('Р')).toBe(true);
    expect(TongueProgress.isDone('Н')).toBe(false);
    expect(TongueProgress.count()).toBe(2);
    TongueProgress.reset();
    expect(TongueProgress.count()).toBe(0);
  });
});
