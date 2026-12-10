import { describe, expect, it } from 'vitest';
import {
  LINE_MAX, LINE_SPAN, NUMBER_WORDS, exampleMax, exampleText, lineBase, jumpsFor, jumpsText, makeExample, resultOf, resultSpeech, taskText,
} from '../../js/data/numbers.js';
import { MathProgress } from '../../js/state/math-progress.js';

const seeded = (seed) => () => { // mulberry32
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

describe('number line: examples within 10', () => {
  it.each(['+', '-', 'mix'])('kind %s: every example stays within 0–10 and has at least one jump', (kind) => {
    const rnd = seeded(7);
    const ops = new Set();
    for (let i = 0; i < 500; i++) {
      const ex = makeExample(kind, rnd);
      ops.add(ex.op);
      expect(ex.b).toBeGreaterThanOrEqual(1);
      expect(ex.a).toBeGreaterThanOrEqual(0);
      expect(ex.a).toBeLessThanOrEqual(LINE_MAX);
      const r = resultOf(ex);
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThanOrEqual(LINE_MAX);
    }
    expect([...ops].sort()).toEqual(kind === 'mix' ? ['+', '-'] : [kind]);
  });

  it('covers the whole range: sums up to 10, subtraction down to 0', () => {
    const rnd = seeded(3);
    const results = new Set();
    for (let i = 0; i < 800; i++) results.add(resultOf(makeExample('mix', rnd)));
    expect([...results].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('never repeats the previous example', () => {
    const rnd = seeded(11);
    let prev = null;
    for (let i = 0; i < 300; i++) {
      const ex = makeExample('mix', rnd, prev);
      if (prev) expect(ex).not.toEqual(prev);
      prev = ex;
    }
    // even when the random numbers keep giving the same example
    const stuck = () => 0;
    const first = makeExample('+', stuck);
    expect(makeExample('+', stuck, first)).not.toEqual(first);
    const firstMinus = makeExample('-', stuck);
    expect(makeExample('-', stuck, firstMinus)).not.toEqual(firstMinus);
  });
});

describe('number line: jumps and words', () => {
  it('jumps one step at a time: right to add, left to subtract', () => {
    expect(jumpsFor({ a: 2, b: 3, op: '+' })).toEqual([3, 4, 5]);
    expect(jumpsFor({ a: 7, b: 4, op: '-' })).toEqual([6, 5, 4, 3]);
    expect(jumpsFor({ a: 1, b: 1, op: '-' })).toEqual([0]);
  });

  it('shows the example with the result hidden, then with it', () => {
    expect(exampleText({ a: 2, b: 3, op: '+' })).toBe('2 + 3 = ?');
    expect(exampleText({ a: 7, b: 4, op: '-' }, true)).toBe('7 − 4 = 3');
  });

  it('says the number of jumps in the right form', () => {
    expect(NUMBER_WORDS.length).toBeGreaterThan(LINE_MAX);
    expect([1, 2, 4, 5, 10].map(jumpsText)).toEqual(['один стрибок', 'два стрибки', 'чотири стрибки', 'п’ять стрибків', 'десять стрибків']);
  });

  it('explains the task and says the answer in words', () => {
    expect(taskText({ a: 2, b: 3, op: '+' })).toBe('Жабка стоїть на числі 2. Додаємо 3 — це три стрибки вправо.');
    expect(taskText({ a: 6, b: 1, op: '-' })).toBe('Жабка стоїть на числі 6. Віднімаємо 1 — це один стрибок вліво.');
    expect(resultSpeech({ a: 2, b: 3, op: '+' })).toBe('Два плюс три — буде п’ять!');
    expect(resultSpeech({ a: 9, b: 9, op: '-' })).toBe('Дев’ять мінус дев’ять — буде нуль!');
  });
});

describe('maths progress: number line', () => {
  it('counts solved examples and resets them', () => {
    MathProgress.reset();
    expect(MathProgress.lineSolved()).toBe(0);
    MathProgress.solveLine();
    MathProgress.solveLine();
    expect(MathProgress.lineSolved()).toBe(2);
    MathProgress.reset();
    expect(MathProgress.lineSolved()).toBe(0);
  });
});

describe('number line within 20', () => {
  it('names every number up to 20', () => {
    expect(NUMBER_WORDS).toHaveLength(21);
    expect(NUMBER_WORDS[11]).toBe('одинадцять');
    expect(NUMBER_WORDS[15]).toBe('п’ятнадцять');
    expect(NUMBER_WORDS[20]).toBe('двадцять');
    expect(resultSpeech({ a: 8, b: 5, op: '+' })).toBe('Вісім плюс п’ять — буде тринадцять!');
  });

  it('examples are in the second ten, at most 10 jumps, and often go over ten', () => {
    for (const kind of ['+', '-', 'mix']) {
      const rnd = seeded(kind.charCodeAt(0));
      let prev = null, overTen = 0;
      const N = 2000;
      for (let i = 0; i < N; i++) {
        const ex = makeExample(kind, rnd, prev, 20);
        const r = resultOf(ex);
        if (kind !== 'mix') expect(ex.op).toBe(kind);
        expect(ex.b).toBeGreaterThanOrEqual(1);
        expect(ex.b).toBeLessThanOrEqual(LINE_SPAN);
        expect(Math.min(ex.a, r)).toBeGreaterThanOrEqual(0);
        expect(exampleMax(ex)).toBeGreaterThan(10);
        expect(exampleMax(ex)).toBeLessThanOrEqual(20);
        if (prev) expect(ex).not.toEqual(prev);
        if (Math.min(ex.a, r) < 10 && exampleMax(ex) > 10) overTen += 1;
        prev = ex;
      }
      expect(overTen / N).toBeGreaterThan(0.25);
    }
  });

  it('never repeats an example, even with a stuck random source', () => {
    for (const v of [0, 0.5, 0.999]) {
      for (const kind of ['+', '-']) {
        const prev = makeExample(kind, () => v, null, 20);
        const ex = makeExample(kind, () => v, prev, 20);
        expect(ex).not.toEqual(prev);
        expect(exampleMax(ex)).toBeLessThanOrEqual(20);
        expect(Math.min(ex.a, resultOf(ex))).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('the stretch of the line holds the whole example, centred, within 0–20', () => {
    expect(lineBase({ a: 3, b: 4, op: '+' })).toBe(0);
    expect(lineBase({ a: 10, b: 10, op: '-' })).toBe(0);
    expect(lineBase({ a: 8, b: 5, op: '+' })).toBe(6); // 6–16
    expect(lineBase({ a: 20, b: 1, op: '-' })).toBe(10); // never past 20
    expect(lineBase({ a: 15, b: 10, op: '-' })).toBe(5);
    const rnd = seeded(9);
    for (let i = 0; i < 2000; i++) {
      const ex = makeExample('mix', rnd, null, 20);
      const base = lineBase(ex);
      expect(base).toBeGreaterThanOrEqual(0);
      expect(base + LINE_SPAN).toBeLessThanOrEqual(20);
      expect(Math.min(ex.a, resultOf(ex))).toBeGreaterThanOrEqual(base);
      expect(exampleMax(ex)).toBeLessThanOrEqual(base + LINE_SPAN);
    }
  });
});
