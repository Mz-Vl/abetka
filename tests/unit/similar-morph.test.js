import { describe, expect, it } from 'vitest';
import { RAW_LETTERS_SHAPES } from '../../js/data/letters.js';
import { between, MORPH_POINTS, morphPathD, morphPlan, resample, splitInk } from '../../js/data/similar-morph.js';
import { SIMILAR_PAIRS } from '../../js/data/similar.js';
import { untraced } from '../../js/recognize/printed.js';

const print = (l, c = 'upper') => untraced(RAW_LETTERS_SHAPES[l][c].print);
const len = (pts) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);

describe('«Перетворення»: how one similar letter becomes the other', () => {
  it('resamples a stroke evenly, ends kept; a dot stays a dot', () => {
    const r = resample([[0, 0], [10, 0], [10, 10]], 5);
    expect(r).toHaveLength(5);
    expect(r[0]).toEqual([0, 0]);
    expect(r[2]).toEqual([10, 0]);
    expect(r[4]).toEqual([10, 10]);
    expect(resample([[3, 4]], 3)).toEqual([[3, 4], [3, 4], [3, 4]]);
  });

  it('И → Н: the stems are shared, only the bar moves — from slanted to level', () => {
    const plan = morphPlan(print('И'), print('Н'));
    expect(plan.moves).toHaveLength(1);
    const [{ from, to }] = plan.moves;
    expect(from).toHaveLength(MORPH_POINTS);
    const rise = (pts) => Math.abs(pts[0][1] - pts[pts.length - 1][1]);
    expect(rise(from)).toBeGreaterThan(100);   // И: across the letter, bottom-left to top-right
    expect(rise(to)).toBeLessThan(5);          // Н: level
    expect(plan.shared.reduce((s, p) => s + len(p), 0)).toBeGreaterThan(300); // two stems
  });

  it('Ш → Щ: the tail grows out of the letter, nothing else moves', () => {
    const plan = morphPlan(print('Ш'), print('Щ'));
    expect(plan.moves).toHaveLength(1);
    expect(plan.moves[0].appear).toBe(true);
    expect(new Set(plan.moves[0].from.map((p) => p.join()))).toHaveProperty('size', 1);
    // and back: it shrinks into the letter
    expect(morphPlan(print('Щ'), print('Ш')).moves[0].vanish).toBe(true);
  });

  it('a letter against itself has nothing to tell', () => {
    expect(splitInk(print('Н'), print('Н')).diff).toEqual([]);
    expect(morphPlan(print('Н'), print('Н')).moves).toEqual([]);
  });

  it('every pair with a morph has something lit in each of its forms', () => {
    for (const p of SIMILAR_PAIRS.filter((x) => x.morph)) {
      for (const fc of p.morph.forms) {
        const [form, c] = fc.split('-');
        if (form !== 'print') continue;
        const plan = morphPlan(print(p.letters[0], c), print(p.letters[1], c), p.morph.near ? { near: p.morph.near } : undefined);
        expect(plan.moves.length, `${p.id} ${fc}`).toBeGreaterThan(0);
      }
    }
  });

  it('draws a part as M + L…, a dot as a line of no length; between() goes the way', () => {
    expect(morphPathD([[1, 2], [3, 4]])).toBe('M1.0 2.0 L3.0 4.0');
    expect(morphPathD([[5, 6]])).toBe('M5.0 6.0 L5.0 6.0');
    expect(between([[0, 0]], [[10, 20]], 0.5)).toEqual([[5, 10]]);
  });
});
