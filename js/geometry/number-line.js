/**
 * Geometry of the number line picture (SVG units, viewBox 0 46 400 124): where each number sits,
 * the arc of a jump and the arrowhead at its end. Pure functions, no DOM.
 */
export const LINE_GEOM = { x0: 18, step: 35, y: 122, arc: 31 };
/** Height of the one big arc drawn after the jumps: from the first number to the answer, over the small ones. */
export const TOTAL_ARC = 46;
export const xOf = (n) => LINE_GEOM.x0 + n * LINE_GEOM.step;

/** An arc from number `from` to number `to` (a quadratic curve `h` high above the line). */
export function arcPoint(from, to, t, h = LINE_GEOM.arc) {
  const x1 = xOf(from), x2 = xOf(to), y = LINE_GEOM.y - 4, cy = LINE_GEOM.y - 4 - h * 2;
  const mx = (x1 + x2) / 2;
  const u = 1 - t;
  return [u * u * x1 + 2 * u * t * mx + t * t * x2, u * u * y + 2 * u * t * cy + t * t * y];
}

/**
 * The drawn part of an arc: it starts a little above the number the frog leaves and ends a little above
 * the number it lands on, so arcs and arrowheads never pile up on the line into one blot.
 */
export const ARC_DRAWN = { from: 0.06, to: 0.92 };

/** Where the drawn arc ends while the frog is at t of its jump (null: nothing drawn yet). */
export function drawnEnd(t, span = ARC_DRAWN) {
  if (t <= span.from + 0.04) return null;
  return Math.min(t, span.to);
}

/**
 * The drawn part of the big arc over `jumps` steps: it starts and ends as close to its numbers as a small arc
 * does (the same few units, not the same share of a long arc).
 */
export function totalSpan(jumps) {
  const k = Math.min(1, 3 / jumps);
  return { from: ARC_DRAWN.from * k, to: 1 - (1 - ARC_DRAWN.to) * k };
}

/** Direction of travel along the arc at t (derivative of the quadratic curve). */
export function arcTangent(from, to, t, h = LINE_GEOM.arc) {
  const x1 = xOf(from), x2 = xOf(to), y = LINE_GEOM.y - 4, cy = LINE_GEOM.y - 4 - h * 2;
  const mx = (x1 + x2) / 2;
  return [2 * (1 - t) * (mx - x1) + 2 * t * (x2 - mx), 2 * (1 - t) * (cy - y) + 2 * t * (y - cy)];
}

/** Points of an arrowhead whose tip is at the arc point t, pointing along the arc. */
export function arrowHeadPoints(from, to, t, { length = 11, width = 9, h = LINE_GEOM.arc } = {}) {
  const [tx, ty] = arcPoint(from, to, t, h);
  const [dx, dy] = arcTangent(from, to, t, h);
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len; // direction of travel
  const backX = tx - ux * length, backY = ty - uy * length;
  const px = -uy * width / 2, py = ux * width / 2;
  return [[tx, ty], [backX + px, backY + py], [backX - px, backY - py]]
    .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
}

/**
 * The 🐸 glyph (font-size 30) around its text anchor (scaled below): visible from -23.3 to +5.4 vertically and ±16.5
 * horizontally (measured from a rendering). Its centre rides FROG_UP above the arc, so at the end of a jump
 * it stands on the number with its feet on the line.
 */
const FROG_SCALE = 0.8; // 🐸 at font-size 24: small enough for the last arc to turn down before it reaches the frog
export const FROG = {
  fontSize: 30 * FROG_SCALE,
  halfW: 16.5 * FROG_SCALE,
  halfH: 14.3 * FROG_SCALE,
  baselineBelowCentre: 8.9 * FROG_SCALE,
  up: LINE_GEOM.y - 4 - (LINE_GEOM.y - 1 - 14.3 * FROG_SCALE), // centre above the arc end, feet on the line
};

/** Centre of the frog at t of its jump from `from` to `to`. */
export function frogCentre(from, to, t) {
  const [x, y] = arcPoint(from, to, t);
  return [x, y - FROG.up];
}

/** Centre of the frog standing on number n. */
export const frogRestCentre = (n) => frogCentre(n, n, 0);

/**
 * Pulls the end of a drawn arc back to just outside the frog, so the arrowhead points at the frog's head
 * instead of hiding under it. Returns null if the frog still covers the whole drawn part.
 */
export function clipToFrog(from, to, end, [cx, cy], gap = 0, h = LINE_GEOM.arc) {
  const rx = FROG.halfW + gap, ry = FROG.halfH + gap;
  const inside = (t) => {
    const [x, y] = arcPoint(from, to, t, h);
    return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
  };
  let t = end;
  while (t > ARC_DRAWN.from + 0.04 && inside(t)) t -= 0.005;
  return t > ARC_DRAWN.from + 0.04 ? t : null;
}
