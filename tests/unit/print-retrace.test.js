import { describe, it, expect } from 'vitest';
import { RAW_LETTERS_SHAPES } from '../../js/data/letters.js';

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function toSegment(p, a, b) {
  const vx = b[0] - a[0], vy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / (vx * vx + vy * vy || 1)));
  return dist(p, [a[0] + t * vx, a[1] + t * vy]);
}

/**
 * Where a stroke turns back on itself to go up a line it has just drawn (the stem of «р», «п»), the way back must lie
 * on that line: a way back that bends off it by a few units and back shows as a stem too thick, or doubled.
 * (A way back that goes on past the line, as the right stem of «Н», is not a bulge.)
 */
function wanderingRetraces(strokes) {
  const found = [];
  strokes.forEach((s, si) => {
    for (let i = 1; i < s.length - 1; i++) {
      const u = [s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]];
      const v = [s[i + 1][0] - s[i][0], s[i + 1][1] - s[i][1]];
      if ((u[0] * v[0] + u[1] * v[1]) / ((Math.hypot(...u) * Math.hypot(...v)) || 1) > -0.95) continue;
      const before = s.slice(0, i + 1);
      // going back along the line (within 25° of the way it came), the way back bulges off it and comes back on it
      let bulge = 0;
      for (let j = i + 1; j < s.length; j++) {
        const w = [s[j][0] - s[j - 1][0], s[j][1] - s[j - 1][1]];
        if (-(w[0] * u[0] + w[1] * u[1]) / ((Math.hypot(...w) * Math.hypot(...u)) || 1) < Math.cos((25 * Math.PI) / 180)) break;
        const off = Math.min(...before.slice(1).map((q, k) => toSegment(s[j], before[k], q)));
        bulge = Math.max(bulge, off);
        if (bulge > 2.5 && off <= 1) { found.push(`stroke ${si}: the way back bulges ${bulge.toFixed(1)} off the line`); break; }
      }
    }
  });
  return found;
}

describe('printed letters: a line drawn twice is one line', () => {
  for (const [ch, forms] of Object.entries(RAW_LETTERS_SHAPES)) {
    for (const caseKey of ['upper', 'lower']) {
      it(`${caseKey === 'upper' ? ch : ch.toLowerCase()} goes back along its own line`, () => {
        expect(wanderingRetraces(forms[caseKey].print)).toEqual([]);
      });
    }
  }
});
