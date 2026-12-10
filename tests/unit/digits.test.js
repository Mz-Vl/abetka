import { describe, expect, it } from 'vitest';
import { CELL_PX, DIGIT_CELL, DIGIT_DATA, DIGIT_ORDER, DIGIT_WORDS, digitToScreen } from '../../js/data/digits.js';
import { STROKE_SAMPLES } from '../../js/geometry/stroke.js';
import { MathProgress } from '../../js/state/math-progress.js';

const strokesOf = (d) => DIGIT_DATA[d].activeScriptStrokes.map((s) => s.points);
const allPts = (d) => strokesOf(d).flat();
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// stroke ends are round and 11px wide, so a little slack around the cell is fine
const SLACK = 12;

describe('digits: data', () => {
  it('has all ten digits in the school order 1 … 9, 0, each with its word', () => {
    expect(DIGIT_ORDER).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']);
    DIGIT_ORDER.forEach((d) => {
      expect(DIGIT_DATA[d].title).toBe(`Цифра ${d}`);
      expect(DIGIT_DATA[d].word).toBe(DIGIT_WORDS[d]);
    });
  });

  it.each(DIGIT_ORDER)('%s: every stroke has a label, a hint and evenly sampled points', (d) => {
    DIGIT_DATA[d].activeScriptStrokes.forEach((st, i) => {
      expect(st.label).toMatch(new RegExp(`^${i + 1}\\. \\S`));
      expect(st.hint).toMatch(new RegExp(`^Крок ${i + 1}: \\S`));
      expect(st.points).toHaveLength(STROKE_SAMPLES);
    });
    // print and handwritten forms are paired up for the morph
    expect(DIGIT_DATA[d].printStrokes).toHaveLength(DIGIT_DATA[d].scriptStrokes.length);
  });
});

describe('digits: written in one cell of a squared notebook', () => {
  it.each(DIGIT_ORDER)('%s stays inside its cell', (d) => {
    allPts(d).forEach(([x, y]) => {
      expect(x).toBeGreaterThanOrEqual(DIGIT_CELL.left - SLACK);
      expect(x).toBeLessThanOrEqual(DIGIT_CELL.right + SLACK);
      expect(y).toBeGreaterThanOrEqual(DIGIT_CELL.top - SLACK);
      expect(y).toBeLessThanOrEqual(DIGIT_CELL.bottom + SLACK);
    });
  });

  it.each(DIGIT_ORDER)('%s is the full cell high and about half a cell wide', (d) => {
    const ys = allPts(d).map((p) => p[1]);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(0.9 * CELL_PX);
    // width without the slant: the printed form is upright
    const xs = DIGIT_DATA[d].printStrokes.flatMap((s) => s.points).map((p) => p[0]);
    const w = Math.max(...xs) - Math.min(...xs);
    expect(w).toBeGreaterThan(0.3 * CELL_PX);
    expect(w).toBeLessThan(0.6 * CELL_PX);
  });

  it('the handwritten form has the same slant as letters: the top leans right', () => {
    const [topX] = digitToScreen([0, 1], true);
    const [bottomX] = digitToScreen([0, 0], true);
    expect(topX - bottomX).toBeGreaterThan(0.4 * CELL_PX);
    expect(digitToScreen([0, 1], false)[0]).toBe(digitToScreen([0, 0], false)[0]);
  });
});

describe('digits: stroke order as in the copybook', () => {
  const top = DIGIT_CELL.top, bottom = DIGIT_CELL.bottom, mid = (DIGIT_CELL.top + DIGIT_CELL.bottom) / 2;

  it('one stroke for 1, 2, 3, 6, 7, 8, 9, 0; two for 4 and 5', () => {
    DIGIT_ORDER.forEach((d) => expect(strokesOf(d)).toHaveLength(['4', '5'].includes(d) ? 2 : 1));
  });

  it('1 starts below the top with a short stroke up, then goes down to the bottom', () => {
    const [s] = strokesOf('1');
    expect(s[0][1]).toBeGreaterThan(top + 20);
    expect(Math.min(...s.map((p) => p[1]))).toBeLessThan(top + 3);
    expect(s.at(-1)[1]).toBeGreaterThan(bottom - 3);
  });

  it('2 ends with a line along the bottom of the cell, to the right', () => {
    const [s] = strokesOf('2');
    const end = s.at(-1), before = s.at(-6);
    expect(end[1]).toBeGreaterThan(bottom - 3);
    expect(Math.abs(end[1] - before[1])).toBeLessThan(2);
    expect(end[0]).toBeGreaterThan(before[0]);
  });

  it('4: first the corner, then the long stick from the top to the bottom', () => {
    const [corner, stick] = strokesOf('4');
    expect(corner[0][1]).toBeLessThan(top + 3);
    expect(Math.abs(corner.at(-1)[1] - corner.at(-10)[1])).toBeLessThan(2); // ends with a horizontal line
    expect(stick[0][1]).toBeLessThan(top + 3);
    expect(stick.at(-1)[1]).toBeGreaterThan(bottom - 3);
  });

  it('5: first the stick and the belly, then the flag along the top', () => {
    const [body, flag] = strokesOf('5');
    expect(body[0][1]).toBeLessThan(top + 3);
    expect(Math.max(...body.map((p) => p[1]))).toBeGreaterThan(bottom - 3);
    expect(dist(flag[0], body[0])).toBeLessThan(3); // the flag starts where the stick started
    flag.forEach((p) => expect(Math.abs(p[1] - top)).toBeLessThan(2));
    expect(flag.at(-1)[0]).toBeGreaterThan(flag[0][0]);
  });

  it('7: a long line along the top goes first, then a stick with the writing slant', () => {
    const [s] = strokesOf('7');
    expect(s[0][1]).toBeLessThan(top + 3);
    expect(s.at(-1)[1]).toBeGreaterThan(bottom - 3);
    const topLine = s.filter((p) => p[1] < top + 1);
    expect(Math.max(...topLine.map((p) => p[0])) - s[0][0]).toBeGreaterThan(0.55 * CELL_PX);
    // the stick leans no more than the sticks of 1 and 4 (+ a little), not like a fallen line
    const lean = (pts) => (pts[0][0] - pts.at(-1)[0]) / (pts.at(-1)[1] - pts[0][1]);
    const corner = s.reduce((best, p) => (p[0] > best[0] ? p : best), s[0]);
    const stick7 = [corner, s.at(-1)];
    const stick4 = strokesOf('4')[1];
    expect(lean(stick7)).toBeLessThan(lean([stick4[0], stick4.at(-1)]) + 0.1);
  });

  it('0 and 8 are closed: they end where they began', () => {
    expect(dist(strokesOf('0')[0][0], strokesOf('0')[0].at(-1))).toBeLessThan(3);
    expect(dist(strokesOf('8')[0][0], strokesOf('8')[0].at(-1))).toBeLessThan(6);
  });

  it('6 starts at the top and its loop is at the bottom; 9 starts with the loop at the top', () => {
    expect(strokesOf('6')[0][0][1]).toBeLessThan(mid);
    expect(strokesOf('6')[0].at(-1)[1]).toBeGreaterThan(mid);
    expect(strokesOf('9')[0][0][1]).toBeLessThan(mid);
    expect(strokesOf('9')[0].at(-1)[1]).toBeGreaterThan(mid);
  });

  it('the printed 4 is closed (a triangle), the handwritten one is open', () => {
    const [print] = DIGIT_DATA['4'].printStrokes.map((s) => s.points);
    const [stick] = DIGIT_DATA['4'].printStrokes.slice(1).map((s) => s.points);
    expect(dist(print[0], stick[0])).toBeLessThan(3); // the slanted line starts at the top of the stick
    const [corner, hStick] = strokesOf('4');
    expect(dist(corner[0], hStick[0])).toBeGreaterThan(20);
  });
});

describe('maths progress', () => {
  it('counts every traced digit and keeps the best stars', () => {
    MathProgress.reset();
    expect(MathProgress.isTraced('3')).toBe(false);
    MathProgress.traceDigit('3', 2);
    MathProgress.traceDigit('3', 1);
    expect(MathProgress.digit('3')).toEqual({ stars: 2, times: 2 });
    expect(MathProgress.isTraced('3')).toBe(true);
    expect(MathProgress.times('4')).toBe(0);
    MathProgress.reset();
    expect(MathProgress.times('3')).toBe(0);
  });
});
