import { describe, it, expect } from 'vitest';
import { recognize, untraced } from '../../js/recognize/printed.js';
import { RAW_LETTERS_SHAPES } from '../../js/data/letters.js';
import { UKRAINIAN_ALPHABET_ORDER as ABC } from '../../js/data/alphabet.js';
import { handwrite, seeded } from './support/handwriting.js';

const CASES = ['upper', 'lower'];
const raw = (ch, caseKey) => RAW_LETTERS_SHAPES[ch][caseKey].print;
/** The letter as a hand writes it: every line once. */
const print = (ch, caseKey) => untraced(raw(ch, caseKey));
const copy = (strokes) => strokes.map((s) => s.map(([x, y]) => [x, y]));
const move = (strokes, f) => strokes.map((s) => s.map(f));
const byScale = (strokes, k) => {
  const all = strokes.flat();
  const cx = all.reduce((a, p) => a + p[0], 0) / all.length;
  const cy = all.reduce((a, p) => a + p[1], 0) / all.length;
  return move(strokes, ([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]);
};
const mirrored = (strokes) => {
  const all = strokes.flat();
  const cx = (Math.min(...all.map((p) => p[0])) + Math.max(...all.map((p) => p[0]))) / 2;
  return move(strokes, ([x, y]) => [2 * cx - x, y]);
};

/** Writes every letter `n` times at a sloppiness level; counts what passes as itself and as the nearest other. */
function survey(level, n) {
  let accepted = 0, total = 0;
  const wrong = [];
  for (const caseKey of CASES) {
    for (const ch of ABC) {
      const rnd = seeded(ch.charCodeAt(0) * 31 + (caseKey === 'upper' ? 3 : 5) + level * 1000);
      for (let i = 0; i < n; i++) {
        const strokes = handwrite(print(ch, caseKey), rnd, level);
        const r = recognize(strokes, { target: ch, caseKey });
        total += 1;
        if (r.ok) accepted += 1;
        if (r.best && r.best !== ch && recognize(strokes, { target: r.best, caseKey }).ok) wrong.push(`${caseKey} ${ch}→${r.best}`);
      }
    }
  }
  return { share: accepted / total, wrong };
}

describe('printed letter recognizer', () => {
  it('accepts every template letter as itself and as nothing else', () => {
    for (const caseKey of CASES) {
      for (const ch of ABC) {
        const strokes = copy(print(ch, caseKey));
        expect(recognize(strokes, { target: ch, caseKey }), `${caseKey} ${ch}`).toMatchObject({ ok: true, best: ch });
        const near = recognize(strokes, { target: ch, caseKey }).ranking[1].letter;
        expect(recognize(strokes, { target: near, caseKey }).ok, `${caseKey} ${ch} as ${near}`).toBe(false);
      }
    }
   }, 60_000);

  it('accepts neat handwriting and never takes it for another letter', () => {
    const { share, wrong } = survey(0.5, 4);
    expect(share).toBeGreaterThanOrEqual(0.97);
    expect(wrong).toEqual([]);
  }, 60_000);

  it('accepts most of a usual child’s handwriting, and almost never another letter', () => {
    const { share, wrong } = survey(1, 5);
    expect(share).toBeGreaterThanOrEqual(0.9);
    // only the closest pair in this font (Л is П with a hooked leg) may slip, and rarely
    expect(wrong.every((w) => /Л→П|П→Л/.test(w)), wrong.join(', ')).toBe(true);
    expect(wrong.length / (33 * 2 * 5)).toBeLessThanOrEqual(0.01);
  }, 60_000);

  it('takes a line the data draws twice as drawn once, as a child would write it', () => {
    // «Н» is one line in the data: down the left stem and back up to the bar
    const n = print('Н', 'upper');
    expect(n).toHaveLength(3);
    const ink = (strokes) => strokes.reduce((sum, s) => sum + s.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - s[i][0], p[1] - s[i][1]), 0), 0);
    // two stems and the bar: no more ink than that
    expect(ink(n)).toBeLessThan(165 * 2 + 76 + 12);
    expect(ink(n)).toBeGreaterThan(165 * 2 + 76 - 24);
    expect(raw('Н', 'upper')).toHaveLength(1);
    // a dot stays a dot
    expect(print('Ї', 'upper').filter((s) => new Set(s.map(String)).size === 1)).toHaveLength(2);
    // the same letter written mirrored is itself when it is symmetric
    for (const ch of ['Н', 'Ш', 'П', 'Т']) {
      expect(recognize(mirrored(print(ch, 'upper')), { target: ch, caseKey: 'upper' }).ok, ch).toBe(true);
    }
  });

  it('reports an empty sheet', () => {
    expect(recognize([], { target: 'А', caseKey: 'upper' })).toMatchObject({ ok: false, reason: 'empty' });
    expect(recognize([[[100, 100], [104, 102]]], { target: 'А', caseKey: 'upper' }).reason).toBe('empty');
  });

  it('names a missing part: Й without the breve, Ї without dots, Щ without the tail, Ґ without the flag', () => {
    const without = (ch, caseKey, keep) => print(ch, caseKey).filter(keep);
    // Й: the breve is the last stroke; И alone
    expect(recognize(copy(print('И', 'upper')), { target: 'Й', caseKey: 'upper' }).ok).toBe(false);
    expect(recognize(copy(print('И', 'lower')), { target: 'Й', caseKey: 'lower' }).ok).toBe(false);
    // Ї: the dots gone
    const iNoDots = without('Ї', 'upper', (s) => new Set(s.map(String)).size > 1);
    expect(recognize(copy(iNoDots), { target: 'Ї', caseKey: 'upper' }).ok).toBe(false);
    // Щ written as Ш, Ґ as Г
    for (const caseKey of CASES) {
      expect(recognize(copy(print('Ш', caseKey)), { target: 'Щ', caseKey }).ok, `${caseKey} Ш as Щ`).toBe(false);
      expect(recognize(copy(print('Г', caseKey)), { target: 'Ґ', caseKey }).ok, `${caseKey} Г as Ґ`).toBe(false);
    }
  });

  it('says when a letter is written the other way round', () => {
    for (const ch of ['Я', 'Р', 'К', 'Є', 'З', 'В', 'Б', 'Г', 'И', 'С']) {
      const r = recognize(mirrored(copy(print(ch, 'upper'))), { target: ch, caseKey: 'upper' });
      expect(r, ch).toMatchObject({ ok: false, reason: 'mirror' });
    }
    // a letter that is its own mirror image is never «the other way round»
    for (const ch of ['Н', 'О', 'Т', 'Х', 'Ж', 'Ш', 'М']) {
      expect(recognize(mirrored(copy(print(ch, 'upper'))), { target: ch, caseKey: 'upper' }).reason, ch).not.toBe('mirror');
    }
    expect(recognize(mirrored(copy(print('Т', 'upper'))), { target: 'Т', caseKey: 'upper' }).ok).toBe(true);
  });

  it('says when a letter is much too small or too big for the lines', () => {
    expect(recognize(byScale(copy(print('Н', 'upper')), 0.35), { target: 'Н', caseKey: 'upper' }).reason).toBe('small');
    expect(recognize(byScale(copy(print('Н', 'lower')), 2.2), { target: 'Н', caseKey: 'lower' }).reason).toBe('big');
  });

  it('says what another letter it looks like', () => {
    const r = recognize(copy(print('О', 'upper')), { target: 'Т', caseKey: 'upper' });
    expect(r).toMatchObject({ ok: false, reason: 'other', best: 'О' });
  });

  it('knows the single-storey а too', () => {
    const a = [
      Array.from({ length: 40 }, (_, i) => [197 + 28 * Math.cos((i / 39) * 2 * Math.PI), 175 + 45 * Math.sin((i / 39) * 2 * Math.PI)]),
      [[226, 132], [226, 220]],
    ];
    expect(recognize(a, { target: 'А', caseKey: 'lower' }).ok).toBe(true);
  });
});
