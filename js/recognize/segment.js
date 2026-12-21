/**
 * A word written on a free line, with no cells: its strokes split into letters.
 *
 * 1. Atoms: strokes that overlap side by side belong to one letter (the bar and the stem of «Т», the breve over
 *    «й»), so they are joined first. Letters written apart stay apart; a dot beside a stem («ї») is an atom of its own.
 * 2. Letters: the atoms, left to right, are cut into as many runs as the word has letters, so that each run is
 *    read best as its letter (the cost given by the caller — the recognizer). A run is at most MAX_GROUP atoms.
 *
 * Fewer atoms than letters means letters written into each other (or some not written): null.
 */

/** A letter is made of at most this many atoms. */
export const MAX_GROUP = 4;
/** Strokes are one atom when they overlap by this share of the narrower one (at least MIN_W wide). */
const OVERLAP = 0.3;
const MIN_W = 4;

/** The left and right of strokes. */
export function spanOf(strokes) {
  let x0 = Infinity;
  let x1 = -Infinity;
  for (const s of strokes) for (const [x] of s) { if (x < x0) x0 = x; if (x > x1) x1 = x; }
  return { x0, x1 };
}

/** A span at least MIN_W wide: a stem or a dot is a thin line, not nothing. */
const wide = ({ x0, x1 }) => (x1 - x0 >= MIN_W ? { x0, x1 } : { x0: (x0 + x1 - MIN_W) / 2, x1: (x0 + x1 + MIN_W) / 2 });
const overlaps = (p, q) => {
  const a = wide(p);
  const b = wide(q);
  const shared = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  return shared > 0 && shared >= OVERLAP * Math.min(a.x1 - a.x0, b.x1 - b.x0);
};

/** The atoms of a line, left to right: [{ strokes, x0, x1 }]. */
export function atomsOf(strokes) {
  const items = strokes.filter((s) => s && s.length).map((s) => ({ strokes: [s], ...spanOf([s]) })).sort((a, b) => a.x0 - b.x0);
  const atoms = [];
  for (const it of items) {
    // it may join any atom it overlaps (a long bar may reach back over two)
    const hit = atoms.filter((a) => overlaps(a, it));
    if (!hit.length) { atoms.push(it); continue; }
    const merged = { strokes: [...hit.flatMap((a) => a.strokes), ...it.strokes], x0: Math.min(it.x0, ...hit.map((a) => a.x0)), x1: Math.max(it.x1, ...hit.map((a) => a.x1)) };
    for (const a of hit) atoms.splice(atoms.indexOf(a), 1);
    atoms.push(merged);
    atoms.sort((a, b) => a.x0 - b.x0);
  }
  return atoms;
}

/**
 * The strokes of a free line as n letters.
 * cost(strokes, k) → { cost, value }: how badly the strokes read as letter k (lower is better), and what to keep.
 * Returns null (letters run into each other, or too few) or [{ strokes, x0, x1, value }] for each letter.
 */
export function segmentLine(strokes, n, cost) {
  let atoms = atomsOf(strokes);
  if (n < 1 || atoms.length < n) return null;
  // far too many bits: the nearest ones go together first
  while (atoms.length > n * MAX_GROUP) {
    let at = 0;
    for (let i = 1; i < atoms.length - 1; i++) if (atoms[i + 1].x0 - atoms[i].x1 < atoms[at + 1].x0 - atoms[at].x1) at = i;
    const [a, b] = atoms.splice(at, 2);
    atoms.splice(at, 0, { strokes: [...a.strokes, ...b.strokes], x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1) });
  }
  const m = atoms.length;
  const memo = new Map();
  const part = (i, j, k) => {
    const key = `${i}:${j}:${k}`;
    if (!memo.has(key)) {
      const list = atoms.slice(i, j);
      const got = cost(list.flatMap((a) => a.strokes), k);
      memo.set(key, { ...got, strokes: list.flatMap((a) => a.strokes), x0: Math.min(...list.map((a) => a.x0)), x1: Math.max(...list.map((a) => a.x1)) });
    }
    return memo.get(key);
  };
  // best[k][j]: the first j atoms as the first k letters
  const best = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(null));
  best[0][0] = { total: 0, from: -1 };
  for (let k = 1; k <= n; k++) {
    for (let j = k; j <= m - (n - k); j++) {
      for (let i = Math.max(k - 1, j - MAX_GROUP); i < j; i++) {
        const before = best[k - 1][i];
        if (!before) continue;
        const total = before.total + part(i, j, k - 1).cost;
        if (!best[k][j] || total < best[k][j].total) best[k][j] = { total, from: i };
      }
    }
  }
  if (!best[n][m]) return null;
  const letters = [];
  for (let k = n, j = m; k > 0; k--) {
    const i = best[k][j].from;
    const p = part(i, j, k - 1);
    letters.unshift({ strokes: p.strokes, x0: p.x0, x1: p.x1, value: p.value });
    j = i;
  }
  return letters;
}
