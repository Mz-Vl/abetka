import { APOSTROPHE } from '../data/apostrophe.js';
import { LETTER_SPECS } from '../data/letter-specs.js';
import { SLANT_K, buildStroke } from './stroke.js';

export const ENTRY_HOOK_LETTERS = new Set([]);
export const LOW_ENTRY_LETTERS = new Set(['л', 'м', 'в', 'я']);
// Letter variants used when joining (e.g. "в" and "б" end at the top and exit right to the next letter)
export const CONNECT_VARIANTS = {};
// after these letters the next one is written separately (no bottom-right exit to join from);
// capitals Г, Ґ, Р, Ф end on the left or at the top, so in copybooks they are not joined either
export const NO_EXIT_LETTERS = new Set(['ґ', 'Г', 'Ґ', 'Р', 'Ф']);
// Letters starting with an oval: the join goes to the nearest (left) part of the oval, not through the letter
export const OVAL_START_LETTERS = new Set(['а', 'о', 'д', 'с', 'є', 'б', 'ф']);

// Apostrophe in design units (y = 1 is the mid line): a small comma-like stroke from the top down-left
export const APOSTROPHE_SPEC = [[0.05, 1.62], [0.07, 1.48], [0.03, 1.32], [-0.06, 1.18]];

export function buildWordItems(word) {
  const pointsOf = (spec) => spec.filter(p => p !== 'C');
  const shift = (spec, dx) => spec.map(p => (p === 'C' ? p : [p[0] + dx, p[1]]));
  const norm = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
  const GAP = 0.2;
  const letters = [...word];
  const items = [];
  const later = [];
  let cursorX = 0;
  let exit = null;
  let prevBody = [];

  letters.forEach((ch, i) => {
    if (ch === APOSTROPHE) {
      // A short stroke above the row, between two letters that are NOT joined; written after the word,
      // like the dots of «ї»
      // compare in slanted space at the apostrophe's height, so it clears tall letters like «в», «б»
      const atHeight = (pt) => pt[0] + (pt[1] - APOSTROPHE_SPEC[0][1]) * SLANT_K;
      const clear = prevBody.length ? Math.max(...prevBody.map(atHeight)) + 0.1 : cursorX;
      const x = Math.max(cursorX + 0.02, clear);
      later.push({ kind: 'letter', spec: APOSTROPHE_SPEC.map(([px, py]) => [px + x, py]), li: i, ch });
      // the next letter sits lower than the apostrophe, so add the slant offset between the two heights
      cursorX = x + 0.02 + (APOSTROPHE_SPEC[APOSTROPHE_SPEC.length - 1][1] - 0.5) * SLANT_K;
      exit = null;
      return;
    }
    const raw = LETTER_SPECS[ch.toUpperCase()];
    if (!raw) return;
    // A capital (e.g. at the start of a name) uses the script capital shape; both cases share one scale
    const isCapital = ch !== ch.toLowerCase();
    const specs = (isCapital ? raw.U : raw.l).s.map(s => s[2].slice());
    const marks = specs.map((sp, k) => pointsOf(sp).length === 1 || (ch.toLowerCase() === 'й' && k === 1));
    if (i < letters.length - 1 && CONNECT_VARIANTS[ch]) specs[0] = CONNECT_VARIANTS[ch];
    if (exit && ENTRY_HOOK_LETTERS.has(ch)) specs[0] = specs[0].slice(2);
    if (exit && LOW_ENTRY_LETTERS.has(ch)) specs[0] = specs[0].slice(1);

    const body = specs.filter((_, k) => !marks[k]).flatMap(pointsOf);
    const minX = Math.min(...body.map(p => p[0]));
    const maxX = Math.max(...body.map(p => p[0]));
    const dx = i === 0 ? -minX : cursorX + GAP - minX;
    const placed = specs.map(sp => shift(sp, dx));
    cursorX = maxX + dx;
    prevBody = placed.filter((_, k) => !marks[k]).flatMap(pointsOf);

    if (exit) {
      const first = pointsOf(placed[0]);
      const P = exit.p, tP = exit.t;
      let Q = first[0];
      let tQ = norm([first[1][0] - Q[0], first[1][1] - Q[1]]);
      if (tQ[1] < -0.3) tQ = norm([0.35, 1]);
      if (OVAL_START_LETTERS.has(ch)) {
        // nearest point on the left part of the first element within the row
        const body = placed.filter((_, k) => !marks[k]).flatMap(pointsOf);
        const leftX = Math.min(...body.map(pt => pt[0]));
        const dense = [];
        first.forEach((pt, k) => {
          if (k === 0) { dense.push(pt); return; }
          const a = first[k - 1];
          for (let t = 1; t <= 6; t++) dense.push([a[0] + (pt[0] - a[0]) * t / 6, a[1] + (pt[1] - a[1]) * t / 6]);
        });
        const candidates = dense.filter(pt => pt[1] > 0.22 && pt[1] < 0.78 && pt[0] < leftX + 0.25);
        if (candidates.length) {
          Q = candidates.reduce((best, pt) => (Math.hypot(pt[0] - P[0], pt[1] - P[1]) < Math.hypot(best[0] - P[0], best[1] - P[1]) ? pt : best));
          tQ = norm([Q[0] - P[0] + 0.15, Q[1] - P[1]]);
        }
      }
      const dist = Math.hypot(Q[0] - P[0], Q[1] - P[1]);
      if (dist > 0.04) {
        const c1 = [P[0] + tP[0] * dist * 0.45, P[1] + tP[1] * dist * 0.45];
        const c2 = [Q[0] - tQ[0] * dist * 0.45, Q[1] - tQ[1] * dist * 0.45];
        const join = [];
        for (let k = 0; k <= 10; k++) {
          const t = k / 10, u = 1 - t;
          join.push([
            u * u * u * P[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * Q[0],
            u * u * u * P[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * Q[1]
          ]);
        }
        items.push({ kind: 'join', spec: join, li: i, ch });
      }
    }

    let exitIdx = -1, exitX = -Infinity;
    placed.forEach((sp, k) => {
      if (marks[k]) { later.push({ kind: pointsOf(sp).length === 1 ? 'dot' : 'letter', spec: sp, li: i, ch }); return; }
      items.push({ kind: 'letter', spec: sp, li: i, ch });
      const pts = pointsOf(sp);
      if (pts[pts.length - 1][0] > exitX) { exitX = pts[pts.length - 1][0]; exitIdx = k; }
    });
    // Bottom join: the line to the next letter always leaves at the bottom right, near the base line.
    // If a letter ends at the top (о, б, в, ь, ю…), the join starts from its bottom-right edge.
    const ep = pointsOf(placed[exitIdx]);
    const a = ep[ep.length - 2];
    let b = ep[ep.length - 1];
    let t = norm([b[0] - a[0], b[1] - a[1]]);
    if (t[0] < 0.2) t = norm([1, 0.12]);
    const bodyPts = placed.filter((_, k) => !marks[k]).flatMap(pointsOf);
    // measure the right edge within the row only (ignoring ascenders)
    const rowPts = bodyPts.filter(pt => pt[1] < 0.75);
    const rightX = Math.max(...(rowPts.length ? rowPts : bodyPts).map(pt => pt[0]));
    if (NO_EXIT_LETTERS.has(ch)) { exit = null; return; }
    if (b[1] > 0.45 || b[0] < rightX - 0.15) {
      // densely sample the outline to find the bottom-right edge
      const dense = [];
      placed.filter((_, k) => !marks[k]).forEach(sp => {
        const pp = pointsOf(sp);
        pp.forEach((pt, k) => {
          if (k === 0) { dense.push(pt); return; }
          const q = pp[k - 1];
          for (let m = 1; m <= 6; m++) dense.push([q[0] + (pt[0] - q[0]) * m / 6, q[1] + (pt[1] - q[1]) * m / 6]);
        });
      });
      let low = dense.filter(pt => pt[1] > 0.06 && pt[1] < 0.42);
      if (!low.length) low = dense.filter(pt => pt[1] >= 0 && pt[1] < 0.6);
      if (low.length) {
        b = low.reduce((best, pt) => (pt[0] + pt[1] * 0.15 > best[0] + best[1] * 0.15 ? pt : best));
        t = norm([1, 0.35]);
      }
      // nothing to join from at the bottom right (as in "ґ") — write the next letter separately
      if (!low.length || b[0] < rightX - 0.4) { exit = null; return; }
    }
    exit = { p: b, t };
  });

  // center the word
  const all = items.concat(later).flatMap(it => pointsOf(it.spec));
  const minX = Math.min(...all.map(p => p[0] + (p[1] - 0.5) * SLANT_K));
  const maxX = Math.max(...all.map(p => p[0] + (p[1] - 0.5) * SLANT_K));
  const cx = (minX + maxX) / 2;
  return items.concat(later).map(it => ({ kind: it.kind, li: it.li, ch: it.ch, pts: buildStroke(shift(it.spec, -cx), true, 0.5) }));
}

// Tracing moves for a word: each letter separately (same moves as the standalone letter),
// and a join is written together with the letter it leads to. Several letters never merge into one move.
export function mergeContinuousStrokes(items) {
  const close = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 2;
  const merged = [];
  for (let k = 0; k < items.length; k++) {
    const it = items[k];
    if (it.kind === 'join') {
      const next = items[k + 1];
      if (next && next.kind === 'letter' && next.li === it.li && close(it.pts[it.pts.length - 1], next.pts[0])) {
        merged.push({ kind: 'letter', li: next.li, ch: next.ch, pts: it.pts.concat(next.pts.slice(1)), parts: [it, next] });
        k++;
        continue;
      }
      // the join touches the letter from the side (e.g. the oval of "а") — append it to the previous letter
      const prev = merged[merged.length - 1];
      if (prev && prev.kind === 'letter' && close(prev.pts[prev.pts.length - 1], it.pts[0])) {
        prev.pts = prev.pts.concat(it.pts.slice(1));
        prev.parts.push(it);
        prev.exitTo = it.ch;
        continue;
      }
      merged.push({ kind: 'join', li: it.li, ch: it.ch, pts: it.pts.slice(), parts: [it] });
      continue;
    }
    merged.push({ kind: it.kind, li: it.li, ch: it.ch, pts: it.pts.slice(), parts: [it] });
  }
  // number the moves within each letter
  const totals = {};
  merged.forEach(m => { if (m.kind !== 'join') totals[m.li] = (totals[m.li] || 0) + 1; });
  const seen = {};
  merged.forEach(m => {
    if (m.kind === 'join') return;
    seen[m.li] = (seen[m.li] || 0) + 1;
    m.stepInLetter = seen[m.li];
    m.stepsInLetter = totals[m.li];
  });
  return merged;
}

