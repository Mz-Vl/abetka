/**
 * Shapes («Фігури»): «Знайди всі трикутники» — eight shapes, each of its own colour, size and turn, so only the
 * shape tells them apart; the child taps every one of the kind asked. Three sets: «Прості» (the four first ones),
 * «Більше» (all the flat ones) and «Об’ємні» (solids). Pure helpers: the task, how each shape is drawn (in a 100×100
 * box) and what is said.
 */
export const SHAPE_KINDS = {
  circle: { name: 'круг', many: 'круги' },
  square: { name: 'квадрат', many: 'квадрати' },
  triangle: { name: 'трикутник', many: 'трикутники' },
  rectangle: { name: 'прямокутник', many: 'прямокутники' },
  oval: { name: 'овал', many: 'овали' },
  rhombus: { name: 'ромб', many: 'ромби' },
  trapezoid: { name: 'трапеція', many: 'трапеції' },
  parallelogram: { name: 'паралелограм', many: 'паралелограми' },
  pentagon: { name: 'п’ятикутник', many: 'п’ятикутники' },
  hexagon: { name: 'шестикутник', many: 'шестикутники' },
  cube: { name: 'куб', many: 'куби' },
  cuboid: { name: 'паралелепіпед', many: 'паралелепіпеди' },
  ball: { name: 'куля', many: 'кулі' },
  cylinder: { name: 'циліндр', many: 'циліндри' },
  cone: { name: 'конус', many: 'конуси' },
  pyramid: { name: 'піраміда', many: 'піраміди' },
};
export const SHAPE_KIND_KEYS = Object.keys(SHAPE_KINDS);
/** The sets a child can pick: the kinds asked and shown together. */
export const SHAPE_SETS = {
  basic: ['circle', 'square', 'triangle', 'rectangle'],
  flat: ['circle', 'oval', 'square', 'rectangle', 'rhombus', 'parallelogram', 'trapezoid', 'triangle', 'pentagon', 'hexagon'],
  solid: ['cube', 'cuboid', 'ball', 'cylinder', 'cone', 'pyramid'],
};
export const SHAPE_SET_KEYS = Object.keys(SHAPE_SETS);
export const shapeSet = (k) => (SHAPE_SET_KEYS.includes(k) ? k : 'basic');
export const SOLIDS = new Set(SHAPE_SETS.solid);
/**
 * What a shape is as well: a square is a rectangle, a rhombus and a parallelogram too; a cube is a parallelepiped.
 * So when the rectangles are asked no square is shown (it would be a right one, not a wrong one), and so on; the
 * squares are asked among rectangles and rhombi — telling them apart is the point.
 */
export const IS_ALSO = { square: ['rectangle', 'rhombus', 'parallelogram'], rectangle: ['parallelogram'], rhombus: ['parallelogram'], cube: ['cuboid'] };
export const SHAPE_COLORS = ['#e53935', '#1e88e5', '#43a047', '#fbc02d', '#8e24aa', '#fb8c00'];
/** How many shapes a task has, and how many of them are of the kind asked. */
export const SHAPES_TOTAL = 8;
export const SHAPES_MIN_TARGETS = 2;
export const SHAPES_MAX_TARGETS = 4;

/**
 * A new task: a kind other than the last one, 2–4 shapes of it among 8. A square is a rectangle too, so the
 * rectangles are never asked among squares; the squares are asked among rectangles — telling them apart is the point.
 */
export function makeShapesTask(rnd = Math.random, prevKind = null, set = 'basic') {
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const all = SHAPE_SETS[shapeSet(set)];
  const kinds = all.filter((k) => k !== prevKind);
  const kind = pick(kinds);
  const others = all.filter((k) => k !== kind && !(IS_ALSO[k] || []).includes(kind));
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
    // solids stand upright; a square or a rhombus barely turns (on a corner a square looks like a rhombus)
    turn: k === 'circle' || SOLIDS.has(k) ? 0 : k === 'square' || k === 'rhombus' ? Math.round(rnd() * 20) - 10 : Math.round(rnd() * 360),
    variant: Math.floor(rnd() * 3), // the triangle's shape or the rectangle's length
  }));
  return { kind, items };
}

/** How many shapes of the kind asked. */
export const targetsOf = (task) => task.items.filter((it) => it.kind === task.kind).length;

const r = (n) => Math.round(n * 10) / 10;
const pointsOf = (pts) => pts.map(([x, y]) => `${r(50 + x)},${r(50 + y)}`).join(' ');
/** A regular polygon of n corners, one at the top. */
const regular = (n, rad) => Array.from({ length: n }, (_, i) => {
  const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
  return [rad * Math.cos(a), rad * Math.sin(a)];
});

/**
 * The SVG of one shape in a 100×100 box: { tag, attrs } (a flat shape, turned about the middle), or for a solid
 * { tag: 'g', parts: [{ tag, attrs, shade }] } — its faces, shade 'base' | 'light' | 'dark' (lit from the top left),
 * or for a ball 'shine' and 'shadow' (white and black, see-through).
 * Triangles are of three shapes (equal sides, a right angle, a wide one); rectangles and ovals of three lengths,
 * never near a square or a circle; rhombi never near a square.
 */
export function shapeSvg({ kind, size, turn, variant = 0 }) {
  const s = 80 * size;
  const transform = turn ? `rotate(${turn} 50 50)` : undefined;
  if (SOLIDS.has(kind)) return { tag: 'g', parts: solidParts(kind, s, variant) };
  if (kind === 'circle') return { tag: 'circle', attrs: { cx: 50, cy: 50, r: r(s / 2) } };
  if (kind === 'oval') return { tag: 'ellipse', attrs: { cx: 50, cy: 50, rx: r(s / 2), ry: r(s / 2 / [1.5, 1.7, 1.9][variant % 3]), transform } };
  if (kind === 'rhombus') {
    const h = s / 2, w = h * [0.55, 0.65, 0.75][variant % 3];
    return { tag: 'polygon', attrs: { points: pointsOf([[0, -h], [w, 0], [0, h], [-w, 0]]), transform } };
  }
  if (kind === 'trapezoid') {
    const w = s / 2, h = s * 0.3;
    const top = [[[-w * 0.5, -h], [w * 0.5, -h]], [[-w, -h], [w * 0.2, -h]], [[-w * 0.35, -h], [w * 0.65, -h]]][variant % 3];
    return { tag: 'polygon', attrs: { points: pointsOf([...top, [w, h], [-w, h]]), transform } };
  }
  if (kind === 'parallelogram') {
    const w = s * 0.36, h = s * [0.26, 0.3, 0.34][variant % 3], o = s * 0.16;
    return { tag: 'polygon', attrs: { points: pointsOf([[-w + o, -h], [w + o, -h], [w - o, h], [-w - o, h]]), transform } };
  }
  if (kind === 'pentagon' || kind === 'hexagon') {
    return { tag: 'polygon', attrs: { points: pointsOf(regular(kind === 'pentagon' ? 5 : 6, s / 2)), transform } };
  }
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
  return { tag: 'polygon', attrs: { points: pointsOf(pts), transform } };
}

/** The faces of a solid, s — its size in the box; drawn back to front. */
function solidParts(kind, s, variant) {
  const poly = (pts, shade) => ({ tag: 'polygon', attrs: { points: pointsOf(pts) }, shade });
  const path = (d, shade) => ({ tag: 'path', attrs: { d }, shade });
  const P = (x, y) => `${r(50 + x)} ${r(50 + y)}`;
  if (kind === 'cube' || kind === 'cuboid') {
    // a box seen from the front, a little from above and the right: the front, the top, the right side
    const [w, h] = kind === 'cube' ? [s * 0.6, s * 0.6] : [[s * 0.8, s * 0.42], [s * 0.42, s * 0.78], [s * 0.72, s * 0.5]][variant % 3];
    const d = Math.min(w, h, s * 0.5) * 0.45 + s * 0.04;
    const x0 = -(w + d) / 2, y0 = -(h - d) / 2; // the front's top left
    return [
      poly([[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]], 'base'),
      poly([[x0, y0], [x0 + d, y0 - d], [x0 + w + d, y0 - d], [x0 + w, y0]], 'light'),
      poly([[x0 + w, y0], [x0 + w + d, y0 - d], [x0 + w + d, y0 + h - d], [x0 + w, y0 + h]], 'dark'),
    ];
  }
  if (kind === 'ball') {
    const rad = s / 2;
    return [
      { tag: 'circle', attrs: { cx: 50, cy: 50, r: r(rad) }, shade: 'base' },
      // the shine and the shadow make it round: a ball, not a circle
      { tag: 'ellipse', attrs: { cx: r(50 - rad * 0.32), cy: r(50 - rad * 0.36), rx: r(rad * 0.3), ry: r(rad * 0.2), transform: `rotate(-35 ${r(50 - rad * 0.32)} ${r(50 - rad * 0.36)})` }, shade: 'shine' },
      // a crescent along the lower right edge: the outer arc on the ball, the inner one a wider circle's
      path(`M ${P(-rad * 0.87, rad * 0.5)} A ${r(rad)} ${r(rad)} 0 0 0 ${P(rad * 0.5, -rad * 0.87)} A ${r(rad * 1.25)} ${r(rad * 1.25)} 0 0 1 ${P(-rad * 0.87, rad * 0.5)} Z`, 'shadow'),
    ];
  }
  if (kind === 'cylinder') {
    const [rx, hh] = [[s * 0.3, s * 0.36], [s * 0.38, s * 0.24], [s * 0.24, s * 0.42]][variant % 3];
    const ry = rx * 0.35;
    return [
      path(`M ${P(-rx, -hh)} L ${P(-rx, hh)} A ${r(rx)} ${r(ry)} 0 0 0 ${P(rx, hh)} L ${P(rx, -hh)} Z`, 'base'),
      { tag: 'ellipse', attrs: { cx: 50, cy: r(50 - hh), rx: r(rx), ry: r(ry) }, shade: 'light' },
    ];
  }
  if (kind === 'cone') {
    const [rx, hh] = [[s * 0.34, s * 0.42], [s * 0.42, s * 0.34], [s * 0.28, s * 0.46]][variant % 3];
    const ry = rx * 0.35, base = hh * 0.8;
    return [
      path(`M ${P(0, -hh)} L ${P(-rx, base)} A ${r(rx)} ${r(ry)} 0 0 0 ${P(rx, base)} Z`, 'base'),
      path(`M ${P(0, -hh)} L ${P(rx * 0.35, base + ry * 0.94)} A ${r(rx)} ${r(ry)} 0 0 0 ${P(rx, base)} Z`, 'dark'),
    ];
  }
  // a pyramid on a square: two faces seen, the right one in shadow
  const [w, hh] = [[s * 0.46, s * 0.42], [s * 0.5, s * 0.36], [s * 0.4, s * 0.46]][variant % 3];
  const apex = [0, -hh], left = [-w, hh * 0.62], front = [w * 0.15, hh], right = [w, hh * 0.62];
  return [poly([apex, left, front], 'base'), poly([apex, front, right], 'dark')];
}

/** The colour of a face: lighter or darker than the shape's colour (#rrggbb). */
export function shade(hex, how) {
  const k = { base: 0, light: 0.35, dark: -0.3 }[how] ?? 0;
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const out = c.map((v) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k)));
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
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
