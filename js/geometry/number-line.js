/**
 * Geometry of the number line picture (SVG units, viewBox 0 28 400 142): where each number sits,
 * the arc of a jump and the arrowhead at its end. Pure functions, no DOM.
 */
export const LINE_GEOM = { x0: 18, step: 35, y: 122, arc: 31 };
export const xOf = (n) => LINE_GEOM.x0 + n * LINE_GEOM.step;

/** The arc of one jump, from number `from` to number `to`, as a quadratic curve above the line. */
export function arcPoint(from, to, t) {
  const x1 = xOf(from), x2 = xOf(to), y = LINE_GEOM.y - 4, cy = LINE_GEOM.y - 4 - LINE_GEOM.arc * 2;
  const mx = (x1 + x2) / 2;
  const u = 1 - t;
  return [u * u * x1 + 2 * u * t * mx + t * t * x2, u * u * y + 2 * u * t * cy + t * t * y];
}

/**
 * The drawn part of an arc: it starts a little above the number the frog leaves and ends a little above
 * the number it lands on, so arcs and arrowheads never pile up on the line into one blot.
 */
export const ARC_DRAWN = { from: 0.05, to: 0.9 };

/** Where the drawn arc ends while the frog is at t of its jump (null: nothing drawn yet). */
export function drawnEnd(t) {
  if (t <= ARC_DRAWN.from + 0.05) return null;
  return Math.min(t, ARC_DRAWN.to);
}

/** Direction of travel along the arc at t (derivative of the quadratic curve). */
export function arcTangent(from, to, t) {
  const x1 = xOf(from), x2 = xOf(to), y = LINE_GEOM.y - 4, cy = LINE_GEOM.y - 4 - LINE_GEOM.arc * 2;
  const mx = (x1 + x2) / 2;
  return [2 * (1 - t) * (mx - x1) + 2 * t * (x2 - mx), 2 * (1 - t) * (cy - y) + 2 * t * (y - cy)];
}

/** Points of an arrowhead whose tip is at the arc point t, pointing along the arc. */
export function arrowHeadPoints(from, to, t, { length = 11, width = 9 } = {}) {
  const [tx, ty] = arcPoint(from, to, t);
  const [dx, dy] = arcTangent(from, to, t);
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len; // direction of travel
  const backX = tx - ux * length, backY = ty - uy * length;
  const px = -uy * width / 2, py = ux * width / 2;
  return [[tx, ty], [backX + px, backY + py], [backX - px, backY - py]]
    .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
}
