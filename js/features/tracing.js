import { pointsToPathD } from '../render/path.js';
import { createSvgElement, easeInOutCubic } from '../render/svg.js';

/**
 * "Trace" mode — with a finger, mouse or stylus
 * strokes: [{ pts, parts: [{ pts, kind: 'letter' | 'join' | 'dot' }] }]
 */
export const TRACE_COLORS = { letter: '#1d4ed8', join: '#f97316', dot: '#1d4ed8' };

/**
 * How neat a traced stroke must be: the guide is in sight, so the child is asked to keep to it.
 * PRECISION — the share of the ink near the guide (within NEAR × tolerance); COVERAGE — the share of the guide
 * covered; PROGRESS — how far along the guide, in its direction; WANDER — the ink may be at most this many times
 * longer than the part of the guide it went along (no zigzags and scribbles), plus SLACK × tolerance.
 */
export const TRACE = { NEAR: 1.25, PRECISION: 0.85, COVERAGE: 0.8, PROGRESS: 0.85, WANDER: 1.6, SLACK: 2 };

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const lengthOf = (pts) => pts.reduce((acc, p, i) => (i ? acc + dist(pts[i - 1], p) : 0), 0);

/**
 * Judges one traced stroke. G — the guide points, U — the ink resampled evenly, tol — the tolerance (sheet units),
 * partialProgress — how far an unfinished try before it went. Returns { verdict: 'accept' | 'partial' | 'reject',
 * progress, msg }.
 */
export function judgeStroke(G, U, tol, partialProgress = 0) {
  const guideLen = lengthOf(G);
  const userLen = lengthOf(U);
  // Accept a start near any of the first guide points (the small entry hook may be skipped)
  const headCount = Math.max(6, Math.round(G.length * 0.12));
  let startIdx = 0, bestStart = Infinity;
  for (let j = 0; j < Math.min(headCount, G.length); j++) {
    const dj = dist(U[0], G[j]);
    if (dj < bestStart) { bestStart = dj; startIdx = j; }
  }
  const startOk = bestStart <= tol * 2.3;

  // Progress along the guide in the correct direction
  let cur = startIdx, reached = startIdx;
  U.forEach((u) => {
    let best = -1, bestD = Infinity;
    for (let j = Math.max(0, cur - 6); j <= Math.min(G.length - 1, cur + 18); j++) {
      const dj = dist(u, G[j]);
      if (dj < bestD) { bestD = dj; best = j; }
    }
    if (best >= 0 && bestD <= tol * 1.7) { cur = best; reached = Math.max(reached, best); }
  });
  const progress = reached / (G.length - 1);
  const coverage = G.filter((g) => U.some((u) => dist(u, g) <= tol * 1.1)).length / G.length;
  const precision = U.filter((u) => G.some((g) => dist(u, g) <= tol * TRACE.NEAR)).length / Math.max(1, U.length);
  // the ink against the part of the guide it went along: a zigzag or a scribble is much longer
  const along = lengthOf(G.slice(startIdx, reached + 1));
  const wanders = userLen > along * TRACE.WANDER + tol * TRACE.SLACK;
  const neat = precision >= TRACE.PRECISION && !wanders;

  if (startOk && neat && progress >= TRACE.PROGRESS && coverage >= TRACE.COVERAGE) return { verdict: 'accept', progress };
  if (startOk && neat && progress > partialProgress + 0.04 && progress < TRACE.PROGRESS) return { verdict: 'partial', progress };

  let msg;
  if (userLen < guideLen * 0.25 && userLen < 25) msg = 'Проведи лінію повністю, не відриваючи пальця.';
  else if (!startOk) msg = 'Почни від червоної крапки.';
  else if (wanders) msg = 'Веди одну рівну лінію, без карлючок.';
  else if (precision < TRACE.PRECISION) msg = 'Намагайся вести точно по пунктиру.';
  else if (progress < TRACE.PROGRESS && coverage >= 0.55) msg = 'Веди в напрямку стрілки і доведи до кінця.';
  else msg = 'Доведи лінію до кінця.';
  return { verdict: 'reject', progress, msg };
}

export class TracingSession {
  constructor(svg, strokes, callbacks = {}) {
    this.svg = svg;
    this.strokes = strokes;
    this.cb = callbacks;
    this.idx = 0;
    this.fails = 0;
    this.failsOnStroke = 0;
    this.penSeen = false;
    this.activePointer = null;
    this.pointerType = 'mouse';
    this.userPts = [];
    this.demoRaf = null;
    this.finished = false;

    this.prevTouchAction = svg.style.touchAction;
    svg.style.touchAction = 'none';
    svg.classList.add('is-tracing');

    this.layer = createSvgElement('g', { class: 'trace-layer' });
    this.guideLayer = createSvgElement('g');
    this.currentLayer = createSvgElement('g');
    this.doneLayer = createSvgElement('g');
    this.inkLayer = createSvgElement('g');
    this.markerLayer = createSvgElement('g', { 'pointer-events': 'none' });
    [this.guideLayer, this.currentLayer, this.doneLayer, this.inkLayer, this.markerLayer].forEach(l => this.layer.appendChild(l));
    svg.appendChild(this.layer);

    strokes.forEach(st => st.parts.forEach(part => this.drawPart(this.guideLayer, part, { color: '#e5e7eb', width: 13 })));

    this.onDown = this.onDown.bind(this);
    this.onMove = this.onMove.bind(this);
    this.onUp = this.onUp.bind(this);
    svg.addEventListener('pointerdown', this.onDown);
    svg.addEventListener('pointermove', this.onMove);
    svg.addEventListener('pointerup', this.onUp);
    svg.addEventListener('pointercancel', this.onUp);

    this.showCurrent();
  }

  isDotStroke(st) { return st.parts.length === 1 && st.parts[0].kind === 'dot'; }

  drawPart(layer, part, { color, width, dash = null, opacity = 1 }) {
    if (part.kind === 'dot') {
      const p = part.pts[0];
      layer.appendChild(createSvgElement('circle', { cx: p[0], cy: p[1], r: width * 0.62, fill: color, opacity }));
      return;
    }
    const attrs = {
      d: pointsToPathD(part.pts), fill: 'none', stroke: color, 'stroke-width': width,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity
    };
    if (dash) attrs['stroke-dasharray'] = dash;
    layer.appendChild(createSvgElement('path', attrs));
  }

  showCurrent() {
    this.currentLayer.innerHTML = '';
    this.markerLayer.innerHTML = '';
    if (this.idx >= this.strokes.length) return;
    const st = this.strokes[this.idx];
    st.parts.forEach(part => {
      const tint = part.kind === 'join' ? '#fed7aa' : '#bfdbfe';
      const line = part.kind === 'join' ? '#fb923c' : '#60a5fa';
      this.drawPart(this.currentLayer, part, { color: tint, width: 19 });
      if (part.kind !== 'dot') this.drawPart(this.currentLayer, part, { color: line, width: 3, dash: '6 8' });
    });
    const G = st.pts;
    const p0 = G[0];
    if (!this.isDotStroke(st)) {
      const pA = G[Math.min(5, G.length - 1)], pB = G[Math.min(9, G.length - 1)];
      const ang = Math.atan2(pB[1] - pA[1], pB[0] - pA[0]) * 180 / Math.PI;
      const arrow = createSvgElement('polygon', {
        points: '-7,-7 9,0 -7,7', fill: '#dc2626', stroke: '#ffffff', 'stroke-width': '1.5',
        transform: `translate(${pB[0].toFixed(1)} ${pB[1].toFixed(1)}) rotate(${ang.toFixed(1)})`
      });
      this.markerLayer.appendChild(arrow);
    }
    this.markerLayer.appendChild(createSvgElement('circle', { cx: p0[0], cy: p0[1], r: 11, fill: '#ef4444', stroke: '#ffffff', 'stroke-width': 3, class: 'trace-start-dot' }));
    const num = createSvgElement('text', {
      x: p0[0], y: p0[1] + 4.5, 'text-anchor': 'middle', 'font-size': '13', 'font-weight': '800', fill: '#ffffff',
      'font-family': 'system-ui, sans-serif'
    });
    num.textContent = String(this.idx + 1);
    this.markerLayer.appendChild(num);
    if (typeof this.cb.onStrokeStart === 'function') this.cb.onStrokeStart(this.idx);
  }

  toSvgPoint(evt) {
    const pt = this.svg.createSVGPoint();
    pt.x = evt.clientX; pt.y = evt.clientY;
    const ctm = this.svg.getScreenCTM();
    if (!ctm) return [evt.clientX, evt.clientY];
    const r = pt.matrixTransform(ctm.inverse());
    return [r.x, r.y];
  }

  onDown(evt) {
    if (this.finished || this.activePointer !== null) return;
    if (evt.pointerType === 'pen') this.penSeen = true;
    if (this.penSeen && evt.pointerType === 'touch') return; // palm resting on the screen while writing with a stylus
    this.stopDemo();
    evt.preventDefault();
    // the page may still be scrolling smoothly to the task: stop it, so the canvas does not slide under the finger
    if (typeof window !== 'undefined' && window.scrollTo) window.scrollTo({ top: window.scrollY, behavior: 'instant' });
    this.svg.classList.add('pen-down');
    this.activePointer = evt.pointerId;
    this.pointerType = evt.pointerType || 'mouse';
    try { this.svg.setPointerCapture(evt.pointerId); } catch (e) { /* ignore */ }
    const p0 = this.toSvgPoint(evt);
    // If the child lifts the finger mid-stroke and resumes from the same spot, continue instead of starting over
    const partial = this.partialPts;
    if (partial && partial.length && Math.hypot(p0[0] - partial[partial.length - 1][0], p0[1] - partial[partial.length - 1][1]) <= this.tolerance() * 1.8) {
      this.userPts = partial.concat([p0]);
    } else {
      this.partialPts = null;
      this.partialProgress = 0;
      this.inkLayer.innerHTML = '';
      this.userPts = [p0];
    }
    this.lastPressure = evt.pressure || 0.5;
  }

  onMove(evt) {
    if (evt.pointerId !== this.activePointer) return;
    evt.preventDefault();
    const events = typeof evt.getCoalescedEvents === 'function' ? evt.getCoalescedEvents() : [evt];
    (events.length ? events : [evt]).forEach(e => {
      const p = this.toSvgPoint(e);
      const last = this.userPts[this.userPts.length - 1];
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 1.2) return;
      const pressure = this.pointerType === 'pen' ? (e.pressure || 0.5) : 0.5;
      const width = this.pointerType === 'pen' ? 5 + pressure * 11 : 10;
      this.inkLayer.appendChild(createSvgElement('line', {
        x1: last[0].toFixed(1), y1: last[1].toFixed(1), x2: p[0].toFixed(1), y2: p[1].toFixed(1),
        stroke: '#0f172a', 'stroke-width': width.toFixed(1), 'stroke-linecap': 'round', opacity: '0.85'
      }));
      this.userPts.push(p);
    });
  }

  onUp(evt) {
    if (evt.pointerId !== this.activePointer) return;
    this.activePointer = null;
    this.svg.classList.remove('pen-down');
    try { this.svg.releasePointerCapture(evt.pointerId); } catch (e) { /* ignore */ }
    this.evaluate();
  }

  tolerance() {
    const ctm = this.svg.getScreenCTM();
    const scale = ctm ? Math.abs(ctm.a) || 1 : 1;
    const px = this.pointerType === 'touch' ? 30 : 20;
    return Math.max(17, px / scale);
  }

  evaluate() {
    const st = this.strokes[this.idx];
    if (!st) return;
    const tol = this.tolerance();
    const G = st.pts;
    const U = this.resampleUser(this.userPts, 3);
    const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

    if (this.isDotStroke(st)) {
      const near = U.some(u => d(u, G[0]) <= tol * 1.8);
      if (near) this.acceptStroke();
      else this.rejectStroke('Постав крапку там, де червоне коло.');
      return;
    }

    const v = judgeStroke(G, U, tol, this.partialProgress || 0);
    if (v.verdict === 'accept') { this.acceptStroke(); return; }
    // Correct start and accurate line but the stroke is unfinished — keep it so it can be continued
    if (v.verdict === 'partial') {
      this.partialPts = this.userPts.slice();
      this.partialProgress = v.progress;
      if (typeof this.cb.onPartial === 'function') this.cb.onPartial('Добре! Продовжуй лінію з того місця, де зупинився.');
      return;
    }
    this.partialPts = null;
    this.partialProgress = 0;
    this.rejectStroke(v.msg);
  }

  resampleUser(pts, step) {
    if (pts.length < 2) return pts.slice();
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const a = out[out.length - 1], b = pts[i];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.floor(len / step);
      for (let k = 1; k <= n; k++) out.push([a[0] + (b[0] - a[0]) * (k * step / len), a[1] + (b[1] - a[1]) * (k * step / len)]);
      if (len - n * step > 0.5) out.push(b);
    }
    return out;
  }

  acceptStroke() {
    this.partialPts = null;
    this.partialProgress = 0;
    const st = this.strokes[this.idx];
    this.inkLayer.innerHTML = '';
    st.parts.forEach(part => this.drawPart(this.doneLayer, part, { color: TRACE_COLORS[part.kind] || TRACE_COLORS.letter, width: 11 }));
    this.idx += 1;
    this.failsOnStroke = 0;
    if (this.idx >= this.strokes.length) {
      this.finished = true;
      this.currentLayer.innerHTML = '';
      this.markerLayer.innerHTML = '';
      const stars = this.fails === 0 ? 3 : (this.fails <= 2 ? 2 : 1);
      if (typeof this.cb.onFinish === 'function') this.cb.onFinish(stars);
    } else {
      this.showCurrent();
    }
  }

  rejectStroke(msg) {
    this.fails += 1;
    this.failsOnStroke += 1;
    this.inkLayer.querySelectorAll('line').forEach(l => l.setAttribute('stroke', '#dc2626'));
    const layer = this.inkLayer;
    setTimeout(() => { if (this.activePointer === null) layer.innerHTML = ''; }, 650);
    if (typeof this.cb.onFail === 'function') this.cb.onFail(msg, this.failsOnStroke);
    if (this.failsOnStroke >= 3) {
      this.failsOnStroke = 0;
      setTimeout(() => this.demo(), 700);
    }
  }

  demo() {
    if (this.finished) return;
    this.stopDemo();
    const st = this.strokes[this.idx];
    const G = st.pts;
    const path = createSvgElement('path', {
      d: pointsToPathD(G), fill: 'none', stroke: '#f59e0b', 'stroke-width': 9,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: '0.9'
    });
    const pen = createSvgElement('circle', { r: 9, fill: '#ea580c', stroke: '#ffffff', 'stroke-width': 2.5 });
    this.markerLayer.appendChild(path);
    this.markerLayer.appendChild(pen);
    const len = Math.max(path.getTotalLength(), 1);
    path.setAttribute('stroke-dasharray', `${len} ${len}`);
    path.setAttribute('stroke-dashoffset', `${len}`);
    const duration = len < 3 ? 500 : Math.min(3600, Math.max(700, len * 6));
    const t0 = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - t0) / duration);
      const cur = len * easeInOutCubic(t);
      path.setAttribute('stroke-dashoffset', (len - cur).toFixed(2));
      const p = path.getPointAtLength(cur);
      pen.setAttribute('cx', p.x.toFixed(1));
      pen.setAttribute('cy', p.y.toFixed(1));
      if (t < 1) this.demoRaf = requestAnimationFrame(step);
      else this.demoRaf = setTimeout(() => { this.demoRaf = null; this.showCurrent(); }, 500);
    };
    this.demoRaf = requestAnimationFrame(step);
    if (typeof this.cb.onDemo === 'function') this.cb.onDemo(this.idx);
  }

  stopDemo() {
    if (this.demoRaf !== null) {
      cancelAnimationFrame(this.demoRaf);
      clearTimeout(this.demoRaf);
      this.demoRaf = null;
      this.showCurrent();
    }
  }

  destroy() {
    this.stopDemo();
    this.svg.removeEventListener('pointerdown', this.onDown);
    this.svg.removeEventListener('pointermove', this.onMove);
    this.svg.removeEventListener('pointerup', this.onUp);
    this.svg.removeEventListener('pointercancel', this.onUp);
    this.svg.style.touchAction = this.prevTouchAction || '';
    this.svg.classList.remove('is-tracing', 'pen-down');
    if (this.layer.parentNode) this.layer.parentNode.removeChild(this.layer);
  }
}

export function starsText(n) { return '⭐'.repeat(n) + '☆'.repeat(3 - n); }

