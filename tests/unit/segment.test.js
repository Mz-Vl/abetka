import { describe, expect, it } from 'vitest';
import { MAX_GROUP, atomsOf, segmentLine, spanOf } from '../../js/recognize/segment.js';
import { distanceTo, recognize, untraced } from '../../js/recognize/printed.js';
import { RAW_LETTERS_SHAPES } from '../../js/data/letters.js';
import { wrItemFeedback, wrLine } from '../../js/data/write.js';

const bar = (x0, x1, y = 200) => [[x0, y], [x1, y]];
const stem = (x, y0 = 150, y1 = 230) => [[x, y0], [x, y1]];
const dot = (x, y = 120) => [[x, y]];

/** A word's small letters, as the app draws them, one after another `gap` apart. */
function written(word, gap) {
  let at = 20;
  return [...word].flatMap((ch) => {
    const st = untraced(RAW_LETTERS_SHAPES[ch.toUpperCase()].lower.print);
    const { x0, x1 } = spanOf(st);
    const out = st.map((s) => s.map(([x, y]) => [x - x0 + at, y]));
    at += x1 - x0 + gap;
    return out;
  });
}
const centered = (strokes) => {
  const { x0, x1 } = spanOf(strokes);
  return strokes.map((s) => s.map(([x, y]) => [x + 180 - (x0 + x1) / 2, y]));
};
const byLetters = (word) => (strokes, k) => ({ cost: Math.min(distanceTo(centered(strokes), { target: word[k].toUpperCase(), caseKey: 'lower' }), 10) });

describe('a free line: atoms', () => {
  it('strokes side by side are one atom; apart they are two; a stem and its dot are one', () => {
    expect(atomsOf([stem(100), bar(80, 120, 150)])).toHaveLength(1);
    expect(atomsOf([bar(10, 50), bar(70, 110)])).toHaveLength(2);
    expect(atomsOf([stem(100), dot(100)])).toHaveLength(1);
    // touching by a hair is not one letter
    expect(atomsOf([bar(10, 60), bar(58, 110)])).toHaveLength(2);
  });

  it('a long stroke joins the atoms it reaches over; left to right', () => {
    const atoms = atomsOf([stem(200), stem(100), stem(150), bar(95, 155, 150)]);
    expect(atoms.map((a) => a.strokes.length)).toEqual([3, 1]);
    expect(atoms[0].x0).toBeLessThan(atoms[1].x0);
    expect(atomsOf([[], stem(10)])).toHaveLength(1);
  });
});

describe('a free line: letters', () => {
  it('fewer atoms than letters: null (run together); no letters: null', () => {
    expect(segmentLine([bar(10, 200)], 3, () => ({ cost: 0 }))).toBeNull();
    expect(segmentLine([stem(10)], 0, () => ({ cost: 0 }))).toBeNull();
  });

  it('cuts the atoms into the runs the cost likes best, keeping the value', () => {
    // three atoms, two letters: the cost wants the first two together
    const strokes = [stem(10), stem(40), stem(90)];
    const got = segmentLine(strokes, 2, (s, k) => ({ cost: k === 0 ? Math.abs(s.length - 2) : Math.abs(s.length - 1), value: s.length }));
    expect(got.map((l) => l.value)).toEqual([2, 1]);
    expect(got[0]).toMatchObject({ x0: 10, x1: 40 });
  });

  it('far too many bits: the nearest join first, so a letter is never more than MAX_GROUP atoms', () => {
    const bits = Array.from({ length: MAX_GROUP * 2 + 3 }, (_, i) => dot(i * 10));
    const got = segmentLine(bits, 2, () => ({ cost: 1 }));
    expect(got).toHaveLength(2);
    expect(got.flatMap((l) => l.strokes)).toHaveLength(bits.length);
  });

  it.each(['мама', 'кіт', 'їжак', 'щука', 'юшка', 'цибуля', 'ґанок', 'мій', 'єнот'])('«%s» written with gaps: each letter found and read', (word) => {
    for (const gap of [10, 30]) {
      const got = segmentLine(written(word, gap), [...word].length, byLetters(word));
      expect(got).toHaveLength([...word].length);
      got.forEach((l, k) => expect(recognize(centered(l.strokes), { target: word[k].toUpperCase(), caseKey: 'lower' }).ok).toBe(true));
    }
  });
});

describe('a free line: the words for the child', () => {
  it('the setting; run together, crowded, a letter missing', () => {
    expect(wrLine('line')).toBe('line');
    expect(wrLine('x')).toBe('cells');
    expect(wrItemFeedback(['joined', 'joined'], 1, { line: true }).text).toBe('Не видно, де яка літера. Пиши кожну окремо, з проміжком.');
    expect(wrItemFeedback(['ok', 'other'], 1, { line: true, crowded: true }).text).toBe('Літери злиплися. Залиш між ними проміжок і перепиши позначені.');
    expect(wrItemFeedback(['ok', 'empty'], 1, { line: true }).text).toBe('Не всі літери написано. Напиши кожну літеру слова.');
    // as in the cells otherwise
    expect(wrItemFeedback(['ok', 'other'], 1, { line: true }).text).toBe('Одна літера не вийшла — вона позначена. Перепиши її.');
  });
});
