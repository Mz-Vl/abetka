import { speechManager } from '../audio/speech.js';
import { LINE_MAX, LINE_SPAN, NUMBER_WORDS, OPS, RANGES, exampleMax, exampleText, jumpsFor, jumpsText, lineBase, makeExample, exampleWords, resultOf, resultSpeech, taskText } from '../data/numbers.js';
import { createSvgElement, easeInOutCubic } from '../render/svg.js';
import { MathProgress } from '../state/math-progress.js';
import { ARC_DRAWN, FROG, LINE_GEOM, TOTAL_ARC, arcPoint, totalSpan, arcTangent, arrowHeadPoints, clipToFrog, drawnEnd, frogCentre, frogRestCentre, xOf } from '../geometry/number-line.js';

/**
 * Number line («числовий промінь») within 10 or 20: a frog stands on the first number and jumps one step at a time —
 * to the right to add, to the left to subtract. It always shows 11 numbers: 0–10, or within 20 the stretch
 * the example fits in (8 + 5 → 6–16), so the numbers stay big enough to tap. The picture is drawn in slots 0–10
 * (the geometry), the numbers are slot + base. The child solves first: «Спробуй» — only the example is given, the
 * child taps where the frog jumps (which way and how many times is theirs to work out). «Дивись» (the frog jumps by
 * itself) is a hint: it opens after DEMO_AFTER wrong taps, once solved, or for an example brought from «Приклади».
 */
const MODES = ['try', 'watch'];
/** Wrong taps on one example before «Дивись» opens. */
export const DEMO_AFTER = 2;
const MODE_TITLES = { watch: 'Дивись', try: 'Спробуй' };
const COLORS = { '+': '#ea580c', '-': '#7c3aed' };
const TIMING = { intro: 1600, jump: 650, pause: 320, tryJump: 420, total: 700 };

export class NumberLineTrainer {
  constructor({ kind = 'mix', max = LINE_MAX, rnd = Math.random } = {}) {
    this.svg = document.getElementById('svg-numline');
    this.eqEl = document.getElementById('line-equation');
    this.hintEl = document.getElementById('hint-numline');
    this.hintTextEl = document.getElementById('hint-text-numline');
    this.speakBtn = document.getElementById('btn-speak-numline');
    this.restartBtn = document.getElementById('btn-restart-numline');
    this.nextBtn = document.getElementById('btn-next-numline');
    this.nextLabelEl = document.getElementById('text-next-numline');
    this.modeBtns = [...document.querySelectorAll('.line-mode-btn')];
    this.kindBtns = [...document.querySelectorAll('[data-line-kind]')];
    this.rangeBtns = [...document.querySelectorAll('[data-line-range]')];
    this.kind = kind;
    this.max = RANGES.includes(max) ? max : LINE_MAX;
    this.base = 0;
    this.onRangeChange = null;
    this.rnd = rnd;
    this.slow = false;
    this.rafId = null;
    this.onSolved = null;
    this.onModeChange = null;
    this.speechText = '';

    this.modeBtns.forEach((b) => b.addEventListener('click', () => this.requestMode(b.dataset.mode)));
    this.kindBtns.forEach((b) => b.addEventListener('click', () => this.setKind(b.dataset.lineKind)));
    this.rangeBtns.forEach((b) => b.addEventListener('click', () => this.setRange(Number(b.dataset.lineRange), true)));
    this.restartBtn.addEventListener('click', () => this.restart());
    this.nextBtn.addEventListener('click', () => this.goNext());
    this.speakBtn.addEventListener('click', () => speechManager.speak(this.speechText, this.speakBtn));
    this.syncKindButtons();
    this.newExample(false);
  }

  setSlowMode(slow) { this.slow = Boolean(slow); }
  get speed() { return this.slow ? 1.8 : 1; }

  setKind(kind) {
    if (!['+', '-', 'mix'].includes(kind) || kind === this.kind) return;
    this.kind = kind;
    this.syncKindButtons();
    this.newExample(true);
  }

  /** Within 10 or within 20: a new example in the new range (byChild: picked here — it starts at once). */
  setRange(max, byChild = false) {
    if (!RANGES.includes(max) || max === this.max) return;
    this.max = max;
    this.syncKindButtons();
    if (byChild && typeof this.onRangeChange === 'function') this.onRangeChange(max);
    this.newExample(byChild);
  }

  syncKindButtons() {
    this.kindBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lineKind === this.kind)));
    this.rangeBtns.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.lineRange) === this.max)));
  }

  /** Slot on the picture (0–10) of number n. */
  slot(n) { return n - this.base; }

  /** A new example starts with «Спробуй»: the child solves it first. */
  newExample(autoStart = true) {
    this.example = makeExample(this.kind, this.rnd, this.example || null, this.max);
    this.watched = false;
    this.solved = false;
    this.mistakes = 0;
    this.demoOpen = false;
    this.mode = 'try';
    this.syncButtons();
    if (autoStart) this.restart(); else this.drawStatic();
  }

  /** Shows a given example (from «Приклади», as a hint there), starting with «Дивись»; the screen restarts it on entry. */
  showExample(ex) {
    this.example = { a: ex.a, b: ex.b, op: ex.op };
    this.watched = false;
    this.solved = false;
    this.mistakes = 0;
    this.demoOpen = true;
    this.mode = 'watch';
    this.syncButtons();
  }

  /** «Спробуй» is always open; «Дивись» is a hint: after DEMO_AFTER wrong taps, once solved, or from «Приклади». */
  isUnlocked(mode) { return mode === 'try' || this.demoOpen || this.solved || this.mistakes >= DEMO_AFTER; }

  requestMode(mode) {
    if (!MODES.includes(mode)) return;
    if (!this.isUnlocked(mode)) {
      this.setHint('Спершу спробуй сам: натискай на числа, куди стрибне жабка.', 'Спершу спробуй сам.');
      speechManager.speak('Спершу спробуй сам.', null, true);
      return;
    }
    this.setMode(mode);
  }

  setMode(mode) {
    this.mode = mode;
    this.syncButtons();
    if (typeof this.onModeChange === 'function') this.onModeChange(mode);
    this.restart();
  }

  /** "Next": after watching, back to «Спробуй»; solved — the next example. */
  goNext() {
    if (this.mode === 'watch' && !this.solved) {
      if (this.watched) this.setMode('try');
      else this.say('Додивись до кінця — тоді спробуєш сам.', 'Спершу додивись.');
      return;
    }
    if (this.mode === 'try' && !this.solved) {
      this.say('Спершу допоможи жабці доскакати — тоді буде новий приклад.', 'Спершу доскач до кінця.');
      return;
    }
    this.newExample(true);
    if (typeof this.onModeChange === 'function') this.onModeChange('try');
  }

  syncButtons() {
    this.modeBtns.forEach((b) => {
      const locked = !this.isUnlocked(b.dataset.mode);
      b.setAttribute('aria-pressed', String(b.dataset.mode === this.mode));
      b.classList.toggle('locked', locked);
      if (locked) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
    });
    const toTry = this.mode === 'watch' && !this.solved;
    this.nextLabelEl.textContent = toTry ? `Далі: ${MODE_TITLES.try}` : 'Новий приклад';
    this.nextBtn.classList.toggle('ready', (toTry && this.watched) || this.solved);
    this.modeBtns.find((b) => b.dataset.mode === 'watch')?.classList.toggle('line-demo-ready', this.isUnlocked('watch') && !this.solved && this.mode === 'try');
  }

  setHint(text, speech = text, success = false) {
    this.hintTextEl.textContent = text;
    this.speechText = speech;
    this.hintEl.classList.toggle('success-banner', success);
  }

  /** Shows text and says speech — a few words, the child wants to tap on (the screen keeps the details). */
  say(text, speech = text) {
    this.setHint(text, speech);
    speechManager.speak(speech, null, true);
  }

  stopLoop() {
    if (this.rafId !== null) { cancelAnimationFrame(this.rafId); this.rafId = null; }
  }

  // ---------- Drawing ----------
  drawStatic() {
    const ex = this.example;
    this.base = lineBase(ex);
    this.svg.innerHTML = '';
    const { y } = LINE_GEOM;
    const g = createSvgElement('g', { class: 'line-axis' });
    // a ray: starts at 0 and goes on to the right
    const end = xOf(LINE_SPAN) + 30; // tip of the arrow: a big arrowhead shows which way the numbers grow
    // a stretch of the line (not from 0): the line runs on past the first number, to the edge — it goes on to 0
    const start = this.base > 0 ? 0 : xOf(0) - 8;
    g.appendChild(createSvgElement('line', { 'data-from': String(this.base), x1: start, y1: y, x2: end - 12, y2: y, stroke: '#3a3a3c', 'stroke-width': 3, 'stroke-linecap': this.base > 0 ? 'butt' : 'round' }));
    g.appendChild(createSvgElement('polygon', { class: 'line-arrow', points: `${end},${y} ${end - 18},${y - 10} ${end - 18},${y + 10}`, fill: '#3a3a3c', 'stroke-linejoin': 'round' }));
    this.svg.appendChild(g);
    this.arcLayer = createSvgElement('g', { class: 'line-arcs' });
    this.svg.appendChild(this.arcLayer);
    this.numberEls = [];
    for (let i = 0; i <= LINE_SPAN; i++) {
      const n = this.base + i;
      const x = xOf(i);
      // 10 stands out within 20: going over ten is the hard part
      const num = createSvgElement('g', { class: `line-number${n === 10 && exampleMax(ex) > LINE_MAX ? ' ten' : ''}`, 'data-n': String(n) });
      num.appendChild(createSvgElement('rect', { x: x - LINE_GEOM.step / 2, y: y - 64, width: LINE_GEOM.step, height: 110, fill: 'transparent' }));
      num.appendChild(createSvgElement('line', { x1: x, y1: y - 9, x2: x, y2: y + 9, stroke: '#3a3a3c', 'stroke-width': 2.5 }));
      num.appendChild(createSvgElement('circle', { class: 'line-number-bg', cx: x, cy: y + 31, r: 15, fill: 'transparent' }));
      const label = createSvgElement('text', { x, y: y + 38, 'text-anchor': 'middle', 'font-size': 19, 'font-weight': 800, fill: '#1c1c1e' });
      label.textContent = String(n);
      num.appendChild(label);
      num.addEventListener('click', () => this.tapNumber(n));
      num.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.tapNumber(n); }
      });
      this.svg.appendChild(num);
      this.numberEls.push(num);
    }
    this.mark(ex.a, 'start');
    this.frog = createSvgElement('text', { class: 'line-frog', 'text-anchor': 'middle', 'font-size': FROG.fontSize, 'aria-hidden': 'true' });
    this.frog.textContent = '🐸';
    this.svg.appendChild(this.frog);
    this.activeArc = null;
    this.placeFrog(frogRestCentre(this.slot(ex.a)));
    this.eqEl.textContent = exampleText(ex);
    this.eqEl.setAttribute('aria-label', `${ex.a} ${OPS[ex.op].word} ${ex.b} дорівнює ?`);
    const shown = this.base > 0 ? `Числовий промінь, числа від ${this.base} до ${this.base + LINE_SPAN}` : `Числовий промінь від 0 до ${LINE_SPAN}`;
    this.svg.setAttribute('aria-label', `${shown}. Жабка на числі ${ex.a}.`);
    this.setTappable(false);
  }

  /** The frog rides just above the tip of the arc, so the arrowhead under it stays visible and moves with it. */
  placeFrog([cx, cy]) {
    this.frog.setAttribute('x', cx.toFixed(1));
    this.frog.setAttribute('y', (cy + FROG.baselineBelowCentre).toFixed(1));
  }

  mark(n, cls) { this.numberEls[this.slot(n)]?.classList.add(cls); }

  setTappable(on) {
    this.numberEls.forEach((el, i) => {
      if (on) {
        el.setAttribute('role', 'button');
        el.setAttribute('tabindex', '0');
        el.setAttribute('aria-label', `Число ${this.base + i}`);
      } else {
        ['role', 'tabindex', 'aria-label'].forEach((a) => el.removeAttribute(a));
      }
    });
    this.svg.classList.toggle('line-tappable', on);
  }

  /**
   * Draws the arc of the jump the frog is making (progress 0..1, the frog at the end of it): only this arc has
   * an arrowhead, and it stops just in front of the frog's head. Once the frog moves on, the arc before it gets
   * its full length back and loses its arrowhead: the small arcs only help to count the jumps, the one big arc
   * drawn at the end shows the whole move («+5», «−2»).
   */
  drawArc(from, to, progress = 1) {
    const key = `${from}-${to}`;
    if (this.activeArc && this.activeArc.key !== key) this.renderArc(this.activeArc.from, this.activeArc.to, 1, null);
    this.activeArc = { key, from, to };
    this.renderArc(from, to, progress, frogCentre(this.slot(from), this.slot(to), progress));
  }

  /** One arc: from just above the start number to just above the landing one, or to the frog if it is given. */
  renderArc(from, to, progress, frog) {
    const end = this.arcPath(`[data-jump="${from}-${to}"]`, { 'data-jump': `${from}-${to}`, class: 'line-step' }, from, to, progress, frog, LINE_GEOM.arc);
    // the arrowhead rides with the frog on the jump it is making; finished jumps keep a plain arc
    this.arrowHead(`[data-head="${from}-${to}"]`, { 'data-head': `${from}-${to}`, class: 'line-arc-head' }, from, to, frog ? end : null, {});
  }

  /** Draws (or updates) the path of an arc up to its drawn end; returns that end (null: nothing to draw yet). */
  arcPath(selector, attrs, fromN, toN, progress, frog, h, span = ARC_DRAWN) {
    const from = this.slot(fromN), to = this.slot(toN);
    let end = drawnEnd(progress, span);
    const t0 = span.from;
    if (end !== null && frog) end = clipToFrog(from, to, end, frog, 0, h);
    const pts = end === null ? [] : Array.from({ length: 25 }, (_, i) => arcPoint(from, to, t0 + ((end - t0) * i) / 24, h));
    if (pts.length) {
      // stop the line inside the arrowhead, so its round end does not blunt the tip
      const [dx, dy] = arcTangent(from, to, end, h);
      const len = Math.hypot(dx, dy) || 1;
      const [tx, ty] = pts[pts.length - 1];
      pts[pts.length - 1] = [tx - (dx / len) * 6, ty - (dy / len) * 6];
    }
    let path = this.arcLayer.querySelector(selector);
    if (!path) {
      path = createSvgElement('path', { ...attrs, fill: 'none', stroke: COLORS[this.example.op], 'stroke-linecap': 'round' });
      this.arcLayer.appendChild(path);
    }
    path.setAttribute('d', pts.map(([x, y], i) => `${i ? 'L' : 'M'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' '));
    return end;
  }

  /** An arrowhead at the drawn end of an arc (hidden when end is null). */
  arrowHead(selector, attrs, fromN, toN, end, opts) {
    const from = this.slot(fromN), to = this.slot(toN);
    let head = this.arcLayer.querySelector(selector);
    if (!head) {
      head = createSvgElement('polygon', { ...attrs, fill: COLORS[this.example.op] });
      this.arcLayer.appendChild(head);
    }
    if (end !== null) head.setAttribute('points', arrowHeadPoints(from, to, end, opts));
    head.style.visibility = end === null ? 'hidden' : 'visible';
    return head;
  }

  /**
   * After the last jump: the small arcs fade and one big arc grows from the first number to the frog,
   * with a big arrowhead at the frog's head and the whole move on top («+5», «−2»). Calls done() at the end.
   */
  drawTotal(done) {
    const ex = this.example;
    const r = resultOf(ex);
    this.activeArc = null;
    this.arcLayer.querySelectorAll('[data-head]').forEach((el) => { el.style.visibility = 'hidden'; });
    this.arcLayer.classList.add('faded');
    // one jump: the big arc says it all, the small one under it would only double it
    this.arcLayer.classList.toggle('single', ex.b === 1);
    const frog = frogRestCentre(this.slot(r));
    // the frog already stands on the answer: the big arc grows up to its head
    const draw = (p) => {
      const end = this.arcPath('[data-total]', { 'data-total': `${ex.a}-${r}`, class: 'line-total' }, ex.a, r, p, frog, TOTAL_ARC, totalSpan(ex.b));
      this.arrowHead('[data-total-head]', { 'data-total-head': '', class: 'line-total-head' }, ex.a, r, end, { h: TOTAL_ARC, length: 14, width: 12 });
    };
    const finish = () => {
      draw(1);
      const [mx, my] = arcPoint(this.slot(ex.a), this.slot(r), 0.5, TOTAL_ARC);
      const label = createSvgElement('text', { 'data-total-label': '', class: 'line-total-label', x: mx.toFixed(1), y: (my - 8).toFixed(1), 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 900, fill: COLORS[ex.op] });
      label.textContent = `${OPS[ex.op].sign}${ex.b}`;
      this.arcLayer.appendChild(label);
      done();
    };
    let start = null;
    const frame = (now) => {
      if (start === null) start = now;
      const p = Math.min(1, (now - start) / (TIMING.total * this.speed));
      draw(easeInOutCubic(p));
      if (p < 1) { this.rafId = requestAnimationFrame(frame); return; }
      this.rafId = null;
      finish();
    };
    this.rafId = requestAnimationFrame(frame);
  }

  showResult() {
    const ex = this.example;
    const r = resultOf(ex);
    this.mark(r, 'result');
    this.eqEl.textContent = exampleText(ex, true);
    this.eqEl.setAttribute('aria-label', `${ex.a} ${OPS[ex.op].word} ${ex.b} дорівнює ${r}`);
    this.eqEl.classList.add('solved');
  }

  // ---------- Modes ----------
  restart() {
    this.stopLoop();
    speechManager.stop();
    this.drawStatic();
    this.eqEl.classList.remove('solved');
    this.hintEl.classList.remove('success-banner');
    this.syncButtons();
    if (this.mode === 'watch') this.startWatch(); else this.startTry();
  }

  startWatch() {
    const ex = this.example;
    const text = taskText(ex);
    // said: just the example; the jumps are counted aloud as the frog makes them
    this.setHint(text, `${exampleWords(ex)}.`);
    speechManager.speak(`${exampleWords(ex)}.`, null, true);
    const jumps = jumpsFor(ex);
    const per = (TIMING.jump + TIMING.pause) * this.speed;
    const intro = TIMING.intro * this.speed;
    let elapsed = 0, last = null, counted = 0;
    const frame = (now) => {
      if (last === null) last = now;
      elapsed += now - last;
      last = now;
      const t = elapsed - intro;
      const i = t < 0 ? -1 : Math.floor(t / per);
      // finished jumps: arcs and the frog on the landing number
      for (let k = counted; k < Math.min(i, jumps.length); k++) this.landJump(k);
      counted = Math.max(counted, Math.min(i, jumps.length));
      if (i >= 0 && i < jumps.length) {
        const from = i === 0 ? ex.a : jumps[i - 1];
        const p = Math.min(1, (t - i * per) / (TIMING.jump * this.speed));
        const e = easeInOutCubic(p);
        this.drawArc(from, jumps[i], e);
        this.placeFrog(frogCentre(this.slot(from), this.slot(jumps[i]), e));
        if (p >= 1 && counted === i) { this.landJump(i); counted = i + 1; }
      }
      if (counted >= jumps.length) {
        this.rafId = null;
        this.finishWatch();
        return;
      }
      this.rafId = requestAnimationFrame(frame);
    };
    this.rafId = requestAnimationFrame(frame);
  }

  landJump(k) {
    const ex = this.example;
    const jumps = jumpsFor(ex);
    const from = k === 0 ? ex.a : jumps[k - 1];
    this.drawArc(from, jumps[k], 1);
    this.placeFrog(frogRestCentre(this.slot(jumps[k])));
    speechManager.speak(NUMBER_WORDS[k + 1], null, true);
  }

  finishWatch() {
    this.drawTotal(() => this.afterWatch());
  }

  afterWatch() {
    const ex = this.example;
    this.showResult();
    this.watched = true;
    const text = `${exampleText(ex, true)}. ${jumpsText(ex.b).replace(/^./, (c) => c.toUpperCase())} ${OPS[ex.op].dir > 0 ? 'вправо' : 'вліво'} — і жабка на числі ${resultOf(ex)}.`;
    this.setHint(text, resultSpeech(ex), true);
    setTimeout(() => speechManager.speak(resultSpeech(ex), null, true), 350);
    this.syncButtons();
    if (typeof this.onWatched === 'function') this.onWatched();
  }

  startTry() {
    const ex = this.example;
    this.pos = ex.a;
    this.left = ex.b;
    this.setTappable(true);
    // only the example: which way and how many jumps the child works out
    const text = this.watched
      ? 'Тепер ти: натискай на числа, куди стрибне жабка.'
      : `Жабка стоїть на числі ${ex.a}. Натискай на числа, куди вона стрибне, щоб розв’язати приклад.`;
    const speech = `${exampleWords(ex)}.`;
    this.setHint(text, speech);
    speechManager.speak(speech, null, true);
  }

  tapNumber(n) {
    if (this.mode !== 'try' || this.left <= 0 || this.rafId !== null) return;
    const ex = this.example;
    const dir = OPS[ex.op].dir;
    const target = this.pos + dir;
    if (n === this.pos) return;
    if (n !== target) {
      const where = dir > 0 ? 'вправо' : 'вліво';
      const ahead = (n - this.pos) * dir > 0;
      this.mistakes += 1;
      const msg = ahead
        ? 'Не поспішай: стрибай по одному кроку, на сусіднє число.'
        : `Жабка стрибає ${where}${dir > 0 ? ' — ми додаємо' : ' — ми віднімаємо'}.`;
      // the demo opens as a hint after a few wrong taps
      const demo = this.mistakes === DEMO_AFTER ? ' Не виходить? Натисни «👀 Дивись» — жабка покаже.' : '';
      this.say(msg + demo, ahead ? 'По одному кроку.' : `Ні, ${where}.`);
      this.syncButtons();
      const el = this.numberEls[this.slot(n)];
      el?.classList.add('shake');
      setTimeout(() => el?.classList.remove('shake'), 400);
      return;
    }
    const from = this.pos;
    this.pos = target;
    this.left -= 1;
    const jumpNo = ex.b - this.left;
    speechManager.speak(NUMBER_WORDS[jumpNo], null, true);
    let start = null;
    const frame = (now) => {
      if (start === null) start = now;
      const p = Math.min(1, (now - start) / (TIMING.tryJump * this.speed));
      const e = easeInOutCubic(p);
      this.drawArc(from, target, e);
      this.placeFrog(frogCentre(this.slot(from), this.slot(target), e));
      if (p < 1) { this.rafId = requestAnimationFrame(frame); return; }
      this.rafId = null;
      this.drawArc(from, target, 1);
      if (this.left > 0) {
        // how many jumps are left is the child's to count
        this.setHint('Так! Стрибай далі.');
      } else {
        this.finishTry();
      }
    };
    this.rafId = requestAnimationFrame(frame);
  }

  finishTry() {
    this.setTappable(false);
    this.drawTotal(() => this.afterTry());
  }

  afterTry() {
    const ex = this.example;
    this.showResult();
    this.solved = true;
    MathProgress.solveLine();
    this.setHint(`Молодець! ${exampleText(ex, true)} ⭐`, `Молодець! ${resultSpeech(ex)}`, true);
    speechManager.speak(`Молодець! ${resultSpeech(ex)}`, null, true);
    this.syncButtons();
    if (typeof this.onSolved === 'function') this.onSolved();
  }
}
