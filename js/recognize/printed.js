import { RAW_LETTERS_SHAPES } from '../data/letters.js';
import { UKRAINIAN_ALPHABET_ORDER } from '../data/alphabet.js';

/**
 * Recognizes a printed letter written by hand («Письмо»), strictly enough that a wrong or unfinished letter is not
 * taken, without the internet or a library.
 *
 * The core is the $P point-cloud recognizer (Vatavu, Anthony, Wobbrock 2012): the strokes become a cloud of points,
 * so the order and direction of the strokes do not matter — printed letters have no fixed order. The cloud is
 * compared with the printed forms the app already draws (RAW_LETTERS_SHAPES[…].print) and a few more ways children
 * write them (VARIANTS). On top of the nearest template, a letter is taken only when:
 *   - it is the asked one, near enough (MAX_DISTANCE), and no other letter about as near (MARGIN) fits as well;
 *   - nothing is missing: almost every point of the template has a written point near it (COVERAGE) — the breve of
 *     «й», the tail of «щ», the dots of «ї» are small in the cloud, so a $P distance alone would let them go;
 *   - nothing is extra: almost every written point is near the template, run by run as well;
 *   - its size fits the lines: a small letter between the base and the mid line, a capital up to the top (SIZE).
 * Written the other way round («Я» looking right) it says so (reason 'mirror').
 *
 * Points are [x, y] in the canvas (viewBox 360 × 320, the lines of js/config/grid.js).
 */

export const CLOUD_POINTS = 48;
const DENSE_POINTS = 120;
/** A part checked on its own: this many points of the dense cloud along a stroke (about a twelfth of a letter). */
const RUN = 6;
/** A part counts as written (or as on the letter) when this share of its points is near. */
const RUN_SHARE = 0.6;
/** A stroke of at least this many runs is long: its tips may be forgiven (TIPS). */
const MIN_TIP_RUNS = 4;
/** A dot (a tap) counts as this many points of the cloud, so «ї» is not the same cloud as «і». */
const DOT_WEIGHT = 3;
/** Shorter than this part of the letter's size is a dot (a tap or a short dash). */
const DOT_SHARE = 0.14;
/** A template whose dots are not as many as the written ones is this much farther: «ї» is not «т». */
const DOT_PENALTY = 1.6;

/**
 * The ordinary check forgives a child's finger more than the strict one (THRESHOLDS): a bit farther from the template,
 * a bit less of it covered, the size freer. The parts and the mirror image are told apart the same way.
 */
export const GENTLE = { MAX_DISTANCE: 0.13, NEAR: 0.15, COVERAGE: 0.84, SIZE: [0.45, 2], TIPS: 1 };

export const THRESHOLDS = {
  MAX_DISTANCE: 0.11, // mean distance between matched points, in letter sizes
  MARGIN: 1.25, // the next letter is at least this much farther
  NEAR: 0.13, // a point is «near» within this part of the letter size
  COVERAGE: 0.88,
  SIZE: [0.55, 1.7], // the written height / the template height
  PART: 0.07, // a point farther than this from a letter is a part it has not
  // the ordinary check (GENTLE) forgives one, as real samples of a child's writing showed (tests/unit/fixtures):
  TIPS: 0, // this many runs at the end of a long stroke may be left short (the hook of «а» ended early)
  OWN_PART: 0.03, // a close letter differs by a part when this share of it is beyond the other
  OWN_INK: 0.5,
  // a letter is its own mirror image when this share lies on it (О, Н, Т); the writing is the mirror image when it is
  // this near to it, and by GAP nearer than to the letter
  MIRROR: { NEAR: 0.05, SAME: 0.9, FIT: 0.6, GAP: 0.15 }, // … and the writing has at least this share of that part off the other letter
};

/** Other printed forms children write: [letter, case, strokes in design points like letter-specs]. */
const VARIANTS = {
  // «ɑ»: a round belly and a straight stick (the template is the two-storey «a» of books)
  'а': [[circle(197, 175, 28, 45), [[226, 132], [226, 220]]]],
};

function circle(cx, cy, rx, ry) {
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  return pts;
}

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const pathLength = (s) => s.reduce((sum, p, i) => (i ? sum + dist(s[i - 1], p) : 0), 0);

/** Evenly spaced points along a stroke, by length. */
function resampleStroke(stroke, n) {
  if (n <= 0) return [];
  const len = pathLength(stroke);
  if (stroke.length < 2 || len === 0) return Array.from({ length: n }, () => [stroke[0][0], stroke[0][1]]);
  const step = len / Math.max(1, n - 1);
  const out = [[stroke[0][0], stroke[0][1]]];
  let acc = 0;
  for (let i = 1; i < stroke.length && out.length < n; i++) {
    let prev = stroke[i - 1];
    const cur = stroke[i];
    let d = dist(prev, cur);
    while (acc + d >= step && out.length < n) {
      const t = (step - acc) / d;
      const q = [prev[0] + t * (cur[0] - prev[0]), prev[1] + t * (cur[1] - prev[1])];
      out.push(q);
      prev = q;
      d = dist(prev, cur);
      acc = 0;
    }
    acc += d;
  }
  while (out.length < n) out.push([...stroke[stroke.length - 1]]);
  return out;
}

/** All strokes as one cloud of n points: lines share them by length, a dot gets DOT_WEIGHT. */
export function toCloud(strokes, n = CLOUD_POINTS) {
  const parts = strokes.filter((s) => s.length);
  if (!parts.length) return [];
  const lens = parts.map(pathLength);
  const isDot = dotFlags(parts, lens);
  const dots = isDot.filter(Boolean).length;
  const lineTotal = lens.reduce((sum, l, i) => (isDot[i] ? sum : sum + l), 0);
  const forLines = Math.max(0, n - dots * DOT_WEIGHT);
  // the largest remainder way: the counts add up to n exactly
  const raw = parts.map((_, i) => (isDot[i] ? DOT_WEIGHT : lineTotal ? (forLines * lens[i]) / lineTotal : 0));
  const counts = raw.map(Math.floor);
  let left = n - counts.reduce((a, b) => a + b, 0);
  raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { counts[i] += 1; left -= 1; } });
  return parts.flatMap((s, i) => resampleStroke(s, counts[i]));
}

/** The dense cloud, normalized, and cut into short runs along each stroke: the «parts» checked one by one. */
function partsOf(strokes) {
  const parts = strokes.filter((s) => s.length);
  const flat = normalize(toCloud(parts, DENSE_POINTS));
  // the same counts as toCloud gave: split the flat cloud back by stroke
  const lens = parts.map(pathLength);
  const isDot = dotFlags(parts, lens);
  const lineTotal = lens.reduce((sum, l, i) => (isDot[i] ? sum : sum + l), 0);
  const forLines = Math.max(0, DENSE_POINTS - isDot.filter(Boolean).length * DOT_WEIGHT);
  const raw = parts.map((_, i) => (isDot[i] ? DOT_WEIGHT : lineTotal ? (forLines * lens[i]) / lineTotal : 0));
  const counts = raw.map(Math.floor);
  let left = DENSE_POINTS - counts.reduce((a, b) => a + b, 0);
  raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { counts[i] += 1; left -= 1; } });
  const runs = [];
  let at = 0;
  counts.forEach((c) => {
    const n = Math.ceil(c / RUN);
    for (let k = 0; k < c; k += RUN) {
      const run = flat.slice(at + k, at + Math.min(c, k + RUN));
      // the first or the last run of a long stroke: its tip (a small part — a breve, a dot, a short tail — is not)
      run.tip = n >= MIN_TIP_RUNS && (k === 0 || k + RUN >= c);
      runs.push(run);
    }
    at += c;
  });
  return { flat, runs: runs.filter((r) => r.length) };
}

/** Which strokes are dots: short against the whole letter. */
function dotFlags(parts, lens = parts.map(pathLength)) {
  const b = bbox(parts.flat());
  const size = Math.max(b.w, b.h) || 1;
  return lens.map((l) => l < Math.max(3, DOT_SHARE * size) && parts.length > 1);
}
export const countDots = (strokes) => dotFlags(strokes.filter((s) => s.length)).filter(Boolean).length;

function bbox(points) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of points) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}

/** The cloud moved to its centroid and scaled to size 1 (the larger side of its box): shape only. */
export function normalize(points) {
  const { cx, cy, size } = frameOf(points);
  return points.map(([x, y]) => [(x - cx) / size, (y - cy) / size]);
}

/** Where normalize puts a cloud: its centroid and size. */
function frameOf(points) {
  const b = bbox(points);
  const size = Math.max(b.w, b.h) || 1;
  const cx = points.reduce((s, p) => s + p[0], 0) / points.length;
  const cy = points.reduce((s, p) => s + p[1], 0) / points.length;
  return { cx, cy, size };
}

function cloudDistance(a, b, start) {
  const n = a.length;
  const matched = new Array(n).fill(false);
  let sum = 0;
  let i = start;
  do {
    let min = Infinity, index = -1;
    for (let j = 0; j < n; j++) {
      if (matched[j]) continue;
      const d = dist(a[i], b[j]);
      if (d < min) { min = d; index = j; }
    }
    matched[index] = true;
    sum += (1 - ((i - start + n) % n) / n) * min;
    i = (i + 1) % n;
  } while (i !== start);
  return sum;
}

/** The $P distance of two normalized clouds of the same size, as a mean per point. */
export function greedyDistance(a, b) {
  const n = a.length;
  const step = Math.max(1, Math.floor(Math.sqrt(n)));
  let min = Infinity;
  for (let i = 0; i < n; i += step) min = Math.min(min, cloudDistance(a, b, i), cloudDistance(b, a, i));
  // the weights 1 … 1/n add up to about n/2
  return min / ((n + 1) / 2);
}

/** The part of the points of `from` that have a point of `to` near them. */
function nearShare(from, to, near) {
  let hit = 0;
  for (const p of from) if (to.some((q) => dist(p, q) <= near)) hit += 1;
  return hit / from.length;
}

/**
 * Every part of `a` has `b` near it: most of its points in all (COVERAGE) and at least half of each run — so a small
 * part (the breve of «й», the bar of «є», the tail of «щ») cannot be left out, nor added.
 */
function covers(a, b, lim = THRESHOLDS) {
  const near = lim.NEAR;
  if (nearShare(a.flat, b.flat, near) < lim.COVERAGE) return false;
  const short = a.runs.filter((run) => nearShare(run, b.flat, near) < RUN_SHARE);
  // the ordinary check forgives a tip or so ended early, if it is begun at least
  return short.length <= (lim.TIPS || 0) && short.every((run) => run.tip && nearShare(run, b.flat, near) > 0);
}

/** The points of template `t` that template `o` has not, on the canvas where both are drawn. Cached per pair. */
const ownCache = new Map();
function ownPoints(t, o) {
  const key = `${t.caseKey}:${t.id}:${o.id}`;
  if (!ownCache.has(key)) {
    const near = THRESHOLDS.PART * t.frame.size;
    ownCache.set(key, t.canvas.filter((p) => !o.canvas.some((q) => dist(p, q) <= near)));
  }
  return ownCache.get(key);
}

/**
 * The normalized writing put over template `t` on the canvas, then moved a little so it lies on the template best
 * (a few steps of matching each point to the nearest one): centroids differ when a line of the template is drawn
 * twice, or a part of the writing is missing.
 */
function over(writing, t) {
  if (writing.over?.has(t)) return writing.over.get(t);
  let pts = writing.flat.map(([x, y]) => [t.frame.cx + x * t.frame.size, t.frame.cy + y * t.frame.size]);
  for (let step = 0; step < 3; step++) {
    let dx = 0, dy = 0;
    for (const p of pts) {
      let best = null, min = Infinity;
      for (const q of t.canvas) { const d = dist(p, q); if (d < min) { min = d; best = q; } }
      dx += best[0] - p[0]; dy += best[1] - p[1];
    }
    dx /= pts.length; dy /= pts.length;
    pts = pts.map(([x, y]) => [x + dx, y + dy]);
  }
  (writing.over ||= new Map()).set(t, pts);
  return pts;
}

/**
 * The writing is letter `t` rather than the close letter `o`: the part `t` has beyond `o` (the tail of «щ» beyond
 * «ш», the hook of «ґ» beyond «г») is drawn at its place, and the writing has about as much ink off the shape of `o`.
 */
function hasOwnParts(t, o, writing) {
  const own = ownPoints(t, o);
  const share = own.length / t.canvas.length;
  if (share < THRESHOLDS.OWN_PART) return true;
  const near = THRESHOLDS.PART * t.frame.size;
  const ink = over(writing, t);
  if (nearShare(own, ink, near) < RUN_SHARE) return false;
  // the ink there is the part itself, not the stroke of `o` it hangs from
  const there = ink.filter((p) => own.some((q) => dist(p, q) <= near) && !o.canvas.some((q) => dist(p, q) <= near));
  return there.length >= own.length * THRESHOLDS.OWN_INK;
}

/** A stroke point closer than this (canvas units) to a line already drawn goes over it again. */
const RETRACE = 3;

/**
 * The strokes as a hand draws them: the data draws some letters in one line that goes back over itself (down the
 * stem of «Н» and up again); a child lifts the pen instead. Parts drawn twice are dropped, and a stroke is split
 * where it went over a drawn line. Dots stay.
 */
export function untraced(strokes) {
  const drawn = [];
  const out = [];
  for (const s of strokes) {
    if (pathLength(s) < 1) { out.push(s.map(([x, y]) => [x, y])); continue; }
    const pts = resampleStroke(s, Math.max(2, Math.round(pathLength(s) / 2) + 1));
    let run = [];
    const mine = [];
    pts.forEach((p, i) => {
      // over a line drawn before, or over this stroke's own line farther back
      const again = drawn.some((q) => dist(p, q) < RETRACE) || mine.some((q, j) => j < i - 4 && dist(p, q) < RETRACE);
      mine.push(p);
      if (again) { if (run.length > 2) out.push(run); run = []; return; }
      run.push(p);
    });
    if (run.length > 2) out.push(run);
    drawn.push(...pts);
  }
  return out;
}

/** The strokes flipped left to right in their own box. */
function mirror(strokes) {
  const { x0, x1 } = bbox(strokes.flat());
  return strokes.map((s) => s.map(([x, y]) => [x0 + x1 - x, y]));
}

let cache = null;
function templateSet() {
  if (cache) return cache;
  cache = {};
  for (const caseKey of ['upper', 'lower']) {
    cache[caseKey] = [];
    for (const ch of UKRAINIAN_ALPHABET_ORDER) {
      const shown = caseKey === 'upper' ? ch : ch.toLowerCase();
      const forms = [untraced(RAW_LETTERS_SHAPES[ch][caseKey].print), ...(VARIANTS[shown] || [])];
      for (const strokes of forms) cache[caseKey].push(makeTemplate(ch, strokes, caseKey, cache[caseKey].length));
    }
  }
  return cache;
}

function makeTemplate(letter, strokes, caseKey, id) {
  const all = strokes.flat();
  const canvas = toCloud(strokes, DENSE_POINTS);
  return {
    letter,
    caseKey,
    id,
    canvas,
    frame: frameOf(canvas),
    strokes,
    cloud: normalize(toCloud(strokes)),
    dense: partsOf(strokes),
    ...mirrorOf(strokes),
    dots: countDots(strokes),
    height: bbox(all).h,
  };
}

/** The template mirrored, and whether it looks the same that way (О, Н, Т). */
function mirrorOf(strokes) {
  const canvas = toCloud(strokes, DENSE_POINTS);
  const turned = toCloud(mirror(strokes), DENSE_POINTS);
  const near = THRESHOLDS.MIRROR.NEAR * frameOf(canvas).size;
  return { mirrored: partsOf(mirror(strokes)), symmetric: likeness(canvas, turned, near) >= THRESHOLDS.MIRROR.SAME };
}

/** How much two clouds lie on each other: the smaller of the two shares within `near`. */
const likeness = (a, b, near) => Math.min(nearShare(a, b, near), nearShare(b, a, near));

let own = { upper: [], lower: [] };
let ownGeneration = 0;

/**
 * The child's own models (letters the grown-up said were written right): { "м": [strokes…], "М": […] } in
 * letter-canvas units. They are checked like the app's models, next to them.
 */
export function setOwnTemplates(byKey = {}) {
  ownGeneration += 1;
  own = { upper: [], lower: [] };
  for (const [key, list] of Object.entries(byKey || {})) {
    const letter = key.toUpperCase();
    const caseKey = key === letter ? 'upper' : 'lower';
    if (!UKRAINIAN_ALPHABET_ORDER.includes(letter) || !Array.isArray(list)) continue;
    list.forEach((strokes, i) => {
      const parts = (strokes || []).filter((st) => Array.isArray(st) && st.length);
      if (!parts.length || parts.reduce((sum, st) => sum + pathLength(st), 0) < 15) return;
      own[caseKey].push(makeTemplate(letter, parts, caseKey, `own${ownGeneration}-${key}-${i}`));
    });
  }
}

/** The templates of one case: [{ letter (capital), strokes, cloud, dense, height }], the child's own ones too. */
export function templates(caseKey) { return own[caseKey].length ? [...templateSet()[caseKey], ...own[caseKey]] : templateSet()[caseKey]; }

/**
 * How far the strokes are from the asked letter alone (its nearest template, the dots counted as in recognize): a
 * quick measure for splitting a free line into letters (js/recognize/segment.js). Infinity when there is no ink.
 */
export function distanceTo(strokes, { target, caseKey }) {
  const parts = (strokes || []).filter((s) => s && s.length);
  if (!parts.length || parts.reduce((sum, s) => sum + pathLength(s), 0) < 15) return Infinity;
  const cloud = normalize(toCloud(parts));
  const dots = countDots(parts);
  let best = Infinity;
  for (const t of templates(caseKey)) {
    if (t.letter !== target) continue;
    best = Math.min(best, greedyDistance(cloud, t.cloud) * (t.dots === dots ? 1 : DOT_PENALTY));
  }
  return best;
}

/**
 * Checks a written letter.
 * strokes: [[[x, y], …], …] in the canvas; target: the capital («М»); caseKey: 'upper' | 'lower';
 * strict: the strict check (THRESHOLDS) instead of the ordinary, gentler one (GENTLE).
 * Returns { ok, reason, best, ranking: [{ letter, distance }] (nearest first, one per letter) }.
 * reason: 'ok' | 'empty' | 'mirror' | 'other' (looks like another letter: best) | 'unsure' (no letter is clear) |
 * 'missing' (a part is not written) | 'extra' (more than the letter) | 'small' | 'big'.
 */
export function recognize(strokes, { target, caseKey, strict = false }) {
  const lim = strict ? THRESHOLDS : { ...THRESHOLDS, ...GENTLE };
  const parts = (strokes || []).filter((s) => s && s.length);
  const ink = parts.reduce((sum, s) => sum + pathLength(s), 0);
  if (!parts.length || ink < 15) return { ok: false, reason: 'empty', best: null, ranking: [] };

  const cloud = normalize(toCloud(parts));
  const dots = countDots(parts);
  const byLetter = new Map();
  for (const t of templates(caseKey)) {
    const d = greedyDistance(cloud, t.cloud) * (t.dots === dots ? 1 : DOT_PENALTY);
    const had = byLetter.get(t.letter);
    if (!had || d < had.distance) byLetter.set(t.letter, { letter: t.letter, distance: d, template: t });
  }
  const ranking = [...byLetter.values()].sort((a, b) => a.distance - b.distance);
  const best = ranking[0];
  const mine = byLetter.get(target);
  const result = (ok, reason) => ({ ok, reason, best: best.letter, ranking: ranking.map(({ letter, distance }) => ({ letter, distance })) });

  // the other way round: the writing is the asked letter mirrored, and the letter is not its own mirror image
  const dense = partsOf(parts);
  const t = mine.template;
  if (!t.symmetric) {
    const { NEAR, FIT, GAP } = THRESHOLDS.MIRROR;
    const turned = likeness(t.mirrored.flat, dense.flat, NEAR);
    if (turned >= FIT && turned >= likeness(t.dense.flat, dense.flat, NEAR) + GAP) return result(false, 'mirror');
  }

  // the letters about as near as the nearest one: their parts tell them apart (Ш and Щ, И and Й, Е and Є)
  const candidates = ranking.filter((r) => r.distance <= best.distance * THRESHOLDS.MARGIN);
  if (!candidates.includes(mine)) return result(false, best.distance <= lim.MAX_DISTANCE ? 'other' : 'unsure');
  if (mine.distance > lim.MAX_DISTANCE) return result(false, 'unsure');

  const others = candidates.filter((r) => r !== mine).map((r) => r.template);
  // a letter that is this one without a part (Ш for Щ, Г for Ґ) may be a bit farther off yet: its part still counts
  const subsets = ranking.filter((r) => r !== mine && r.distance <= lim.MAX_DISTANCE * THRESHOLDS.MARGIN)
    .map((r) => r.template).filter((o) => !others.includes(o) && ownPoints(o, t).length < THRESHOLDS.OWN_PART * o.canvas.length);
  if (!covers(t.dense, dense, lim) || [...others, ...subsets].some((o) => !hasOwnParts(t, o, dense))) return result(false, 'missing');
  if (!covers(dense, t.dense, lim)) return result(false, 'extra');
  // fits a close letter as well: its own parts are in the writing too
  const fits = (o) => covers(o.dense, dense) && covers(dense, o.dense) && hasOwnParts(o, t, dense);
  if (others.some(fits)) return result(false, 'unsure');

  const ratio = bbox(parts.flat()).h / (mine.template.height || 1);
  if (ratio < lim.SIZE[0]) return result(false, 'small');
  if (ratio > lim.SIZE[1]) return result(false, 'big');
  return result(true, 'ok');
}
