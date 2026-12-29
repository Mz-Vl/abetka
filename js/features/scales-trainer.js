import { speechManager } from '../audio/speech.js';
import {
  balanceOf, makeScales, scalesEquation, scalesHint, scalesQuestion, scalesSuccessSpeech, tiltOf,
} from '../data/scales.js';
import { MathProgress } from '../state/math-progress.js';

/** A pointer has to move this far (px) before a press becomes a drag; less is a tap. */
const DRAG_START = 6;
/** The right pan catches a weight dropped this close to it (px). */
const DROP_SLACK = 24;

/** A kettlebell: the handle, the body; the number goes on top of it. */
const WEIGHT_SVG = '<svg viewBox="0 0 40 44" aria-hidden="true">'
  + '<path class="weight-handle" d="M13 15 V11 a7 7 0 0 1 14 0 V15" fill="none" stroke-width="4.5" stroke-linecap="round"></path>'
  + '<path class="weight-body" d="M9 15 H31 Q33 15 34 17 L38.5 39 Q39 42 36 42 H4 Q1 42 1.5 39 L6 17 Q7 15 9 15 Z" stroke-width="2.5" stroke-linejoin="round"></path>'
  + '</svg>';

/** Builds a weight: the kettlebell with its number. */
export function weightEl(w, { tag = 'button', cls = '' } = {}) {
  const el = document.createElement(tag);
  if (tag === 'button') el.type = 'button';
  el.className = `weight w-${Math.min(w, 3)} ${cls}`.trim();
  el.dataset.w = String(w);
  el.innerHTML = `${WEIGHT_SVG}<span class="weight-num">${w}</span>`;
  return el;
}

/**
 * Number bonds on the scales («Терези»): the number n stands on the left pan as a big weight; the child drags weights
 * from the tray to the right pan (or taps them; a tap on a weight on the pan takes it back) until the scales balance.
 * The beam tilts to the heavier side as the weights go on and off. Too much on the pan is a mistake (the run of tasks
 * without mistakes breaks); balanced is solved.
 */
export class ScalesTrainer {
  constructor({ kind = 'ones', rnd = Math.random } = {}) {
    this.rootEl = document.getElementById('scales');
    this.targetEl = document.getElementById('scales-target');
    this.panEl = document.getElementById('scales-right');
    this.dropEl = document.getElementById('scales-hanger-right');
    this.trayEl = document.getElementById('scales-tray');
    this.hintEl = document.getElementById('hint-scales');
    this.hintTextEl = document.getElementById('hint-text-scales');
    this.speakBtn = document.getElementById('btn-speak-scales');
    this.nextBtn = document.getElementById('btn-next-scales');
    this.streakEl = document.getElementById('scales-streak');
    this.kindBtns = [...document.querySelectorAll('[data-weights]')];
    this.targetEl.innerHTML = weightEl(0).innerHTML;
    this.rnd = rnd;
    this.kind = kind;
    this.run = 0;
    this.task = null;
    this.speechText = '';
    /** Called with the kind of weights chosen ('ones' or 'mixed'). */
    this.onKind = null;

    this.kindBtns.forEach((b) => b.addEventListener('click', () => this.setKind(b.dataset.weights, true)));
    this.nextBtn.addEventListener('click', () => this.goNext());
    this.speakBtn.addEventListener('click', () => speechManager.speak(this.speechText, this.speakBtn));
    this.syncKind();
    this.newTask();
  }

  setKind(kind, byUser = false) {
    const k = kind === 'mixed' ? 'mixed' : 'ones';
    if (k === this.kind) return;
    this.kind = k;
    this.syncKind();
    this.newTask();
    if (byUser) {
      this.onKind?.(k);
      this.ask();
    }
  }

  syncKind() {
    this.kindBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.weights === this.kind)));
  }

  newTask() {
    this.task = makeScales(this.kind, this.rnd, this.task);
    this.solved = false;
    this.mistakes = 0;
    this.state = 'less';
    this.targetEl.querySelector('.weight-num').textContent = String(this.task.n);
    this.targetEl.setAttribute('aria-label', `Ліва шалька: гиря ${this.task.n}`);
    this.panEl.innerHTML = '';
    this.trayEl.innerHTML = '';
    this.task.weights.forEach((w, i) => {
      const el = weightEl(w);
      el.dataset.i = String(i);
      this.bindWeight(el);
      this.trayEl.appendChild(el);
    });
    this.holdTrayHeight();
    this.rootEl.classList.remove('balanced');
    this.nextBtn.classList.remove('ready');
    this.update(false);
    this.syncStreak();
  }

  /** The weights on the right pan, as numbers. */
  parts() {
    return [...this.panEl.querySelectorAll('.weight')].map((el) => Number(el.dataset.w));
  }

  bindWeight(el) {
    let start = null;
    el.addEventListener('pointerdown', (e) => {
      if (this.solved || (e.pointerType === 'mouse' && e.button !== 0)) return;
      start = { x: e.clientX, y: e.clientY, id: e.pointerId, dragging: false };
      el.setPointerCapture?.(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (!start.dragging && Math.hypot(dx, dy) < DRAG_START) return;
      start.dragging = true;
      el.classList.add('dragging');
      el.style.transform = `translate(${dx}px, ${dy}px)`;
      this.dropEl.classList.toggle('over', this.overPan(e.clientX, e.clientY));
    });
    const end = (e, cancelled = false) => {
      if (!start || e.pointerId !== start.id) return;
      const { dragging } = start;
      start = null;
      this.dropEl.classList.remove('over');
      if (!dragging) {
        if (!cancelled) this.toggle(el);
        return;
      }
      const toPan = !cancelled && this.overPan(e.clientX, e.clientY);
      this.place(el, toPan);
    };
    el.addEventListener('pointerup', (e) => end(e));
    el.addEventListener('pointercancel', (e) => end(e, true));
    // the keyboard (Enter, Space) clicks without a pointer
    el.addEventListener('click', (e) => { if (e.detail === 0 && !this.solved) this.toggle(el); });
  }

  /**
   * The tray keeps the height it has with all the weights: taking some to the pan would make it a row shorter, and the
   * page under a child scrolled to its end would jump up. Measured again when the screen turns (or the window resizes).
   */
  holdTrayHeight() {
    this.trayEl.style.minHeight = '';
    if (this.panEl.children.length) return; // measured with all the weights in it only
    const h = this.trayEl.offsetHeight;
    if (h) this.trayEl.style.minHeight = `${h}px`;
    if (!this.watchingResize) {
      this.watchingResize = true;
      let w = window.innerWidth;
      window.addEventListener('resize', () => {
        if (window.innerWidth === w) return;
        w = window.innerWidth;
        // back in the tray all at once is not the child's to wait for: the new height is measured at the next task
        this.trayEl.style.minHeight = '';
      });
    }
  }

  overPan(x, y) {
    const r = this.dropEl.getBoundingClientRect();
    return x >= r.left - DROP_SLACK && x <= r.right + DROP_SLACK && y >= r.top - DROP_SLACK && y <= r.bottom + DROP_SLACK;
  }

  /** A weight on the pan goes back to the tray, one in the tray goes on the pan. */
  toggle(el) {
    if (this.solved) return;
    this.place(el, el.parentElement !== this.panEl);
  }

  /** Moves a weight to the pan or back to its place in the tray, gliding from where it is now. */
  place(el, toPan) {
    const from = el.getBoundingClientRect();
    el.classList.remove('dragging');
    el.style.transition = 'none';
    el.style.transform = '';
    if (toPan) this.panEl.appendChild(el);
    else {
      const i = Number(el.dataset.i);
      const after = [...this.trayEl.children].find((c) => Number(c.dataset.i) > i);
      this.trayEl.insertBefore(el, after || null);
    }
    const to = el.getBoundingClientRect();
    el.style.transform = `translate(${from.left - to.left}px, ${from.top - to.top}px)`;
    void el.offsetWidth; // the start of the glide
    el.style.transition = '';
    el.style.transform = '';
    this.update();
  }

  /** The beam, the labels and the hint follow the weights on the pan; balanced — solved. */
  update(speak = true) {
    const { n } = this.task;
    const parts = this.parts();
    const sum = parts.reduce((s, w) => s + w, 0);
    const state = balanceOf(n, sum);
    this.rootEl.style.setProperty('--tilt', `${tiltOf(n, sum)}deg`);
    this.rootEl.dataset.balance = state;
    this.panEl.setAttribute('aria-label', `Права шалька: ${sum}`);
    this.trayEl.querySelectorAll('.weight').forEach((el) => el.setAttribute('aria-label', `Гиря ${el.dataset.w} — покласти на терези`));
    this.panEl.querySelectorAll('.weight').forEach((el) => el.setAttribute('aria-label', `Гиря ${el.dataset.w} на терезах — зняти`));
    const was = this.state;
    this.state = state;
    if (state === 'equal') {
      this.solve(parts);
      return;
    }
    if (state === 'more' && was !== 'more') {
      this.mistakes += 1;
      this.run = 0;
      this.syncStreak();
      if (speak) speechManager.speak('Забагато! Зніми якусь гирю.', null, true);
    }
    this.setHint(scalesHint(n, parts), sum === 0 ? scalesQuestion(n) : scalesHint(n, parts));
  }

  solve(parts) {
    const { n } = this.task;
    this.solved = true;
    if (this.mistakes === 0) this.run += 1; else this.run = 0;
    MathProgress.solveTask('scales', this.mistakes === 0, this.run);
    this.rootEl.classList.add('balanced');
    this.rootEl.setAttribute('aria-label', `Терези врівноважено: ${scalesEquation(n, parts)}`);
    [...this.trayEl.children, ...this.panEl.children].forEach((el) => el.setAttribute('aria-disabled', 'true'));
    const speech = scalesSuccessSpeech(n, parts);
    this.setHint(scalesHint(n, parts), speech, true);
    speechManager.speak(speech, null, true);
    this.nextBtn.classList.add('ready');
    this.syncStreak();
  }

  ask() {
    if (!this.solved) speechManager.speak(scalesQuestion(this.task.n), null, true);
  }

  goNext() {
    if (!this.solved) {
      this.setHint('Спершу врівноваж терези: поклади на праву шальку стільки, скільки на лівій.', 'Спершу врівноваж терези.');
      speechManager.speak('Спершу врівноваж терези.', null, true);
      return;
    }
    this.rootEl.setAttribute('aria-label', 'Терези');
    this.newTask();
    this.ask();
  }

  syncStreak() {
    this.streakEl.hidden = this.run < 2;
    this.streakEl.textContent = `Поспіль без помилок: ${this.run} ⭐`;
  }

  setHint(text, speech = text, success = false) {
    this.hintTextEl.textContent = text;
    this.speechText = speech;
    this.hintEl.classList.toggle('success-banner', success);
  }
}
