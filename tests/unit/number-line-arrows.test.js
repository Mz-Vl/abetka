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
