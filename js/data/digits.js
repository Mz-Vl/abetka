import { SLANT_K, buildStroke } from '../geometry/stroke.js';
import { createSvgElement } from '../render/svg.js';
import { normalizeStrokesPair } from './letters.js';

/**
 * Digits 0–9 as in a first-grade maths copybook: a digit is written in a square cell
 * of the squared notebook, the full cell high and about half a cell wide, with the same slant as letters.
 *
 * Design coordinates: y = 0 — bottom of the cell, y = 1 — top of the cell; x = 0 — middle of the cell,
 * one unit = one cell. The slant is added automatically for the handwritten form (shear around the middle),
 * so a "vertical" stroke in the data becomes a slanted one. 'C' marks a sharp corner, as for letters.
 */
export const CELL_PX = 110;
export const DIGIT_CELL = { left: 125, right: 235, top: 105, bottom: 215 };
const CENTER_X = (DIGIT_CELL.left + DIGIT_CELL.right) / 2;

export function digitToScreen(p, slant) {
  const shear = slant ? (p[1] - 0.5) * CELL_PX * SLANT_K : 0;
  return [CENTER_X + p[0] * CELL_PX + shear, DIGIT_CELL.bottom - p[1] * CELL_PX];
}

/** The order digits are learned in at school: 1 … 9, then 0. */
export const DIGIT_ORDER = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
export const DIGIT_WORDS = {
  0: 'нуль', 1: 'один', 2: 'два', 3: 'три', 4: 'чотири', 5: 'п’ять', 6: 'шість', 7: 'сім', 8: 'вісім', 9: 'дев’ять',
};

// Points of the handwritten digits (before the slant). Each stroke: [label, hint, points].
const ZERO = [[0.05, 1], [-0.13, 0.94], [-0.23, 0.66], [-0.22, 0.26], [-0.09, 0.02], [0.09, 0.02], [0.21, 0.3], [0.22, 0.72], [0.15, 0.95], [0.05, 1]];
const SIX = [[0.21, 0.93], [0.07, 1], [-0.1, 0.93], [-0.21, 0.68], [-0.23, 0.32], [-0.15, 0.07], [0.01, 0], [0.16, 0.07], [0.22, 0.26], [0.15, 0.45], [-0.01, 0.51], [-0.16, 0.44], [-0.23, 0.28]];
const EIGHT = [[0.17, 0.85], [0.06, 0.99], [-0.11, 0.97], [-0.19, 0.83], [-0.11, 0.64], [0.07, 0.49], [0.21, 0.29], [0.16, 0.06], [-0.01, 0], [-0.18, 0.07], [-0.22, 0.28], [-0.09, 0.47], [0.08, 0.62], [0.18, 0.78], [0.17, 0.86]];
const NINE_OVAL = [[0.21, 0.8], [0.12, 0.97], [-0.05, 1], [-0.19, 0.9], [-0.22, 0.71], [-0.11, 0.56], [0.06, 0.54], [0.18, 0.64], [0.22, 0.8]];
const THREE = [[-0.2, 0.84], [-0.07, 0.97], [0.09, 0.99], [0.2, 0.87], [0.17, 0.67], [-0.02, 0.55], 'C', [0.16, 0.46], [0.23, 0.26], [0.13, 0.05], [-0.06, 0], [-0.23, 0.12]];
const FIVE_BELLY = [[-0.16, 1], [-0.21, 0.56], 'C', [-0.05, 0.62], [0.13, 0.58], [0.23, 0.38], [0.2, 0.13], [0.04, 0], [-0.13, 0.02], [-0.23, 0.13]];

export const DIGIT_SPECS = {
  1: {
    s: [['Злам і паличка', 'навскіс угору до кута клітинки, потім паличка вниз', [[-0.22, 0.6], [0.13, 1], 'C', [0.13, 0]]]],
  },
  2: {
    s: [['Шийка, хвилька, основа', 'дуга вгорі, навскіс униз у кут, потім по низу праворуч',
      [[-0.22, 0.74], [-0.14, 0.92], [0.02, 1], [0.18, 0.93], [0.22, 0.75], [0.14, 0.53], [-0.05, 0.28], [-0.23, 0], 'C', [0.25, 0]]]],
  },
  3: {
    s: [['Два півовали', 'півовал до середини, потім більший півовал донизу', THREE]],
  },
  4: {
    s: [
      ['Кут', 'від верху вниз за середину, потім праворуч', [[-0.17, 1], [-0.24, 0.42], 'C', [0.27, 0.42]]],
      ['Довга паличка', 'довга паличка від верху до самого низу', [[0.13, 1], [0.13, 0]]],
    ],
    // printed 4: a closed triangle, as in books
    p: [[[0.13, 1], [-0.25, 0.3], 'C', [0.27, 0.3]], [[0.13, 1], [0.13, 0]]],
  },
  5: {
    s: [
      ['Паличка й півовал', 'паличка до середини, потім півовал донизу', FIVE_BELLY],
      ['Прапорець', 'від верху палички — риска праворуч', [[-0.16, 1], [0.24, 1]]],
    ],
  },
  6: {
    s: [['Дуга й петля', 'дуга вліво й донизу, а внизу — маленький овал', SIX]],
  },
  7: {
    // the stick follows the writing slant (as the sticks of 1 and 4); the top line is long
    s: [['Риска й паличка', 'риска по верху праворуч, потім навскіс донизу', [[-0.32, 1], [0.27, 1], 'C', [0.21, 0]]]],
    // printed 7: an upright top line and a slanted stick, as in books
    p: [[[-0.22, 1], [0.25, 1], 'C', [-0.05, 0]]],
  },
  8: {
    s: [['Дві петлі', 'вгорі вліво, навскіс униз, нижня петля і вгору до початку', EIGHT]],
  },
  9: {
    s: [
      ['Овал і хвостик', 'овал угорі, потім паличка з хвостиком донизу',
        [...NINE_OVAL, 'C', [0.2, 0.5], [0.13, 0.18], [0.02, 0.02], [-0.13, 0], [-0.23, 0.1]]],
    ],
  },
  0: {
    s: [['Овал', 'від верху вліво й донизу, обведи овал до початку', ZERO]],
  },
};

const build = (spec, slant) => buildStroke(spec, slant, 0.5, 'digit', (p) => digitToScreen(p, slant));

/**
 * Trainer data for each digit, in the same shape as a letter form (see ALPHABET_DATA[ch].uppercase):
 * printed strokes morph into the slanted handwritten ones, then the strokes are shown and traced.
 */
export const DIGIT_DATA = {};
Object.entries(DIGIT_SPECS).forEach(([d, spec]) => {
  const printSpecs = spec.p || spec.s.map(([, , pts]) => pts);
  const print = printSpecs.map((pts) => build(pts, false));
  const script = spec.s.map(([label, hint, pts], i) => ({
    label: `${i + 1}. ${label}`,
    hint: `Крок ${i + 1}: ${hint}`,
    pts: build(pts, true),
  }));
  const norm = normalizeStrokesPair(print, script);
  const word = DIGIT_WORDS[d];
  DIGIT_DATA[d] = {
    digit: d,
    word,
    title: `Цифра ${d}`,
    morphStartHint: `Друкована цифра ${d} — «${word}». Зараз вона стане писаною!`,
    morphStartSpeech: `Це друкована цифра ${word}. Дивись, як вона стає писаною!`,
    morphDoneHint: `Писана цифра ${d} — «${word}». Пишемо її в клітинці!`,
    morphDoneSpeech: `Це та сама цифра ${word}, тільки писана. У зошиті її пишемо в клітинці.`,
    printStrokes: norm.printStrokes,
    scriptStrokes: norm.scriptStrokes,
    activeScriptStrokes: norm.scriptStrokes.filter((st) => !st.isCollapseHelper),
  };
});

/**
 * Squared notebook ("зошит у клітинку"): cell lines every CELL_PX, aligned with the digit's cell,
 * which is outlined a little darker so the child sees where the digit lives.
 */
export function renderCellGrid(svgEl, x0 = 0, width = 360, y0 = 0, height = 320) {
  const g = createSvgElement('g', { class: 'cell-grid' });
  // the canvas can be wider or taller than the viewBox (preserveAspectRatio="meet"): cover a margin around it
  const M = 2 * CELL_PX;
  const [xa, xb, ya, yb] = [x0 - M, x0 + width + M, y0 - M, y0 + height + M];
  const first = (from, origin) => origin - Math.ceil((origin - from) / CELL_PX) * CELL_PX;
  for (let x = first(xa, DIGIT_CELL.left); x <= xb; x += CELL_PX) {
    g.appendChild(createSvgElement('line', { x1: x, y1: ya, x2: x, y2: yb, stroke: '#bcd3ec', 'stroke-width': 1.6 }));
  }
  for (let y = first(ya, DIGIT_CELL.top); y <= yb; y += CELL_PX) {
    g.appendChild(createSvgElement('line', { x1: xa, y1: y, x2: xb, y2: y, stroke: '#bcd3ec', 'stroke-width': 1.6 }));
  }
  g.appendChild(createSvgElement('rect', {
    x: DIGIT_CELL.left, y: DIGIT_CELL.top, width: CELL_PX, height: CELL_PX,
    fill: 'none', stroke: '#7ea6d4', 'stroke-width': 2.4, rx: 1,
  }));
  svgEl.appendChild(g);
}
