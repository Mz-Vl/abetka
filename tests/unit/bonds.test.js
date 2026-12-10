import { describe, expect, it } from 'vitest';
import {
  BOND_ANSWERS, BOND_MAX, BOND_MIN, bondHint, bondHintSpeech, bondQuestion, bondSentence, bondSentenceDigits, bondText, knownOf,
  makeBond, missingOf,
} from '../../js/data/bonds.js';
import { MathProgress } from '../../js/state/math-progress.js';

const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const bond = (n, a, hide) => ({ n, a, b: n - a, hide });

describe('bonds: the tasks', () => {
  it('a whole 2–10 made of two parts 1…n−1; both sides get hidden; every whole comes up', () => {
    const rnd = seeded(11);
    let prev = null;
    const wholes = new Set(), hides = { a: 0, b: 0 };
    for (let i = 0; i < 2000; i++) {
      const t = makeBond(rnd, prev);
      expect(t.n).toBeGreaterThanOrEqual(BOND_MIN);
      expect(t.n).toBeLessThanOrEqual(BOND_MAX);
      expect(t.a).toBeGreaterThanOrEqual(1);
      expect(t.b).toBeGreaterThanOrEqual(1);
      expect(t.a + t.b).toBe(t.n);
      expect(BOND_ANSWERS).toContain(missingOf(t));
      if (prev) expect(t).not.toEqual(prev);
      wholes.add(t.n);
      hides[t.hide] += 1;
      prev = t;
    }
    expect([...wholes].sort((x, y) => x - y)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(hides.a).toBeGreaterThan(800);
    expect(hides.b).toBeGreaterThan(800);
  });

  it('keeps to the given whole, and never repeats even with a stuck random source', () => {
    const rnd = seeded(3);
    for (let i = 0; i < 200; i++) expect(makeBond(rnd, null, 6).n).toBe(6);
    const prev = makeBond(() => 0.5);
    expect(makeBond(() => 0.5, prev)).not.toEqual(prev);
    // 2 has the only split 1 + 1: the other side gets hidden
    const two = makeBond(() => 0, null, 2);
    expect(makeBond(() => 0, two, 2)).not.toEqual(two);
  });

  it('knows the missing and the known part', () => {
    expect(missingOf(bond(7, 5, 'b'))).toBe(2);
    expect(knownOf(bond(7, 5, 'b'))).toBe(5);
    expect(missingOf(bond(7, 5, 'a'))).toBe(5);
    expect(knownOf(bond(7, 5, 'a'))).toBe(2);
  });
});

describe('bonds: what the child hears and reads', () => {
  it('shows the house as text, with «?» in place of the missing part', () => {
    expect(bondText(bond(7, 5, 'b'))).toBe('7 — це 5 і ?');
    expect(bondText(bond(7, 5, 'a'))).toBe('7 — це ? і 2');
    expect(bondText(bond(7, 5, 'a'), true)).toBe('7 — це 5 і 2');
    expect(bondSentenceDigits(bond(10, 4, 'b'))).toBe('10 — це 4 і 6.');
  });

  it('asks and answers in words', () => {
    expect(bondQuestion(bond(7, 5, 'b'))).toBe('Сім — це п’ять і скільки?');
    expect(bondQuestion(bond(7, 5, 'a'))).toBe('Сім — це скільки і два?');
    expect(bondSentence(bond(9, 1, 'a'))).toBe('Дев’ять — це один і вісім.');
  });
});

describe('bonds: the hint after a wrong answer', () => {
  it('says what the picked number makes with the known part', () => {
    expect(bondHint(bond(7, 5, 'b'), 4, 1)).toBe('Ні, 5 і 4 — це вже 9, більше, ніж 7.');
    expect(bondHint(bond(7, 5, 'b'), 1, 1)).toBe('Ні, 5 і 1 — це лише 6, а треба 7.');
    expect(bondHint(bond(7, 5, 'a'), 0, 1)).toBe('Ні, 2 і 0 — це лише 2, а треба 7.');
  });

  it('from the second mistake asks to count the empty circles', () => {
    expect(bondHint(bond(4, 1, 'a'), 10, 2)).toBe('Ні, 3 і 10 — це вже 13, більше, ніж 4. Порахуй порожні кружечки.');
  });
});

describe('bonds: progress', () => {
  it('is counted apart from the other tasks', () => {
    MathProgress.reset();
    MathProgress.solveTask('bonds', true, 1);
    MathProgress.solveTask('bonds', false, 0);
    expect(MathProgress.task('bonds')).toEqual({ solved: 2, firstTry: 1, best: 1 });
    expect(MathProgress.task('compare')).toEqual({ solved: 0, firstTry: 0, best: 0 });
    MathProgress.reset();
    expect(MathProgress.task('bonds')).toEqual({ solved: 0, firstTry: 0, best: 0 });
  });
});

describe('bonds: what is said after a wrong answer is short', () => {
  it('too many or too few; from the second mistake — count the empty circles', () => {
    expect(bondHintSpeech(bond(7, 4, 'a'), 9, 1)).toBe('Ні, забагато.');
    expect(bondHintSpeech(bond(7, 4, 'a'), 2, 1)).toBe('Ні, замало.');
    expect(bondHintSpeech(bond(7, 4, 'a'), 2, 2)).toBe('Ні, замало. Порахуй порожні кружечки.');
  });
});
