// ---- Copybook building blocks (coordinates without slant) ----
export function arc(cx, cy, rx, ry, a0, a1, step = 30) {
  const pts = [];
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / step));
  for (let i = 0; i <= n; i++) {
    const a = ((a0 + (a1 - a0) * (i / n)) * Math.PI) / 180;
    pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  return pts;
}
// downstroke with a rightward curve at the bottom (hook for joining)
export function hookRight(x, yTop, yBot = 0) {
  return [[x, yTop], [x, yBot + 0.3], [x + 0.05, yBot + 0.07], [x + 0.16, yBot], [x + 0.28, yBot + 0.07], [x + 0.34, yBot + 0.2]];
}
// downstroke with a leftward curve at the bottom
export function curlLeft(x, yTop, yBot = 0) {
  return [[x, yTop], [x - 0.02, yBot + 0.3], [x - 0.07, yBot + 0.07], [x - 0.2, yBot], [x - 0.33, yBot + 0.08], [x - 0.37, yBot + 0.2]];
}
// small entry hook at the top of an element
export function entryHook(x, top) {
  return [[x - 0.16, top - 0.2], [x - 0.08, top - 0.04], [x, top], [x + 0.03, top - 0.14]];
}
// sharp entry: short upstroke to the right then a sharp turn down (І, Ї, К, Н, Ю)
export function sharpEntry(x, top) {
  return [[x - 0.22, top - 0.34], [x - 0.1, top - 0.12], [x, top], 'C'];
}
// top element of capital Г, П, Т, Б: rounded curl on the left and a straight line along the top line
export function topBar(x0, x1, y) {
  return [[x0 + 0.16, y - 0.46], [x0 + 0.03, y - 0.38], [x0 - 0.02, y - 0.2], [x0 + 0.08, y - 0.04], [x0 + 0.28, y + 0.01], [x0 + (x1 - x0) * 0.62, y + 0.01], [x1, y + 0.03]];
}
export const TOP_HINT = 'Зверху пишемо верхній елемент: починаємо з округлого загину ліворуч і ведемо рівну лінію праворуч по верхній лінії.';
// wavy top line
export function topWave(x0, x1, y) {
  const w = x1 - x0;
  return [[x0, y - 0.22], [x0 + w * 0.12, y - 0.04], [x0 + w * 0.38, y - 0.06], [x0 + w * 0.68, y - 0.03], [x1, y + 0.06]];
}
// chain of downstrokes rounded at the bottom (и, ш, ц, щ, ч, у)
export function uChain(xs, top, opts = {}) {
  const bottoms = opts.bottoms || [];
  const pts = opts.entry === false ? [[xs[0], top]] : entryHook(xs[0], top);
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i], b = xs[i + 1], w = b - a, yb = bottoms[i] || 0;
    pts.push([a, yb + 0.3], [a + 0.05, yb + 0.07], [a + w * 0.32, yb], [a + w * 0.66, yb + 0.14], [a + w * 0.92, yb + (top - yb) * 0.62], [b, top], 'C');
  }
  const b = xs[xs.length - 1];
  const end = opts.end || 'hook';
  if (end === 'hook') pts.push(...hookRight(b, top).slice(1));
  if (end === 'tail') pts.push([b, 0.28], [b + 0.03, 0.06], [b + 0.12, 0.0], [b + 0.2, -0.08], [b + 0.21, -0.24], [b + 0.13, -0.38], [b + 0.03, -0.38], [b + 0.03, -0.27], [b + 0.14, -0.21], [b + 0.28, -0.18]);
  if (end === 'curl') pts.push(...curlLeft(b, top).slice(1));
  if (end === 'curlWide') pts.push([b, 0.36], [b - 0.03, 0.1], [b - 0.16, 0.0], [b - 0.36, 0.03], [b - 0.5, 0.16], [b - 0.52, 0.28]);
  if (end === 'loop') pts.push([b, 0.2], [b - 0.03, -0.35], [b - 0.13, -0.62], [b - 0.3, -0.69], [b - 0.42, -0.56], [b - 0.3, -0.3], [b - 0.02, -0.08], [b + 0.3, 0.14]);
  return pts;
}
// chain of arches (п, т, р)
export function archChain(xs, top, firstBottom = 0, entry = true) {
  const pts = [...(entry ? entryHook(xs[0], top) : [[xs[0], top]]), [xs[0], firstBottom], 'C'];
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i], b = xs[i + 1], w = b - a;
    pts.push([a, 0.55 * top], [a + w * 0.18, 0.88 * top], [a + w * 0.5, top], [b - w * 0.08, 0.9 * top], [b, 0.65 * top]);
    if (i < xs.length - 2) pts.push([b, 0], 'C');
  }
  pts.push(...hookRight(xs[xs.length - 1], 0.65 * top).slice(1));
  return pts;
}
// print-form helpers used for morphing
export const line = (x0, y0, x1, y1) => [[x0, y0], [x1, y1]];
export const dot = (x, y) => [[x, y]];
export const scaleY = (pts, k) => pts.map(p => (p === 'C' ? p : [p[0], p[1] * k]));
export const scaleXY = (pts, kx, ky) => pts.map(p => (p === 'C' ? p : [p[0] * kx, p[1] * ky]));

