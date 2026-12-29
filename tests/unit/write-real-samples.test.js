import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { recognize, setOwnTemplates } from '../../js/recognize/printed.js';

/**
 * The recognizer on real writing: one child's samples, exported from the settings («Зразки письма»), written in the
 * cells of «Письмо» (a letter on the whole sheet, a syllable or a word a cell of CELL for each letter).
 */
const { samples } = JSON.parse(readFileSync(new URL('./fixtures/write-samples.json', import.meta.url), 'utf8'));
const W = 360;
const CELL = 120;
const shifted = (strokes, dx) => strokes.map((s) => s.map(([x, y]) => [x + dx, y]));

/** The strokes of each cell, moved onto the letter canvas, as the trainer does. */
function cellsOf(s) {
  const letter = s.kind === 'letters';
  const w = letter ? W : CELL;
  const cells = s.cells.map(() => []);
  for (const st of s.strokes) {
    const xs = st.map((p) => p[0]);
    const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
    cells[Math.max(0, Math.min(s.cells.length - 1, Math.floor(mid / w)))].push(st);
  }
  return letter ? cells : cells.map((list, i) => shifted(list, W / 2 - (i + 0.5) * CELL));
}

const check = (s, strict) => cellsOf(s).map((st, i) => recognize(st, { target: s.cells[i].letter, caseKey: s.cells[i].caseKey, strict }));
const name = (s) => `${s.kind} «${s.text}»`;

describe('recognizer on a child’s real writing', () => {
  setOwnTemplates({});

  it('the ordinary check takes the writing the grown-up called right more often than before (a tip ended early is forgiven)', () => {
    const right = samples.filter((s) => s.verdict === 'right');
    const taken = right.filter((s) => check(s, false).every((r) => r.ok)).map(name);
    // was 3 of 16 before a tip was forgiven: «ніс», «рука» and «мама»'s last «а» are taken now
    expect(taken).toEqual(expect.arrayContaining(['words «ніс»', 'words «рука»', 'words «фарба»', 'letters «і»', 'letters «ь»']));
    expect(taken.length).toBeGreaterThanOrEqual(5);
  }, 60_000);

  it('the strict check forgives no tip: it takes no more than before', () => {
    const taken = samples.filter((s) => check(s, true).every((r) => r.ok)).length;
    expect(taken).toBeLessThanOrEqual(9);
  }, 60_000);

  it('a letter is not taken for one of the letters nearest to it', () => {
    const wrong = [];
    for (const s of samples) {
      cellsOf(s).forEach((st, i) => {
        const { letter, caseKey } = s.cells[i];
        const r = recognize(st, { target: letter, caseKey });
        for (const { letter: other } of r.ranking.filter((x) => x.letter !== letter).slice(0, 4)) {
          if (recognize(st, { target: other, caseKey }).ok) wrong.push(`${s.text}[${i}]→${other}`);
        }
      });
    }
    // «сом» once written as «сип» (и and п are right there); a narrow «а» of «мама» like «в» — known, not more
    expect(wrong.sort()).toEqual(['мама[1]→В', 'сом[1]→И', 'сом[2]→П']);
  }, 60_000);
});
