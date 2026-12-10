import { describe, expect, it } from 'vitest';
import { lessonWordOrder, mixWords, reshuffleLessonWords } from '../../js/state/lessons.js';

// a small seeded generator, so every run of the test sees the same "random" numbers
const seeded = (seed) => () => { // mulberry32
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const LIST = ['ма', 'ам', 'на', 'мама', 'Нам', 'мана', 'м’ята'];
const isSyllable = (w) => w.replace('’', '').length <= 2;

describe('mixWords: a new practice order for lesson words', () => {
  it('keeps every word exactly once', () => {
    const out = mixWords(LIST, { rnd: seeded(1) });
    expect(out.slice().sort()).toEqual(LIST.slice().sort());
  });

  it('keeps syllables before words, easy first', () => {
    for (let s = 1; s <= 20; s++) {
      const out = mixWords(LIST, { rnd: seeded(s) });
      const firstWord = out.findIndex((w) => !isSyllable(w));
      expect(out.slice(0, firstWord).every(isSyllable)).toBe(true);
      expect(out.slice(firstWord).some(isSyllable)).toBe(false);
    }
  });

  it('really mixes: different runs give different orders and different first items', () => {
    const orders = new Set();
    const firsts = new Set();
    for (let s = 1; s <= 30; s++) {
      const out = mixWords(LIST, { rnd: seeded(s) });
      orders.add(out.join(' '));
      firsts.add(out[0]);
    }
    expect(orders.size).toBeGreaterThan(10);
    expect(firsts).toEqual(new Set(['ма', 'ам', 'на']));
  });

  it('does not open with the item that opened the previous run', () => {
    for (let s = 1; s <= 20; s++) {
      expect(mixWords(['ма', 'на'], { rnd: seeded(s), avoidFirst: 'ма' })[0]).toBe('на');
      expect(mixWords(['мама', 'Нам', 'мана'], { rnd: seeded(s), avoidFirst: 'Нам' })[0]).not.toBe('Нам');
    }
  });

  it('handles tiny lists', () => {
    expect(mixWords([])).toEqual([]);
    expect(mixWords(['ма'], { avoidFirst: 'ма' })).toEqual(['ма']);
  });
});

describe('lessonWordOrder: one order per lesson run', () => {
  const lesson = { id: 'l-order', name: 'T', letters: ['А', 'М'], words: LIST };

  it('keeps the same order until the lesson starts again', () => {
    const first = lessonWordOrder(lesson, seeded(3));
    expect(lessonWordOrder(lesson, seeded(99))).toEqual(first);
    const next = reshuffleLessonWords(lesson, seeded(4));
    expect(next[0]).not.toBe(first[0]);
    expect(lessonWordOrder(lesson, seeded(99))).toEqual(next);
  });

  it('makes a fresh order when the lesson words were edited', () => {
    lessonWordOrder(lesson, seeded(5));
    const edited = { ...lesson, words: LIST.concat('Мана') };
    const out = lessonWordOrder(edited, seeded(6));
    expect(out.slice().sort()).toEqual(edited.words.slice().sort());
  });
});

describe('lesson name made from its letters', () => {
  it('follows the letters while it is the automatic one', async () => {
    const { autoLessonName, followLessonName } = await import('../../js/state/lessons.js');
    expect(autoLessonName(['А', 'Е'])).toBe('Літери А, Е');
    expect(autoLessonName([])).toBe('');
    // the lesson from the bug report: Т added after the name was made
    const letters = ['А', 'Е', 'И', 'І', 'Н', 'О', 'С', 'У', 'Ю', 'Я'];
    const withT = ['А', 'Е', 'И', 'І', 'Н', 'О', 'С', 'Т', 'У', 'Ю', 'Я'];
    expect(followLessonName(autoLessonName(letters), letters, withT)).toBe('Літери А, Е, И, І, Н, О, С, Т, У, Ю, Я');
    // an empty name starts following too, removing every letter empties it again
    expect(followLessonName('', [], ['М'])).toBe('Літери М');
    expect(followLessonName('Літери М', ['М'], [])).toBe('');
  });

  it('keeps a name the teacher typed', async () => {
    const { followLessonName } = await import('../../js/state/lessons.js');
    expect(followLessonName('Мама і тато', ['М', 'А'], ['М', 'А', 'Т'])).toBe('Мама і тато');
  });
});
