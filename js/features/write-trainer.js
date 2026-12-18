import { speechManager } from '../audio/speech.js';
import { GRID_CONFIG } from '../config/grid.js';
import { RAW_LETTERS_SHAPES } from '../data/letters.js';
import { makeTasks, shown, wrCase, wrFeedback, wrOrder, wrQuestion, wrRight, wrRoundDone, wrShow } from '../data/write.js';
import { recognize, untraced } from '../recognize/printed.js';
import { pointsToPathD } from '../render/path.js';
import { createSvgElement } from '../render/svg.js';
import { WriteProgress } from '../state/write-progress.js';

/** After a letter written well the next task comes after this pause. */
export const WR_NEXT_DELAY = 1600;
const INK = '#1e3a8a';
const INK_RIGHT = '#15803d';
const MODEL = '#94a3b8';
/** A finger that moves less than this (in sheet units) between two points adds no point. */
const MIN_STEP = 1.5;

/**
 * «Письмо»: the printed letter is shown and said; the child writes it with a finger on a clean lined sheet and
 * presses «Готово». The recognizer says whether it is that letter: well → the ink turns green and the next letter
 * comes; not yet → what is wrong (never how the letter goes); after WR_MODEL_AFTER mistakes the model shows faintly
 * on the sheet. «На слух»: the letter is only said; the child recalls how it looks, and «💡 Підказка» shows it.
 */
export class WriteTrainer {
  constructor({ rnd = Math.random, caseMode, order, show } = {}) {
    this.svg = document.getElementById('svg-write');
    this.targetEl = document.getElementById('wr-target');
    this.countEl = document.getElementById('wr-count');
    this.hintEl = document.getElementById('hint-wr');
    this.hintTextEl = document.getElementById('hint-text-wr');
    this.speakBtn = document.getElementById('btn-speak-wr');
    this.doneBtn = document.getElementById('btn-done-wr');
    this.undoBtn = document.getElementById('btn-undo-wr');
    this.clearBtn = document.getElementById('btn-clear-wr');
    this.nextBtn = document.getElementById('btn-next-wr');
    this.peekBtn = document.getElementById('btn-peek-wr');
    this.showBtns = [...document.querySelectorAll('[data-wr-show]')];
    this.caseBtns = [...document.querySelectorAll('[data-wr-case]')];
    this.orderBtns = [...document.querySelectorAll('[data-wr-order]')];
    this.rnd = rnd;
    this.caseMode = wrCase(caseMode);
    this.order = wrOrder(order);
    this.show = wrShow(show);
    this.tasks = null;
    this.strokes = [];
    this.pen = null;
    this.timers = new Set();
    this.speechText = '';
    /** Called with { caseMode, order, show } when the child changes them. */
    this.onMode = null;

    this.drawSheet();
    // the loudspeaker by the letter says the task again (by ear it is all the child has)
    this.speakBtn.addEventListener('click', () => speechManager.speak(this.roundOver ? this.speechText : this.taskSpeech(), this.speakBtn));
    this.doneBtn.addEventListener('click', () => this.check());
    this.undoBtn.addEventListener('click', () => { this.strokes.pop(); this.afterInk(); });
    this.clearBtn.addEventListener('click', () => { this.strokes = []; this.afterInk(); });
    this.nextBtn.addEventListener('click', () => {
      if (!this.roundOver) return;
      this.newRound();
      this.ask();
    });
    this.caseBtns.forEach((b) => b.addEventListener('click', () => this.setMode({ caseMode: wrCase(b.dataset.wrCase) })));
    this.orderBtns.forEach((b) => b.addEventListener('click', () => {
      const order = wrOrder(b.dataset.wrOrder);
      // «🔀» shuffles again on every press
      if (order === 'alpha' && this.order === 'alpha') return;
      this.setMode({ order });
    }));
    this.showBtns.forEach((b) => b.addEventListener('click', () => {
      const show = wrShow(b.dataset.wrShow);
      if (show === this.show) return;
      this.show = show;
      this.syncButtons();
      this.onMode?.({ caseMode: this.caseMode, order: this.order, show });
      if (!this.tasks || this.roundOver) return;
      // the same letter, shown or hidden now
      this.peeked = false;
      this.showTask();
      this.ask();
    }));
    this.peekBtn.addEventListener('click', () => this.peek());
    this.listen();
    this.syncButtons();
  }

  /** By ear and not peeked yet: the screen does not tell the letter. */
  get hidden() { return this.show === 'ear' && !this.peeked; }

  /** «💡 Підказка»: by ear, the letter is shown; the task no longer counts as written from memory. */
  peek() {
    if (!this.hidden || this.roundOver) return;
    this.peeked = true;
    this.showTask();
  }

  setMode({ caseMode = this.caseMode, order = this.order }) {
    if (caseMode === this.caseMode && order === this.order && order === 'alpha') return;
    this.caseMode = caseMode;
    this.order = order;
    this.syncButtons();
    this.onMode?.({ caseMode, order, show: this.show });
    this.newRound();
    this.ask();
  }

  syncButtons() {
    this.caseBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.wrCase === this.caseMode)));
    this.orderBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.wrOrder === this.order)));
    this.showBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.wrShow === this.show)));
  }

  /** The clean sheet: the four lines of a school notebook, no slant (printed letters stand upright). */
  drawSheet() {
    const { width, height } = GRID_CONFIG;
    this.svg.innerHTML = '';
    const lines = createSvgElement('g', { class: 'wr-lines', 'aria-hidden': 'true' });
    [
      [GRID_CONFIG.topAscenderY, 'wr-line-top'], [GRID_CONFIG.midLineY, 'wr-line-mid'],
      [GRID_CONFIG.baseLineY, 'wr-line-base'], [GRID_CONFIG.bottomDescenderY, 'wr-line-bottom'],
    ].forEach(([y, cls]) => lines.appendChild(createSvgElement('line', { x1: 0, x2: width, y1: y, y2: y, class: cls })));
    this.modelLayer = createSvgElement('g', { class: 'wr-model', 'pointer-events': 'none' });
    this.inkLayer = createSvgElement('g', { class: 'wr-ink', 'pointer-events': 'none' });
    this.svg.append(lines, this.modelLayer, this.inkLayer);
    this.svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  }

  listen() {
    const svg = this.svg;
    svg.style.touchAction = 'none';
    const point = (e) => {
      const ctm = svg.getScreenCTM();
      if (!ctm) return null;
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
      return [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10];
    };
    svg.addEventListener('pointerdown', (e) => {
      if (this.locked || this.pen !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const p = point(e);
      if (!p) return;
      e.preventDefault();
      this.pen = e.pointerId;
      svg.setPointerCapture?.(e.pointerId);
      svg.classList.add('pen-down');
      this.strokes.push([p]);
      this.drawInk();
    });
    svg.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.pen) return;
      const p = point(e);
      const s = this.strokes[this.strokes.length - 1];
      const last = s[s.length - 1];
      if (!p || Math.hypot(p[0] - last[0], p[1] - last[1]) < MIN_STEP) return;
      s.push(p);
      this.drawInk();
    });
    const up = (e) => {
      if (e.pointerId !== this.pen) return;
      this.pen = null;
      svg.classList.remove('pen-down');
      this.afterInk();
    };
    svg.addEventListener('pointerup', up);
    svg.addEventListener('pointercancel', up);
  }

  drawInk(color = INK) {
    this.inkLayer.innerHTML = '';
    for (const s of this.strokes) {
      if (s.length === 1) {
        this.inkLayer.appendChild(createSvgElement('circle', { cx: s[0][0], cy: s[0][1], r: 5, fill: color }));
      } else {
        this.inkLayer.appendChild(createSvgElement('path', {
          d: pointsToPathD(s), fill: 'none', stroke: color, 'stroke-width': 9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
        }));
      }
    }
  }

  /** The ink changed: the buttons that need ink follow it. */
  afterInk() {
    this.drawInk();
    const has = this.strokes.length > 0;
    this.doneBtn.disabled = !has || this.locked;
    this.undoBtn.disabled = !has || this.locked;
    this.clearBtn.disabled = !has || this.locked;
    this.doneBtn.classList.toggle('ready', has && !this.locked);
  }

  showModel(on) {
    this.modelLayer.innerHTML = '';
    if (!on) return;
    for (const s of untraced(RAW_LETTERS_SHAPES[this.task.letter][this.task.caseKey].print)) {
      const dot = s.every((p) => p[0] === s[0][0] && p[1] === s[0][1]);
      this.modelLayer.appendChild(dot
        ? createSvgElement('circle', { cx: s[0][0], cy: s[0][1], r: 7, fill: MODEL })
        : createSvgElement('path', {
          d: pointsToPathD(s), fill: 'none', stroke: MODEL, 'stroke-width': 12, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-dasharray': '2 14',
        }));
    }
  }

  newRound() {
    this.clearTimers();
    this.tasks = makeTasks(this.caseMode, this.order, this.rnd);
    this.total = this.tasks.length;
    this.done = 0;
    this.firstTry = 0;
    this.roundOver = false;
    this.nextTask();
  }

  nextTask() {
    this.task = this.tasks.shift();
    this.mistakes = 0;
    this.peeked = false;
    this.mirrorCounted = false;
    this.locked = false;
    this.strokes = [];
    this.showModel(false);
    this.afterInk();
    this.showTask();
  }

  showTask() {
    const hidden = this.hidden;
    const q = wrQuestion(this.task, { hidden });
    this.targetEl.textContent = hidden ? '?' : shown(this.task);
    this.targetEl.classList.toggle('wr-hidden', hidden);
    this.targetEl.setAttribute('aria-label', q.text);
    this.peekBtn.hidden = this.show !== 'ear' || this.roundOver;
    this.peekBtn.disabled = !hidden;
    this.countEl.textContent = `${this.done} / ${this.total}`;
    this.setHint(q.text, q.speech, false, false);
    this.nextBtn.hidden = true;
    this.nextBtn.classList.remove('ready');
    this.doneBtn.hidden = false;
  }

  ask() {
    if (!this.tasks) this.newRound();
    if (!this.roundOver) speechManager.speak(this.taskSpeech(), null, true);
  }

  taskSpeech() { return wrQuestion(this.task).speech; }

  check() {
    if (this.locked || !this.strokes.length) return;
    const key = shown(this.task);
    const r = recognize(this.strokes, { target: this.task.letter, caseKey: this.task.caseKey });
    this.svg.dataset.result = r.ok ? 'ok' : r.reason;
    if (r.ok) {
      // by ear the letter is seen now; written from memory only when no hint was needed
      if (this.mistakes === 0 && !this.peeked) { this.firstTry += 1; WriteProgress.right(key); }
      if (this.hidden) { this.peeked = true; this.showTask(); }
      this.peekBtn.disabled = true;
      this.done += 1;
      this.locked = true;
      this.afterInk();
      this.drawInk(INK_RIGHT);
      this.countEl.textContent = `${this.done} / ${this.total}`;
      const m = wrRight(this.task);
      this.setHint(m.text, m.speech, true);
      speechManager.speak(m.speech, null, true);
      this.later(() => {
        if (!this.tasks.length) { this.finishRound(); return; }
        this.nextTask();
        this.ask();
      }, WR_NEXT_DELAY);
      return;
    }
    if (r.reason !== 'empty') {
      if (this.mistakes === 0) WriteProgress.missed(key);
      if (r.reason === 'mirror' && !this.mirrorCounted) { WriteProgress.mirrored(key); this.mirrorCounted = true; }
      this.mistakes += 1;
    }
    const hidden = this.hidden;
    const f = wrFeedback(r.reason, this.task, this.mistakes, { hidden });
    if (f.model) {
      this.showModel(true);
      // the model tells the letter: show it above too
      if (hidden) { this.peeked = true; this.showTask(); }
    }
    // a new try starts on a clean sheet
    this.strokes = [];
    this.afterInk();
    this.setHint(f.text, f.speech);
    // by ear the letter is said again, as it is not on the screen
    const speech = hidden && !f.model && r.reason !== 'empty' ? `${f.speech} ${wrQuestion(this.task).speech}` : f.speech;
    speechManager.speak(speech, null, true);
  }

  finishRound() {
    this.roundOver = true;
    this.locked = true;
    WriteProgress.roundDone();
    const r = wrRoundDone(this.firstTry, this.total);
    this.targetEl.textContent = '🎉';
    this.targetEl.setAttribute('aria-label', 'Усі літери написано');
    this.strokes = [];
    this.afterInk();
    this.setHint(r.text, r.speech, true);
    speechManager.speak(r.speech, null, true);
    this.doneBtn.hidden = true;
    this.peekBtn.hidden = true;
    this.nextBtn.hidden = false;
    this.nextBtn.classList.add('ready');
  }

  later(fn, ms) {
    const id = setTimeout(() => { this.timers.delete(id); fn(); }, ms);
    this.timers.add(id);
  }

  clearTimers() {
    this.timers.forEach((id) => clearTimeout(id));
    this.timers.clear();
  }

  /** Leaving the screen: no task comes on its own; a pending one is shown at once next time. */
  stop() {
    const pending = this.locked && !this.roundOver && this.timers.size > 0;
    this.clearTimers();
    if (pending) {
      if (this.tasks.length) this.nextTask(); else this.finishRound();
    }
  }

  setHint(text, speech = text, success = false, shown = true) {
    this.hintTextEl.textContent = text;
    this.speechText = speech;
    this.hintEl.hidden = !shown;
    this.hintEl.classList.toggle('success-banner', success);
  }
}
