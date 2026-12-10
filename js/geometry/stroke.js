import { GRID_CONFIG } from '../config/grid.js';

/**
 * Calligraphic stroke geometry.
 *
 * Letters are described by the POINTS the line passes through (not Bézier control points).
 * Copybook coordinates: y = 0 — base line, y = 1 — mid line (x-height),
 * y = CAP — top line (capital height), y = DESC — descender line. One unit = 90 px.
 * x is horizontal WITHOUT slant; the 65° slant is added automatically for script forms (shear), so
 * a "vertical" stroke in the data becomes a proper slanted one and an ellipse a smooth slanted oval.
 * A 'C' marker after a point means a sharp corner (a turn or retracing the same line).
 * Each stroke becomes a dense line via a centripetal Catmull–Rom spline
 * and is resampled to STROKE_SAMPLES points by arc length — this gives a smooth morph.
 */
export const STROKE_SAMPLES = 64;
export const UNIT_PX = 90;
export const BASE_LINE_Y = 220;
export const CANVAS_CENTER_X = 180;
export const SLANT_K = 1 / Math.tan((GRID_CONFIG.slantAngleDeg * Math.PI) / 180);
export const CAP = 165 / 90;   // ≈ 1.83 — capital height in design units
export const DESC = -65 / 90;  // ≈ -0.72 — descender depth
export const GEOM = {
  top: GRID_CONFIG.topAscenderY, mid: GRID_CONFIG.midLineY, base: GRID_CONFIG.baseLineY, bot: GRID_CONFIG.bottomDescenderY,
  unitU: (GRID_CONFIG.baseLineY - GRID_CONFIG.topAscenderY) / CAP,
  xh: GRID_CONFIG.baseLineY - GRID_CONFIG.midLineY
};
// Vertical placement: a capital spans base to top line; a lowercase letter sits in the working row,
// ascenders and descenders reach the helper lines
export function letterY(y, kind) {
  if (kind === 'upper') return GEOM.base - y * GEOM.unitU;
  if (y >= 0 && y <= 1) return GEOM.base - y * GEOM.xh;
  if (y > 1) return GEOM.mid - (y - 1) * (GEOM.mid - GEOM.top) / (CAP - 1);
  return GEOM.base - y * (GEOM.bot - GEOM.base) / (-DESC);
}

export function toScreen(p, slant, yMid, kind = 'lower') {
  const unitX = kind === 'upper' ? GEOM.unitU : GEOM.xh;
  const ys = letterY(p[1], kind);
  const shear = slant ? (letterY(yMid, kind) - ys) * SLANT_K : 0; // the 65° slant is applied in screen space
  return [CANVAS_CENTER_X + p[0] * unitX + shear, ys];
}

export function dist(a, b) { return Math.hypot(b[0] - a[0], b[1] - a[1]); }

export function catmullRomSpan(p0, p1, p2, p3, steps, out) {
  const tj = (a, b) => Math.max(Math.pow(dist(a, b), 0.5), 1e-4);
  const t0 = 0, t1 = t0 + tj(p0, p1), t2 = t1 + tj(p1, p2), t3 = t2 + tj(p2, p3);
  const lerp = (a, b, ta, tb, t) => {
    const w = (t - ta) / (tb - ta);
    return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w];
  };
  for (let i = 0; i < steps; i++) {
    const t = t1 + (t2 - t1) * (i / steps);
    const A1 = lerp(p0, p1, t0, t1, t), A2 = lerp(p1, p2, t1, t2, t), A3 = lerp(p2, p3, t2, t3, t);
    const B1 = lerp(A1, A2, t0, t2, t), B2 = lerp(A2, A3, t1, t3, t);
    out.push(lerp(B1, B2, t1, t2, t));
  }
}

export function densifySegment(pts) {
  if (pts.length === 1) return [pts[0], pts[0]];
  if (pts.length === 2) {
    const out = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      out.push([pts[0][0] + (pts[1][0] - pts[0][0]) * t, pts[0][1] + (pts[1][1] - pts[0][1]) * t]);
    }
    return out;
  }
  const closed = dist(pts[0], pts[pts.length - 1]) < 0.5;
  const n = pts.length;
  const get = (i) => {
    if (closed) {
      const m = n - 1;
      return pts[((i % m) + m) % m];
    }
    if (i < 0) return [2 * pts[0][0] - pts[1][0], 2 * pts[0][1] - pts[1][1]];
    if (i >= n) return [2 * pts[n - 1][0] - pts[n - 2][0], 2 * pts[n - 1][1] - pts[n - 2][1]];
    return pts[i];
  };
  const out = [];
  for (let i = 0; i < n - 1; i++) catmullRomSpan(get(i - 1), get(i), get(i + 1), get(i + 2), 16, out);
  out.push(pts[n - 1]);
  return out;
}

export function polyLength(poly) {
  let L = 0;
  for (let i = 1; i < poly.length; i++) L += dist(poly[i - 1], poly[i]);
  return L;
}

export function resamplePoly(poly, count) {
  const cum = [0];
  for (let i = 1; i < poly.length; i++) cum.push(cum[i - 1] + dist(poly[i - 1], poly[i]));
  const total = cum[cum.length - 1];
  const out = [];
  let j = 1;
  for (let k = 0; k < count; k++) {
    const target = total * (k / (count - 1));
    while (j < poly.length - 1 && cum[j] < target) j++;
    const seg = cum[j] - cum[j - 1] || 1;
    const w = Math.min(1, Math.max(0, (target - cum[j - 1]) / seg));
    out.push([poly[j - 1][0] + (poly[j][0] - poly[j - 1][0]) * w, poly[j - 1][1] + (poly[j][1] - poly[j - 1][1]) * w]);
  }
  return out;
}

// spec: array of points [x, y] and 'C' (corner) markers. Returns STROKE_SAMPLES screen points.
// mapPoint: design → screen coordinates; letters use toScreen, digits pass their own (square cells).
export function buildStroke(spec, slant, yMid, kind = 'lower', mapPoint = (p) => toScreen(p, slant, yMid, kind)) {
  const segments = [[]];
  spec.forEach(item => {
    if (item === 'C') {
      const cur = segments[segments.length - 1];
      segments.push([cur[cur.length - 1]]);
    } else {
      segments[segments.length - 1].push(mapPoint(item));
    }
  });
  const dense = segments.filter(s => s.length > 0).map(densifySegment);
  const lengths = dense.map(polyLength);
  const total = lengths.reduce((a, b) => a + b, 0);
  if (total < 0.5) {
    const p = dense[0][0];
    return Array.from({ length: STROKE_SAMPLES }, () => [Number(p[0].toFixed(1)), Number(p[1].toFixed(1))]);
  }
  // Distribute samples between segments proportionally to length (corners stay exact)
  const intervals = STROKE_SAMPLES - 1;
  let alloc = lengths.map(L => Math.max(1, Math.round((L / total) * intervals)));
  let diff = intervals - alloc.reduce((a, b) => a + b, 0);
  while (diff !== 0) {
    let idx = 0;
    for (let i = 1; i < alloc.length; i++) {
      if (diff > 0 ? lengths[i] / alloc[i] > lengths[idx] / alloc[idx] : (alloc[i] > 1 && lengths[i] / alloc[i] < lengths[idx] / alloc[idx]) || alloc[idx] <= 1) idx = i;
    }
    alloc[idx] += diff > 0 ? 1 : -1;
    diff += diff > 0 ? -1 : 1;
  }
  const result = [];
  dense.forEach((poly, si) => {
    const pts = resamplePoly(poly, alloc[si] + 1);
    (si === 0 ? pts : pts.slice(1)).forEach(p => result.push([Number(p[0].toFixed(1)), Number(p[1].toFixed(1))]));
  });
  return result;
}

