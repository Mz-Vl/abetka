/**
 * «Перетворення» for «Схожі літери»: how one letter becomes the other. The ink both letters share stays where it
 * is; the parts that tell them apart are lit and flow one into the other (И's slanted bar lies down and it is Н).
 * A part one letter has and the other has not grows out of the letter or shrinks into it (Щ's tail).
 *
 * The letters' strokes are not drawn alike (Н's right stem is two strokes, И's is one), so the ink is compared point
 * by point, not stroke by stroke: a run of a stroke near the other letter's ink is shared, the rest is a difference.
 */

/** Points per lit part in a morph: every part is drawn with as many, so one path flows into the other. */
export const MORPH_POINTS = 48;
/** Ink is sampled this often along a stroke (the letters' units: a capital is ~240 tall). */
const STEP = 3;
/** A point this close to the other letter's ink is shared. */
export const NEAR = 7;
/** A run shorter than this is not a part of its own: it goes with the ink around it. */
const MIN_RUN = 15;
/** Script letters are joined differently even where they look alike: they are compared looser. */
export const SCRIPT_MORPH = { near: 10, minRun: 25 };
/** A difference shorter than this is a crumb where strokes meet, not a difference. */
const CRUMB = 12;

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const lengthOf = (pts) => pts.slice(1).reduce((s, p, i) => s + dist(pts[i], p), 0);

/** The stroke as n points evenly along it; a dot is n times the same point. */
export function resample(pts, n = MORPH_POINTS) {
  const lens = [0];
  for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + dist(pts[i - 1], pts[i]));
  const total = lens[lens.length - 1];
  if (!total) return Array.from({ length: n }, () => [pts[0][0], pts[0][1]]);
  const out = [];
  let j = 1;
  for (let k = 0; k < n; k++) {
    const at = (total * k) / (n - 1);
    while (j < pts.length - 1 && lens[j] < at) j++;
    const seg = lens[j] - lens[j - 1] || 1;
    const t = Math.min(1, Math.max(0, (at - lens[j - 1]) / seg));
    out.push([pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t]);
  }
  return out;
}

/** The stroke as points STEP apart; a dot stays one point. */
const dense = (pts) => {
  const len = lengthOf(pts);
  return len ? resample(pts, Math.max(2, Math.ceil(len / STEP) + 1)) : [pts[0]];
};

/**
 * The ink of `strokes` split by the other letter's ink: `shared` and `diff` are lists of point runs. A dot is one
 * point: shared or a difference as a whole.
 */
export function splitInk(strokes, other, { near: NEAR_ = NEAR, minRun = MIN_RUN } = {}) {
  const ink = other.flatMap(dense);
  const shared = [];
  const diff = [];
  for (const s of strokes) {
    const d = dense(s);
    const near = d.map((p) => ink.some((q) => dist(p, q) < NEAR_));
    if (d.length === 1) { (near[0] ? shared : diff).push(d); continue; }
    // runs of the same flag; a short run goes with its neighbours (a corner where a bar meets a stem)
    let runs = [];
    near.forEach((f, i) => {
      const last = runs[runs.length - 1];
      if (last && last.f === f) last.to = i; else runs.push({ f, from: i, to: i });
    });
    let changed = true;
    while (changed && runs.length > 1) {
      changed = false;
      const shortest = runs.reduce((m, r, i) => ((r.to - r.from) < (runs[m].to - runs[m].from) ? i : m), 0);
      const r = runs[shortest];
      if ((r.to - r.from) * STEP < minRun) {
        r.f = !r.f;
        runs = runs.reduce((acc, x) => {
          const last = acc[acc.length - 1];
          if (last && last.f === x.f) last.to = x.to; else acc.push({ ...x });
          return acc;
        }, []);
        changed = true;
      }
    }
    for (const r of runs) {
      // a part runs to the point where the next starts, so the letter has no gaps
      const pts = d.slice(r.from, Math.min(d.length, r.to + 2));
      // a crumb of a difference (where strokes meet) is not one
      if (pts.length > 1) (r.f || lengthOf(pts) < CRUMB ? shared : diff).push(pts);
    }
  }
  return { shared, diff };
}

const mean = (a, b) => a.reduce((s, p, i) => s + dist(p, b[i]), 0) / a.length;

/** `b` turned to run along `a`, and how far apart they are then (both resampled alike). */
function aligned(a, b) {
  const rev = [...b].reverse();
  const fwd = mean(a, b);
  const back = mean(a, rev);
  return fwd <= back ? { gap: fwd, b } : { gap: back, b: rev };
}

/** Where a part with no partner grows from: its end nearest the rest of the letter (or its start). */
function rootOf(part, shared) {
  if (!shared.length) return part[0];
  const ink = shared.flat();
  const near = (p) => Math.min(...ink.map((q) => dist(p, q)));
  return near(part[0]) <= near(part[part.length - 1]) ? part[0] : part[part.length - 1];
}

/**
 * How `from` becomes `to`: `shared` and `sharedTo` — the ink both letters have, as each draws it (they are alike:
 * one fades into the other where it stands); `moves` — pairs {from, to} of
 * resampled parts that tell them apart, the nearest together; a part with no partner grows from a point (`appear`)
 * or shrinks into one (`vanish`).
 */
export function morphPlan(from, to, opts) {
  const a = splitInk(from, to, opts);
  const b = splitInk(to, from, opts);
  const restA = a.diff.map((p) => resample(p));
  const restB = b.diff.map((p) => resample(p));
  const cand = [];
  restA.forEach((pa, i) => restB.forEach((pb, j) => cand.push({ i, j, ...aligned(pa, pb) })));
  cand.sort((x, y) => x.gap - y.gap);
  const doneA = new Set();
  const doneB = new Set();
  const moves = [];
  for (const c of cand) {
    if (doneA.has(c.i) || doneB.has(c.j)) continue;
    doneA.add(c.i); doneB.add(c.j);
    moves.push({ from: restA[c.i], to: c.b });
  }
  const point = (p, at) => p.map(() => [at[0], at[1]]);
  restA.forEach((p, i) => { if (!doneA.has(i)) moves.push({ from: p, to: point(p, rootOf(p, a.shared)), vanish: true }); });
  restB.forEach((p, j) => { if (!doneB.has(j)) moves.push({ from: point(p, rootOf(p, b.shared)), to: p, appear: true }); });
  return { shared: a.shared, sharedTo: b.shared, moves };
}

/** The part `t` of the way (0…1) from one resampled part to the other. */
export function between(from, to, t) {
  return from.map((p, i) => [p[0] + (to[i][0] - p[0]) * t, p[1] + (to[i][1] - p[1]) * t]);
}

/** A resampled part as an SVG path: always M + (n−1)×L, so two of them can be animated one into the other. */
export function morphPathD(pts) {
  // a dot: a line of no length, its round caps draw it
  if (pts.length === 1) return `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)} L${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  return pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
}
