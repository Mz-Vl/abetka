/**
 * Synthetic handwriting for the recognizer tests: a template's strokes as a child might write them — a little bigger
 * or smaller, leaning, turned, shaky, the strokes in another order and direction. Seeded, so a failure repeats.
 */
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const between = (rnd, a, b) => a + (b - a) * rnd();

/**
 * strokes: [[[x, y], …], …]. level: 0 — neat, 1 — the usual child, 1.5 — sloppy.
 * Returns new strokes (the input is not changed).
 */
export function handwrite(strokes, rnd, level = 1) {
  const all = strokes.flat();
  const cx = all.reduce((s, p) => s + p[0], 0) / all.length;
  const cy = all.reduce((s, p) => s + p[1], 0) / all.length;
  const scale = between(rnd, 1 - 0.18 * level, 1 + 0.18 * level);
  const aspect = between(rnd, 1 - 0.1 * level, 1 + 0.1 * level);
  const turn = (between(rnd, -6, 6) * level * Math.PI) / 180;
  const shear = between(rnd, -0.12, 0.12) * level;
  const dx = between(rnd, -25, 25), dy = between(rnd, -10, 10);
  const amp = 2.5 * level; // the hand shakes a little, smoothly
  const phase = rnd() * 10;
  const place = ([x, y], k) => {
    let u = (x - cx) * scale * aspect, v = (y - cy) * scale;
    u += shear * -v;
    const ru = u * Math.cos(turn) - v * Math.sin(turn);
    const rv = u * Math.sin(turn) + v * Math.cos(turn);
    return [cx + ru + dx + amp * Math.sin(phase + k * 0.35), cy + rv + dy + amp * Math.cos(phase * 1.3 + k * 0.29)];
  };
  let k = 0;
  const out = strokes.map((s) => {
    // a dot is a tap: one point, or a tiny dash
    const len = s.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1]) : 0), 0);
    if (len < 1) {
      const [x, y] = place(s[0], k++);
      return rnd() < 0.5 ? [[x, y]] : [[x - 2, y + 1], [x + 2, y - 1]];
    }
    let pts = s.map((p) => place(p, k++));
    // the finger does not give every point: keep a random half of the middle ones
    if (pts.length > 6) pts = pts.filter((_, i) => i === 0 || i === pts.length - 1 || rnd() < 0.6);
    return rnd() < 0.5 ? pts.reverse() : pts;
  });
  // any order of strokes
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
