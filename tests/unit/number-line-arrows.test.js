import { describe, expect, it } from 'vitest';
import { arcPoint, arrowHeadPoints } from '../../js/geometry/number-line.js';

const parse = (pts) => pts.split(' ').map((p) => p.split(',').map(Number));

describe('number line: arrowheads on the jump arcs', () => {
  it('the tip sits on the arc where it is drawn up to', () => {
    for (const t of [0.3, 0.7, 1]) {
      const [tip] = parse(arrowHeadPoints(2, 3, t));
      const [x, y] = arcPoint(2, 3, t);
      expect(tip[0]).toBeCloseTo(x, 1);
      expect(tip[1]).toBeCloseTo(y, 1);
    }
  });

  it('at the end of a jump it points down onto the next number: right for +, left for −', () => {
    // the back of the head (middle of its two wings) is above the tip and on the side the frog came from
    const back = ([, b1, b2]) => [(b1[0] + b2[0]) / 2, (b1[1] + b2[1]) / 2];
    const plus = parse(arrowHeadPoints(2, 3, 1));
    const minus = parse(arrowHeadPoints(3, 2, 1));
    expect(back(plus)[0]).toBeLessThan(plus[0][0]);
    expect(back(plus)[1]).toBeLessThan(plus[0][1]);
    expect(back(minus)[0]).toBeGreaterThan(minus[0][0]);
    expect(back(minus)[1]).toBeLessThan(minus[0][1]);
  });

  it('in the middle of a jump it points along the way (sideways, not up or down)', () => {
    const [tip, b1, b2] = parse(arrowHeadPoints(4, 5, 0.5));
    const backX = (b1[0] + b2[0]) / 2, backY = (b1[1] + b2[1]) / 2;
    expect(tip[0] - backX).toBeGreaterThan(5);
    expect(Math.abs(tip[1] - backY)).toBeLessThan(0.2);
  });
});

describe('number line: arcs do not pile up on the line', () => {
  it('a drawn arc stops above the number it lands on and the next one starts above it, apart', async () => {
    const { ARC_DRAWN, LINE_GEOM, drawnEnd } = await import('../../js/geometry/number-line.js');
    const lineY = LINE_GEOM.y;
    const [, endY] = arcPoint(2, 3, drawnEnd(1));
    const [, startY] = arcPoint(3, 4, ARC_DRAWN.from);
    // the arrow tip of the first jump hangs clearly above the line, not on it
    expect(lineY - endY).toBeGreaterThan(8);
    // the tip of one jump and the start of the next one are apart
    const [endX] = arcPoint(2, 3, drawnEnd(1));
    const [startX] = arcPoint(3, 4, ARC_DRAWN.from);
    expect(Math.hypot(startX - endX, startY - endY)).toBeGreaterThan(5);
    expect(startY).toBeLessThan(lineY);
  });

  it('nothing is drawn at the very start of a jump; the arc grows with the frog up to its end', async () => {
    const { drawnEnd, ARC_DRAWN } = await import('../../js/geometry/number-line.js');
    expect(drawnEnd(0)).toBeNull();
    expect(drawnEnd(0.5)).toBe(0.5);
    expect(drawnEnd(1)).toBe(ARC_DRAWN.to);
  });
});

describe('number line: the arc of the frog\'s jump ends in front of its head', () => {
  it('the arrow tip stops just outside the frog, wherever the frog is', async () => {
    const { FROG, clipToFrog, drawnEnd, frogCentre, frogRestCentre } = await import('../../js/geometry/number-line.js');
    const outside = ([x, y], [cx, cy]) => ((x - cx) / FROG.halfW) ** 2 + ((y - cy) / FROG.halfH) ** 2 >= 1;
    for (const [from, to] of [[2, 3], [7, 6]]) {
      // landed: the frog stands on the number
      const end = clipToFrog(from, to, drawnEnd(1), frogRestCentre(to));
      expect(end).not.toBeNull();
      expect(end).toBeLessThan(drawnEnd(1));
      expect(outside(arcPoint(from, to, end), frogRestCentre(to))).toBe(true);
      // in the air: the arrow follows right behind the frog
      const mid = clipToFrog(from, to, drawnEnd(0.7), frogCentre(from, to, 0.7));
      expect(outside(arcPoint(from, to, mid), frogCentre(from, to, 0.7))).toBe(true);
    }
  });

  it('the standing frog has its feet on the line, not above it', async () => {
    const { FROG, LINE_GEOM, frogRestCentre } = await import('../../js/geometry/number-line.js');
    const [, cy] = frogRestCentre(5);
    const feet = cy + FROG.halfH;
    expect(Math.abs(feet - LINE_GEOM.y)).toBeLessThan(3);
  });
});

describe('number line: the big arc of the whole move', () => {
  it('goes over the small arcs of the single jumps', async () => {
    const { TOTAL_ARC } = await import('../../js/geometry/number-line.js');
    const [, smallTop] = arcPoint(3, 4, 0.5);
    const [, bigTop] = arcPoint(3, 4, 0.5, TOTAL_ARC);
    expect(bigTop).toBeLessThan(smallTop - 10);
  });

  it('its arrowhead touches the frog standing on the answer, for + and −', async () => {
    const { TOTAL_ARC, FROG, clipToFrog, drawnEnd, frogRestCentre, totalSpan } = await import('../../js/geometry/number-line.js');
    for (const [from, to] of [[3, 6], [9, 1], [0, 10], [4, 5]]) {
      const frog = frogRestCentre(to);
      const end = clipToFrog(from, to, drawnEnd(1, totalSpan(Math.abs(to - from))), frog, 0, TOTAL_ARC);
      const [x, y] = arcPoint(from, to, end, TOTAL_ARC);
      const d = ((x - frog[0]) / FROG.halfW) ** 2 + ((y - frog[1]) / FROG.halfH) ** 2;
      expect(d).toBeGreaterThanOrEqual(1);
      expect(d).toBeLessThan(1.5); // right at the frog, not somewhere before it
    }
  });
});

describe('number line: the big arc starts at its number', () => {
  it('starts right above its first number however long it is', async () => {
    const { TOTAL_ARC, totalSpan } = await import('../../js/geometry/number-line.js');
    for (const [from, to] of [[3, 6], [9, 1], [0, 10]]) {
      const [x] = arcPoint(from, to, totalSpan(Math.abs(to - from)).from, TOTAL_ARC);
      expect(Math.abs(x - arcPoint(from, to, 0)[0])).toBeLessThan(7);
    }
  });
});
