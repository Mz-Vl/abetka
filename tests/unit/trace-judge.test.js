import { describe, it, expect } from 'vitest';
import { judgeStroke } from '../../js/features/tracing.js';

const TOL = 20;
/** Points every `step` units along a polyline. */
function resample(pts, step = 3) {
  const out = [pts[0]];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    const len = Math.hypot(bx - ax, by - ay);
    let t = step - carry;
    while (t <= len) { out.push([ax + ((bx - ax) * t) / len, ay + ((by - ay) * t) / len]); t += step; }
    carry = len - (t - step);
  }
  return out;
}
/** The guide: a line down and a curve, as on a letter sheet. */
const guide = resample([...Array.from({ length: 21 }, (_, i) => [100, 40 + i * 10]), ...Array.from({ length: 20 }, (_, i) => {
  const a = (Math.PI * (i + 1)) / 20;
  return [100 + 50 - 50 * Math.cos(a), 240 + 50 * Math.sin(a)];
})]);
/** The ink along the guide, pushed sideways by f(i) at every point. */
function along(f, upTo = 1) {
  const n = Math.round((guide.length - 1) * upTo);
  return resample(guide.slice(0, n + 1).map(([x, y], i) => {
    const [px, py] = guide[Math.min(i + 1, guide.length - 1)], [qx, qy] = guide[Math.max(i - 1, 0)];
    const len = Math.hypot(px - qx, py - qy) || 1;
    const k = f(i);
    return [x - ((py - qy) / len) * k, y + ((px - qx) / len) * k];
  }));
}

describe('tracing a stroke on the letter screen', () => {
  it('accepts an exact trace', () => {
    expect(judgeStroke(guide, along(() => 0), TOL).verdict).toBe('accept');
  });

  it('accepts a slightly shaky, slightly off line', () => {
    expect(judgeStroke(guide, along((i) => 6 + 8 * Math.sin(i / 6)), TOL).verdict).toBe('accept');
  });

  it('rejects a zigzag scribble over the guide, even within the band', () => {
    const v = judgeStroke(guide, along((i) => (i % 4 < 2 ? 18 : -18)), TOL);
    expect(v).toMatchObject({ verdict: 'reject', msg: 'Веди одну рівну лінію, без карлючок.' });
  });

  it('rejects a line that goes along but too far from the guide', () => {
    const v = judgeStroke(guide, along(() => 30), TOL);
    expect(v.verdict).toBe('reject');
  });

  it('keeps a neat half as unfinished, to be continued', () => {
    expect(judgeStroke(guide, along(() => 0, 0.5), TOL).verdict).toBe('partial');
  });

  it('rejects a stroke drawn the other way round', () => {
    const v = judgeStroke(guide, along(() => 0).reverse(), TOL);
    expect(v).toMatchObject({ verdict: 'reject', msg: 'Почни від червоної крапки.' });
  });

  it('rejects a loop drawn in the middle of the stroke', () => {
    const ink = along(() => 0);
    const mid = Math.floor(ink.length / 2);
    const [cx, cy] = ink[mid];
    const loop = resample(Array.from({ length: 60 }, (_, i) => [cx + 15 * Math.sin((i * Math.PI) / 5), cy - 15 + 15 * Math.cos((i * Math.PI) / 5)]));
    const v = judgeStroke(guide, [...ink.slice(0, mid), ...loop, ...ink.slice(mid)], TOL);
    expect(v).toMatchObject({ verdict: 'reject', msg: 'Веди одну рівну лінію, без карлючок.' });
  });
});
