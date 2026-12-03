import { describe, expect, it } from 'vitest';
import { LETTER_SPECS } from '../../js/data/letter-specs.js';
import { SLANT_K } from '../../js/geometry/stroke.js';

// x as seen on the page: the copybook slant shifts higher points to the right
const slanted = ([x, y]) => x + (y - 0.5) * SLANT_K;

describe.each([['capital', 'U'], ['small', 'l']])('letter «Я» (%s)', (_, form) => {
  const pts = LETTER_SPECS['Я'][form].s[0][2].filter((p) => p !== 'C');
  const top = Math.max(...pts.map((p) => p[1]));
  const oval = pts.filter((p) => p[1] > top * 0.4 && p[1] < top - 0.02);
  const ovalLeft = Math.min(...oval.map(slanted));
  const ovalW = Math.max(...oval.map((p) => p[0])) - Math.min(...oval.map((p) => p[0]));
  const ovalH = Math.max(...oval.map((p) => p[1])) - Math.min(...oval.map((p) => p[1]));

  it('starts the leg close under the oval, not far to the left', () => {
    expect(ovalLeft - slanted(pts[0])).toBeLessThan(0.22 * top);
  });

  it('has a round oval', () => {
    expect(ovalW / ovalH).toBeGreaterThan(0.75);
  });
});

describe('capital «Я»', () => {
  const raw = LETTER_SPECS['Я'].U.s[0][2];
  const stickX = raw[raw.indexOf('C') + 1][0];
  const pts = raw.filter((p) => p !== 'C');
  // the leg rises from the base line; where it reaches the oval it should meet the right stick
  const legEnd = pts.find((p) => p[1] > 0.8);

  it('brings the leg into the place where the oval meets the stick', () => {
    expect(Math.abs(legEnd[0] - stickX)).toBeLessThan(0.1);
  });
});
