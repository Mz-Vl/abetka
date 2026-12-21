import { describe, expect, it } from 'vitest';
import { makeNeighbors, neighborHint, neighborOf, neighborsQuestion, neighborsRightSpeech, sideQuestion } from '../../js/data/neighbors.js';
import {
  IS_ALSO, SHAPES_MAX_TARGETS, SHAPES_MIN_TARGETS, SHAPES_TOTAL, SHAPE_KINDS, SHAPE_SETS, SHAPE_SET_KEYS, makeShapesTask, shade, shapeSet, shapeRight, shapeSvg, shapeWrong,
  shapesDone, shapesQuestion, targetsOf,
} from '../../js/data/shapes.js';

const seq = (...xs) => { let i = 0; return () => xs[i++ % xs.length]; };

describe('neighbours of a number («Сусіди числа»)', () => {
  it('within 10: 1–9, within 20: 11–19 — both neighbours are in the range; every number comes up', () => {
    const s10 = new Set();
    const s20 = new Set();
    for (let k = 0; k < 400; k++) {
      s10.add(makeNeighbors(Math.random, null, 10).n);
      s20.add(makeNeighbors(Math.random, null, 20).n);
    }
    expect([...s10].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect([...s20].sort((a, b) => a - b)).toEqual([11, 12, 13, 14, 15, 16, 17, 18, 19]);
  });

  it('never the same number twice in a row', () => {
    expect(makeNeighbors(seq(0.99), { n: 9 }, 10).n).toBe(1);
    expect(makeNeighbors(seq(0), { n: 11 }, 20).n).toBe(12);
  });

  it('the neighbours, the questions and the praise', () => {
    expect(neighborOf({ n: 7 }, 'before')).toBe(6);
    expect(neighborOf({ n: 7 }, 'after')).toBe(8);
    expect(neighborsQuestion({ n: 7 })).toBe('Назви сусідів числа сім.');
    expect(sideQuestion({ n: 7 }, 'before')).toEqual({ text: 'Яке число стоїть перед числом 7?', speech: 'Яке число стоїть перед числом сім?' });
    expect(sideQuestion({ n: 15 }, 'after')).toEqual({ text: 'Яке число стоїть після числа 15?', speech: 'Яке число стоїть після числа п’ятнадцять?' });
    expect(neighborsRightSpeech({ n: 10 })).toBe('Правильно! Сусіди числа десять — дев’ять і одинадцять.');
  });

  it('a hint never tells the neighbour: count first, then one less / one more; the number itself is named so', () => {
    expect(neighborHint({ n: 7 }, 'before', 5, 1)).toEqual({ text: 'Ні. Порахуй: яке число стоїть перед 7, коли рахуємо по порядку?', speech: 'Ні. Порахуй по порядку.' });
    expect(neighborHint({ n: 7 }, 'before', 5, 2)).toEqual({ text: 'Ні. Число перед 7 — на 1 менше.', speech: 'Ні. Воно на 1 менше.' });
    expect(neighborHint({ n: 7 }, 'after', 9, 2).text).toBe('Ні. Число після 7 — на 1 більше.');
    expect(neighborHint({ n: 7 }, 'after', 7, 1)).toEqual({ text: 'Ні, 7 — це саме число. Шукаємо його сусіда.', speech: 'Ні, це саме число.' });
    for (let n = 1; n <= 19; n++) {
      for (const side of ['before', 'after']) {
        for (const m of [1, 2, 3]) {
          const { text, speech } = neighborHint({ n }, side, 0, m);
          const right = String(neighborOf({ n }, side));
          expect((text + speech).match(/\d+/g).filter((x) => x === right && right !== '1')).toEqual([]);
        }
      }
    }
  });
});

describe('shapes («Фігури»)', () => {
  it('eight shapes, 2–4 of the kind asked, the others of other kinds; never the same kind twice in a row', () => {
    for (let k = 0; k < 300; k++) {
      const prev = SHAPE_SETS.basic[k % 4];
      const t = makeShapesTask(Math.random, prev);
      expect(t.kind).not.toBe(prev);
      expect(t.items).toHaveLength(SHAPES_TOTAL);
      const n = targetsOf(t);
      expect(n).toBeGreaterThanOrEqual(SHAPES_MIN_TARGETS);
      expect(n).toBeLessThanOrEqual(SHAPES_MAX_TARGETS);
      // a square is a rectangle too: no squares when the rectangles are asked
      if (t.kind === 'rectangle') expect(t.items.some((it) => it.kind === 'square')).toBe(false);
      // a square turned far would look like a rhombus; a circle is never turned
      for (const it of t.items) {
        if (it.kind === 'square') expect(Math.abs(it.turn)).toBeLessThanOrEqual(10);
        if (it.kind === 'circle') expect(it.turn).toBe(0);
      }
    }
  });

  it('squares are asked among rectangles (telling them apart is the point); all kinds and target counts come up', () => {
    const kinds = new Set();
    const counts = new Set();
    let squaresWithRects = false;
    for (let k = 0; k < 300; k++) {
      const t = makeShapesTask();
      kinds.add(t.kind);
      counts.add(targetsOf(t));
      if (t.kind === 'square' && t.items.some((it) => it.kind === 'rectangle')) squaresWithRects = true;
    }
    expect([...kinds].sort()).toEqual([...SHAPE_SETS.basic].sort());
    expect([...counts].sort()).toEqual([2, 3, 4]);
    expect(squaresWithRects).toBe(true);
  });

  it('each shape is drawn in a 100×100 box: a circle, a square (sides equal), a long rectangle, a triangle', () => {
    expect(shapeSvg({ kind: 'circle', size: 1, turn: 0 })).toEqual({ tag: 'circle', attrs: { cx: 50, cy: 50, r: 40 } });
    const sq = shapeSvg({ kind: 'square', size: 0.5, turn: 5 });
    expect(sq.tag).toBe('rect');
    expect(sq.attrs.width).toBe(sq.attrs.height);
    expect(sq.attrs.transform).toBe('rotate(5 50 50)');
    for (const variant of [0, 1, 2]) {
      const { attrs } = shapeSvg({ kind: 'rectangle', size: 1, turn: 0, variant });
      expect(attrs.width / attrs.height).toBeGreaterThanOrEqual(1.6); // never near a square
      expect(attrs.transform).toBeUndefined();
      const tri = shapeSvg({ kind: 'triangle', size: 1, turn: 90, variant });
      expect(tri.tag).toBe('polygon');
      const pts = tri.attrs.points.split(' ').map((p) => p.split(',').map(Number));
      expect(pts).toHaveLength(3);
      for (const [x, y] of pts) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(100);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(100);
      }
    }
  });

  it('the sets: «Прості» by default; each set asks and shows only its own kinds, all of them come up', () => {
    expect(shapeSet('x')).toBe('basic');
    expect(SHAPE_SET_KEYS).toEqual(['basic', 'flat', 'solid']);
    for (const set of SHAPE_SET_KEYS) {
      const kinds = new Set();
      for (let k = 0; k < 400; k++) {
        const t = makeShapesTask(Math.random, null, set);
        kinds.add(t.kind);
        for (const it of t.items) expect(SHAPE_SETS[set]).toContain(it.kind);
      }
      expect([...kinds].sort()).toEqual([...SHAPE_SETS[set]].sort());
    }
    for (const kind of Object.keys(SHAPE_KINDS)) expect(SHAPE_SET_KEYS.some((set) => SHAPE_SETS[set].includes(kind))).toBe(true);
  });

  it('a shape that is the asked kind as well is never shown as a wrong one (a square among rhombi, a cube among parallelepipeds)', () => {
    expect(IS_ALSO.square).toEqual(['rectangle', 'rhombus', 'parallelogram']);
    expect(IS_ALSO.cube).toEqual(['cuboid']);
    const seen = { squareAmongRhombi: false, rhombusAmongSquares: false, cubeAmongCuboids: false };
    for (let k = 0; k < 2000; k++) {
      for (const set of ['flat', 'solid']) {
        const t = makeShapesTask(Math.random, null, set);
        for (const it of t.items) if (it.kind !== t.kind) expect(IS_ALSO[it.kind] || [], `${it.kind} among ${t.kind}`).not.toContain(t.kind);
        const has = (kind) => t.items.some((it) => it.kind === kind);
        if (t.kind === 'square' && has('rhombus')) seen.rhombusAmongSquares = true;
        if (t.kind === 'rhombus' && has('square')) seen.squareAmongRhombi = true;
        if (t.kind === 'cuboid' && has('cube')) seen.cubeAmongCuboids = true;
        // solids stand upright; a rhombus barely turns, like a square
        for (const it of t.items) {
          if (set === 'solid') expect(it.turn).toBe(0);
          if (it.kind === 'rhombus') expect(Math.abs(it.turn)).toBeLessThanOrEqual(10);
        }
      }
    }
    expect(seen).toEqual({ squareAmongRhombi: false, rhombusAmongSquares: true, cubeAmongCuboids: false });
  });

  it('the new flat shapes: an oval never near a circle, a rhombus never near a square, polygons with their corners', () => {
    const corners = (svg) => svg.attrs.points.split(' ').length;
    for (const variant of [0, 1, 2]) {
      const oval = shapeSvg({ kind: 'oval', size: 1, turn: 0, variant });
      expect(oval.tag).toBe('ellipse');
      expect(oval.attrs.rx / oval.attrs.ry).toBeGreaterThan(1.45);
      const rh = shapeSvg({ kind: 'rhombus', size: 1, turn: 0, variant });
      const [[, top], [right], [, bottom], [left]] = rh.attrs.points.split(' ').map((p) => p.split(',').map(Number));
      expect((right - left) / (bottom - top)).toBeLessThanOrEqual(0.75);
      expect(corners(shapeSvg({ kind: 'trapezoid', size: 1, turn: 0, variant }))).toBe(4);
      expect(corners(shapeSvg({ kind: 'parallelogram', size: 1, turn: 0, variant }))).toBe(4);
    }
    expect(corners(shapeSvg({ kind: 'pentagon', size: 1, turn: 0 }))).toBe(5);
    expect(corners(shapeSvg({ kind: 'hexagon', size: 1, turn: 0 }))).toBe(6);
  });

  it('solids are drawn as faces, lighter on top and darker on the side; a ball has a shine', () => {
    for (const kind of SHAPE_SETS.solid) {
      for (const variant of [0, 1, 2]) {
        const svg = shapeSvg({ kind, size: 1, turn: 0, variant });
        expect(svg.tag, kind).toBe('g');
        expect(svg.parts.length, kind).toBeGreaterThanOrEqual(2);
        for (const part of svg.parts) expect(['base', 'light', 'dark', 'shine', 'shadow']).toContain(part.shade);
      }
    }
    expect(shapeSvg({ kind: 'cube', size: 1, turn: 0 }).parts.map((p) => p.shade)).toEqual(['base', 'light', 'dark']);
    expect(shapeSvg({ kind: 'ball', size: 1, turn: 0 }).parts.map((p) => p.shade)).toEqual(['base', 'shine', 'shadow']);
    expect(shade('#808080', 'base')).toBe('#808080');
    expect(shade('#808080', 'light')).toBe('#acacac');
    expect(shade('#808080', 'dark')).toBe('#5a5a5a');
  });

  it('what is said', () => {
    expect(shapesQuestion({ kind: 'triangle' })).toBe('Знайди всі трикутники.');
    expect(shapeWrong('square')).toBe('Ні, це квадрат.');
    expect(shapeRight('circle')).toBe('Круг!');
    expect(shapesDone({ kind: 'rectangle' })).toBe('Молодець! Усі прямокутники знайдено.');
    expect(shapesQuestion({ kind: 'ball' })).toBe('Знайди всі кулі.');
    expect(shapeRight('pentagon')).toBe('П’ятикутник!');
    expect(shapeWrong('cuboid')).toBe('Ні, це паралелепіпед.');
  });
});
