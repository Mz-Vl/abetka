import { describe, expect, it } from 'vitest';
import {
  MAX_TILT, MAX_WEIGHT, SCALES_MAX, SCALES_MIN, TILT_STEP, balanceOf, canBalance, makeScales, scalesEquation, scalesHint,
  scalesQuestion, scalesSuccessSpeech, tiltOf, weightsWord,
} from '../../js/data/scales.js';

/** A seeded random: the same tasks every run. */
function seeded(seed = 1) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

describe('scales: the tasks', () => {
  it('weights of 1: one to three more than the number', () => {
    const rnd = seeded(3);
    const extras = new Set();
    for (let i = 0; i < 300; i++) {
      const t = makeScales('ones', rnd);
      expect(t.kind).toBe('ones');
      expect(t.n).toBeGreaterThanOrEqual(SCALES_MIN);
      expect(t.n).toBeLessThanOrEqual(SCALES_MAX);
      expect(t.weights.every((w) => w === 1)).toBe(true);
      extras.add(t.weights.length - t.n);
    }
    expect([...extras].sort()).toEqual([1, 2, 3]);
  });

  it('weights of 1, 2 and 3: the number can be made of two or more of them, and some are left over', () => {
    const rnd = seeded(7);
    const seen = new Set();
    const ns = new Set();
    for (let i = 0; i < 500; i++) {
      const t = makeScales('mixed', rnd);
      ns.add(t.n);
      expect(t.kind).toBe('mixed');
      expect(t.weights.every((w) => Number.isInteger(w) && w >= 1 && w <= MAX_WEIGHT), t.weights.join()).toBe(true);
      t.weights.forEach((w) => seen.add(w));
      expect(canBalance(t.n, t.weights), `${t.n}: ${t.weights}`).toBe(true);
      // more than needed: not everything goes on the pan
      expect(t.weights.reduce((s, w) => s + w, 0)).toBeGreaterThan(t.n);
      expect(t.weights.length).toBeGreaterThanOrEqual(4);
    }
    expect([...seen].sort()).toEqual([1, 2, 3]);
    expect([...ns].sort((a, b) => a - b)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('never the same number twice in a row', () => {
    for (const kind of ['ones', 'mixed']) {
      const rnd = seeded(11);
      let prev = null;
      for (let i = 0; i < 200; i++) {
        const t = makeScales(kind, rnd, prev);
        if (prev) expect(t.n).not.toBe(prev.n);
        prev = t;
      }
    }
    // the next number up, or the smallest after the biggest
    expect(makeScales('ones', () => 0.999, { n: SCALES_MAX }).n).toBe(SCALES_MIN);
    expect(makeScales('ones', () => 0, { n: SCALES_MIN }).n).toBe(SCALES_MIN + 1);
  });

  it('anything else than «mixed» is weights of 1', () => {
    expect(makeScales('nonsense', seeded(2)).kind).toBe('ones');
    expect(makeScales(undefined, seeded(2)).kind).toBe('ones');
  });

  it('can it balance: a subset that makes exactly n', () => {
    expect(canBalance(6, [3, 3, 1])).toBe(true);
    expect(canBalance(5, [3, 3, 1])).toBe(false);
    expect(canBalance(4, [3, 3, 1])).toBe(true);
    expect(canBalance(2, [3])).toBe(false);
    expect(canBalance(0, [])).toBe(true);
  });
});

describe('scales: the beam', () => {
  it('tilts to the heavier pan, a step for each unit, not more than the limit', () => {
    expect(tiltOf(6, 6)).toBe(0);
    expect(tiltOf(6, 0)).toBe(-MAX_TILT);
    expect(tiltOf(6, 5)).toBe(-TILT_STEP);
    expect(tiltOf(6, 8)).toBe(2 * TILT_STEP);
    expect(tiltOf(2, 20)).toBe(MAX_TILT);
    expect(balanceOf(6, 5)).toBe('less');
    expect(balanceOf(6, 6)).toBe('equal');
    expect(balanceOf(6, 7)).toBe('more');
  });
});

describe('scales: what is shown and said', () => {
  it('the hint follows what is on the pan', () => {
    expect(scalesHint(6, [])).toBe('Перетягни гирі на праву шальку, щоб вийшло 6.');
    expect(scalesHint(6, [2, 1])).toBe('На шальці 3, а треба 6. Додай ще.');
    expect(scalesHint(6, [3, 3, 1])).toBe('На шальці 7 — це більше, ніж 6. Зніми якусь гирю.');
    expect(scalesHint(6, [1, 3, 2])).toBe('Рівновага! 6 = 3 + 2 + 1 ⭐');
    expect(scalesEquation(4, [1, 1, 1, 1])).toBe('4 = 1 + 1 + 1 + 1');
  });

  it('the voice: the question and the bond when balanced', () => {
    expect(scalesQuestion(6)).toBe('Врівноваж терези! Тут шість.');
    expect(scalesSuccessSpeech(6, [1, 3, 2])).toBe('Рівновага! Шість — це три, два і один.');
    expect(scalesSuccessSpeech(5, [2, 3])).toBe('Рівновага! П’ять — це три і два.');
    expect(scalesSuccessSpeech(6, [1, 1, 1, 1, 1, 1])).toBe('Рівновага! Шість гир — це шість.');
    expect(scalesSuccessSpeech(2, [1, 1])).toBe('Рівновага! Дві гирі — це два.');
    expect(scalesSuccessSpeech(4, [1, 1, 1, 1])).toBe('Рівновага! Чотири гирі — це чотири.');
    expect(scalesSuccessSpeech(3, [3])).toBe('Рівновага! Три — це три.');
  });

  it('«гиря» agrees with the number', () => {
    expect([1, 2, 3, 4, 5, 10, 11, 12, 21, 22, 25].map(weightsWord)).toEqual(
      ['гиря', 'гирі', 'гирі', 'гирі', 'гир', 'гир', 'гир', 'гир', 'гиря', 'гирі', 'гир'],
    );
  });
});
