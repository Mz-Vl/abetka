// Smooth curve through all points (Catmull–Rom → cubic Bézier); sharp corners are preserved.
export function pointsToPathD(pts) {
  if (!pts || pts.length === 0) return '';
  const n = pts.length;
  const f = (v) => v.toFixed(1);
  let total = 0;
  for (let i = 1; i < n; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  if (total < 0.5) return `M ${f(pts[0][0])} ${f(pts[0][1])} L ${(pts[0][0] + 0.01).toFixed(2)} ${f(pts[0][1])}`;

  const closed = n > 3 && Math.hypot(pts[0][0] - pts[n - 1][0], pts[0][1] - pts[n - 1][1]) < 0.8;
  const tangents = pts.map((p, i) => {
    let prev = i > 0 ? pts[i - 1] : (closed ? pts[n - 2] : null);
    let next = i < n - 1 ? pts[i + 1] : (closed ? pts[1] : null);
    if (!prev) return [(next[0] - p[0]), (next[1] - p[1])];
    if (!next) return [(p[0] - prev[0]), (p[1] - prev[1])];
    const v1 = [p[0] - prev[0], p[1] - prev[1]];
    const v2 = [next[0] - p[0], next[1] - p[1]];
    const l1 = Math.hypot(v1[0], v1[1]), l2 = Math.hypot(v2[0], v2[1]);
    if (l1 < 1e-6 || l2 < 1e-6) return [0, 0];
    const cos = (v1[0] * v2[0] + v1[1] * v2[1]) / (l1 * l2);
    if (cos < 0.34) return [0, 0];
    return [(next[0] - prev[0]) / 2, (next[1] - prev[1]) / 2];
  });
  let d = `M ${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const a = pts[i], b = pts[i + 1], ta = tangents[i], tb = tangents[i + 1];
    d += ` C ${f(a[0] + ta[0] / 3)} ${f(a[1] + ta[1] / 3)}, ${f(b[0] - tb[0] / 3)} ${f(b[1] - tb[1] / 3)}, ${f(b[0])} ${f(b[1])}`;
  }
  return d;
}

