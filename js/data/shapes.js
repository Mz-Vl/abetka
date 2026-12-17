/**
 * Shapes («Фігури»): «Знайди всі трикутники» — eight shapes of four kinds, each of its own colour, size and turn, so
 * only the shape tells them apart; the child taps every one of the kind asked. Pure helpers: the task, how each
 * shape is drawn (in a 100×100 box) and what is said.
 */
export const SHAPE_KINDS = {
  circle: { name: 'круг', many: 'круги' },
  square: { name: 'квадрат', many: 'квадрати' },
  triangle: { name: 'трикутник', many: 'трикутники' },
  rectangle: { name: 'прямокутник', many: 'прямокутники' },
};
export const SHAPE_KIND_KEYS = Object.keys(SHAPE_KINDS);
export const SHAPE_COLORS = ['#e53935', '#1e88e5', '#43a047', '#fbc02d', '#8e24aa', '#fb8c00'];
/** How many shapes a task has, and how many of them are of the kind asked. */
export const SHAPES_TOTAL = 8;
export const SHAPES_MIN_TARGETS = 2;
export const SHAPES_MAX_TARGETS = 4;

/**
 * A new task: a kind other than the last one, 2–4 shapes of it among 8. A square is a rectangle too, so the
 * rectangles are never asked among squares; the squares are asked among rectangles — telling them apart is the point.
 */
export function makeShapesTask(rnd = Math.random, prevKind = null) {
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const kinds = SHAPE_KIND_KEYS.filter((k) => k !== prevKind);
  const kind = pick(kinds);
  const others = SHAPE_KIND_KEYS.filter((k) => k !== kind && !(kind === 'rectangle' && k === 'square'));
  const targets = SHAPES_MIN_TARGETS + Math.floor(rnd() * (SHAPES_MAX_TARGETS - SHAPES_MIN_TARGETS + 1));
  const list = [];
  for (let i = 0; i < SHAPES_TOTAL; i++) list.push(i < targets ? kind : pick(others));
  // shuffle (Fisher–Yates), then dress each one
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  const items = list.map((k) => ({
    kind: k,
    color: pick(SHAPE_COLORS),
    size: 0.65 + Math.round(rnd() * 35) / 100, // 0.65–1
    turn: k === 'circle' ? 0 : k === 'square' ? Math.round(rnd() * 20) - 10 : Math.round(rnd() * 360),
    variant: Math.floor(rnd() * 3), // the triangle's shape or the rectangle's length
  }));
  return { kind, items };
}

/** How many shapes of the kind asked. */
export const targetsOf = (task) => task.items.filter((it) => it.kind === task.kind).length;

/**
 * The SVG of one shape in a 100×100 box: { tag, attrs }, turned about the middle. Triangles are of three shapes
 * (equal sides, a right angle, a wide one); rectangles of three lengths, never near a square.
 */
export function shapeSvg({ kind, size, turn, variant = 0 }) {
  const s = 80 * size;
  const transform = turn ? `rotate(${turn} 50 50)` : undefined;
  const r = (n) => Math.round(n * 10) / 10;
  if (kind === 'circle') return { tag: 'circle', attrs: { cx: 50, cy: 50, r: r(s / 2) } };
  if (kind === 'square') return { tag: 'rect', attrs: { x: r(50 - s / 2), y: r(50 - s / 2), width: r(s), height: r(s), transform } };
  if (kind === 'rectangle') {
    const w = s;
    const h = s / [1.7, 2, 2.4][variant % 3];
    return { tag: 'rect', attrs: { x: r(50 - w / 2), y: r(50 - h / 2), width: r(w), height: r(h), transform } };
  }
  const h = s / 2;
  const pts = [
    [[0, -h], [h * 1.1, h * 0.8], [-h * 1.1, h * 0.8]], // equal sides
    [[-h, -h], [h, h], [-h, h]], // a right angle
    [[-h * 0.4, -h * 0.6], [h * 1.2, h * 0.6], [-h * 1.2, h * 0.6]], // wide
  ][variant % 3];
  return { tag: 'polygon', attrs: { points: pts.map(([x, y]) => `${r(50 + x)},${r(50 + y)}`).join(' '), transform } };
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Знайди всі трикутники." */
export const shapesQuestion = ({ kind }) => `Знайди всі ${SHAPE_KINDS[kind].many}.`;
/** A wrong tap: "Ні, це квадрат." — what it is, so the name goes with the shape. */
export const shapeWrong = (kind) => `Ні, це ${SHAPE_KINDS[kind].name}.`;
/** A right tap: "Трикутник!" */
export const shapeRight = (kind) => `${cap(SHAPE_KINDS[kind].name)}!`;
/** All found: "Молодець! Усі трикутники знайдено." */
export const shapesDone = ({ kind }) => `Молодець! Усі ${SHAPE_KINDS[kind].many} знайдено.`;
