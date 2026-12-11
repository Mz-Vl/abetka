import { describe, expect, it } from 'vitest';
import {
  NUMBER_DATIVE, OBJECTS, SIGNS, compareHint, compareHintSpeech, compareQuestion, compareSentence, compareSentenceDigits, compareText,
  makeComparison, signOf,
} from '../../js/data/compare.js';
import { MathProgress } from '../../js/state/math-progress.js';

const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

describe('compare: the sign', () => {
  it('opens towards the bigger number', () => {
    expect(signOf(7, 3)).toBe('>');
    expect(signOf(0, 10)).toBe('<');
    expect(signOf(4, 4)).toBe('=');
    expect(Object.keys(SIGNS)).toEqual(['>', '<', '=']);
  });
});

describe('compare: the tasks', () => {
  it('stay within 0–10 with two different objects, about a quarter equal', () => {
    const rnd = seeded(7);
    let prev = null, equal = 0;
    const N = 2000;
    for (let i = 0; i < N; i++) {
      const p = makeComparison(rnd, prev);
      for (const n of [p.a, p.b]) {
        expect(Number.isInteger(n)).toBe(true);
        expect(n).toBeGreaterThanOrEqual(0);
        expect(n).toBeLessThanOrEqual(10);
      }
      expect(OBJECTS).toContain(p.left);
      expect(OBJECTS).toContain(p.right);
      expect(p.left).not.toBe(p.right);
      if (prev) expect([p.a, p.b]).not.toEqual([prev.a, prev.b]);
      if (p.a === p.b) equal += 1;
      prev = p;
    }
    expect(equal / N).toBeGreaterThan(0.18);
    expect(equal / N).toBeLessThan(0.33);
  });

  it('never repeats the previous pair, even when the random source always gives the same', () => {
    const prev = makeComparison(() => 0.5);
    const p = makeComparison(() => 0.5, prev);
    expect([p.a, p.b]).not.toEqual([prev.a, prev.b]);
    const top = makeComparison(() => 0.999);
    expect(top.a).toBe(10);
    const again = makeComparison(() => 0.999, top);
    expect([again.a, again.b]).not.toEqual([top.a, top.b]);
    expect(again.b).toBeLessThanOrEqual(10);
  });
});

describe('compare: what the child hears and reads', () => {
  it('has the dative case for the numbers 0–10', () => {
    expect(NUMBER_DATIVE[3]).toBe('трьом');
    expect(NUMBER_DATIVE[10]).toBe('десятьом');
  });

  it('shows the task with a slot, then with the sign', () => {
    expect(compareText({ a: 7, b: 3 })).toBe('7 ○ 3');
    expect(compareText({ a: 7, b: 3 }, true)).toBe('7 > 3');
    expect(compareText({ a: 2, b: 2 }, true)).toBe('2 = 2');
  });

  it('asks and answers in words', () => {
    expect(compareQuestion({ a: 7, b: 3 })).toBe('Порівняй: сім і три.');
    expect(compareSentence({ a: 7, b: 3 })).toBe('Сім більше, ніж три.');
    expect(compareSentence({ a: 0, b: 5 })).toBe('Нуль менше, ніж п’ять.');
    expect(compareSentence({ a: 3, b: 3 })).toBe('Три дорівнює трьом.');
    expect(compareSentenceDigits({ a: 7, b: 3 })).toBe('7 більше, ніж 3.');
    expect(compareSentenceDigits({ a: 3, b: 3 })).toBe('3 дорівнює 3.');
  });
});

describe('compare: the hint after a wrong sign', () => {
  it('asks to make pairs; «=» for different numbers is named', () => {
    expect(compareHint({ a: 7, b: 3 }, '<', 1)).toBe('Ні. Склади пари: зайві предмети там, де більше.');
    expect(compareHint({ a: 7, b: 3 }, '=', 1)).toBe('Ні, 7 і 3 — різні числа. Склади пари: зайві предмети там, де більше.');
  });

  it('for equal numbers: every object has a pair', () => {
    expect(compareHint({ a: 4, b: 4 }, '>', 1)).toBe('Ні. Кожен предмет має пару — їх порівну.');
    expect(compareHint({ a: 4, b: 4 }, '<', 2)).toBe('Ні. Кожен предмет має пару — їх порівну.');
  });

  it('from the second mistake reminds which way the sign opens', () => {
    expect(compareHint({ a: 2, b: 9 }, '>', 2)).toBe('Ні. Склади пари: зайві предмети там, де більше. Знак відкривається до більшого числа.');
  });
});

describe('compare: progress', () => {
  it('is counted apart from the examples', () => {
    MathProgress.reset();
    expect(MathProgress.task('compare')).toEqual({ solved: 0, firstTry: 0, best: 0 });
    MathProgress.solveTask('compare', true, 1);
    MathProgress.solveTask('compare', true, 2);
    MathProgress.solveTask('compare', false, 0);
    expect(MathProgress.task('compare')).toEqual({ solved: 3, firstTry: 2, best: 2 });
    expect(MathProgress.examples()).toEqual({ solved: 0, firstTry: 0, best: 0 });
    MathProgress.reset();
    expect(MathProgress.task('compare')).toEqual({ solved: 0, firstTry: 0, best: 0 });
  });
});

describe('compare within 20', () => {
  it('has the dative case for every number up to 20', () => {
    expect(NUMBER_DATIVE).toHaveLength(21);
    expect(compareSentence({ a: 13, b: 13 })).toBe('Тринадцять дорівнює тринадцятьом.');
    expect(compareSentence({ a: 17, b: 9 })).toBe('Сімнадцять більше, ніж дев’ять.');
  });

  it('the bigger number is in the second ten; about a quarter equal; no repeats', () => {
    const rnd = seeded(21);
    let prev = null, equal = 0;
    const N = 2000;
    for (let i = 0; i < N; i++) {
      const p = makeComparison(rnd, prev, 20);
      expect(Math.min(p.a, p.b)).toBeGreaterThanOrEqual(0);
      expect(Math.max(p.a, p.b)).toBeGreaterThan(10);
      expect(Math.max(p.a, p.b)).toBeLessThanOrEqual(20);
      expect(p.left).not.toBe(p.right);
      if (prev) expect([p.a, p.b]).not.toEqual([prev.a, prev.b]);
      if (p.a === p.b) equal += 1;
      prev = p;
    }
    expect(equal / N).toBeGreaterThan(0.18);
    expect(equal / N).toBeLessThan(0.33);
    // a stuck random source still gives a pair in the second ten, and never the same twice
    for (const v of [0, 0.3, 0.999]) {
      const first = makeComparison(() => v, null, 20);
      const second = makeComparison(() => v, first, 20);
      expect(Math.max(first.a, first.b)).toBeGreaterThan(10);
      expect([second.a, second.b]).not.toEqual([first.a, first.b]);
      expect(Math.max(second.a, second.b)).toBeLessThanOrEqual(20);
    }
  });

  it('both past ten: the last hint compares what comes after the ten', () => {
    expect(compareHint({ a: 17, b: 13 }, '=', 2)).toBe('Ні. В обох числах є десяток — порівняй, що після нього: 7 і 3.');
    expect(compareHint({ a: 17, b: 13 }, '<', 1)).toBe('Ні. Склади пари: зайві предмети там, де більше.');
    // one of them is not past ten: the usual reminder of the sign
    expect(compareHint({ a: 10, b: 13 }, '>', 2)).toBe('Ні. Склади пари: зайві предмети там, де більше. Знак відкривається до більшого числа.');
    expect(compareHint({ a: 15, b: 15 }, '<', 2)).toBe('Ні. Кожен предмет має пару — їх порівну.');
  });
});

describe('compare: what is said after a wrong sign is short', () => {
  it('a few words; the screen keeps the whole hint', () => {
    expect(compareHintSpeech({ a: 7, b: 3 }, '<', 1)).toBe('Ні. Склади пари.');
    expect(compareHintSpeech({ a: 7, b: 3 }, '=', 1)).toBe('Ні, числа різні. Склади пари.');
    expect(compareHintSpeech({ a: 4, b: 4 }, '>', 1)).toBe('Ні. Їх порівну.');
    expect(compareHintSpeech({ a: 3, b: 4 }, '=', 2)).toBe('Ні. Знак — до більшого числа.');
    expect(compareHintSpeech({ a: 17, b: 13 }, '=', 2)).toBe('Ні. Порівняй сім і три.');
  });
});
