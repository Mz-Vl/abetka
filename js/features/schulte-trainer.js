import { speechManager } from '../audio/speech.js';
import {
  SCHULTE_NUDGE_AFTER, clockText, makeSchulte, sayNumber, schulteKey, schulteMode, schulteQuestion,
  schulteResult, schulteSequence, timeText,
} from '../data/schulte.js';
import { MathProgress } from '../state/math-progress.js';

/**
 * The Schulte table («Таблиця Шульте»): tap the numbers in order — forwards (1, 2, 3…) or backwards (16, 15, 14…),
 * ones, tens (10, 20…) or hundreds (100, 200…). A found number stays coloured; a wrong tap shakes and says which
 * number it was; after SCHULTE_NUDGE_AFTER wrong taps the right cell pulses. The clock starts with the first tap
 * and stops on the last number; the best time is kept for each kind of table.
 */
export class SchulteTrainer {
  constructor({ rnd = Math.random, now = () => performance.now(), size, order, step } = {}) {
    this.gridEl = document.getElementById('schulte-grid');
    this.targetEl = document.getElementById('schulte-target');
    this.timeEl = document.getElementById('schulte-time');
    this.bestEl = document.getElementById('schulte-best');
    this.hintEl = document.getElementById('hint-schulte');
    this.hintTextEl = document.getElementById('hint-text-schulte');
    this.speakBtn = document.getElementById('btn-speak-schulte');
    this.nextBtn = document.getElementById('btn-next-schulte');
    this.modeBtns = [...document.querySelectorAll('[data-schulte-size], [data-schulte-order], [data-schulte-step]')];
    this.rnd = rnd;
    this.now = now;
    this.ranks = null;
    this.speechText = '';
    this.timer = null;
    /** Called with the new mode ({ size, order, step }) when the child changes it. */
    this.onMode = null;

    this.nextBtn.addEventListener('click', () => { this.newTable(); this.ask(); });
    this.speakBtn.addEventListener('click', () => speechManager.speak(this.speechText, this.speakBtn));
    this.modeBtns.forEach((b) => b.addEventListener('click', () => {
      const mode = schulteMode({ ...this.mode, ...this.btnMode(b) });
      if (schulteKey(mode) === schulteKey(this.mode)) return;
      this.setMode(mode);
      this.onMode?.(this.mode);
      this.ask();
    }));
    this.setMode({ size, order, step });
  }

  /** What a button sets: { size } / { order } / { step }. */
  btnMode(b) {
    const d = b.dataset;
    if (d.schulteSize) return { size: Number(d.schulteSize) };
    if (d.schulteOrder) return { order: d.schulteOrder };
    return { step: Number(d.schulteStep) };
  }

  setMode(mode) {
    this.mode = schulteMode(mode);
    this.seq = schulteSequence(this.mode);
    this.modeBtns.forEach((b) => {
      const [key, value] = Object.entries(this.btnMode(b))[0];
      b.setAttribute('aria-pressed', String(this.mode[key] === value));
    });
    this.newTable();
  }

  get size() { return this.mode.size; }

  /** The number to find now. */
  get next() { return this.seq[this.found]; }

  newTable() {
    this.stopClock();
    const { size, step } = this.mode;
    this.ranks = makeSchulte(size, this.rnd, this.ranks?.length === size * size ? this.ranks : null);
    this.cells = this.ranks.map((r) => r * step);
    this.found = 0; // how many numbers of the sequence are found
    this.started = null;
    this.done = false;
    this.mistakes = 0;
    this.missesNow = 0;
    this.gridEl.innerHTML = '';
    this.gridEl.style.setProperty('--schulte-size', size);
    this.gridEl.dataset.size = String(size);
    // long numbers (100…1600) get a smaller font
    this.gridEl.dataset.digits = String(String(Math.max(...this.cells)).length);
    this.buttons = this.cells.map((n) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'schulte-cell';
      b.textContent = String(n);
      b.dataset.n = String(n);
      b.setAttribute('aria-label', `Число ${n}`);
      b.addEventListener('click', () => this.tap(n));
      this.gridEl.appendChild(b);
      return b;
    });
    this.targetEl.textContent = String(this.next);
    this.timeEl.textContent = clockText(0);
    this.syncBest();
    const q = schulteQuestion(this.mode);
    this.setHint(q.text, q.speech);
    this.nextBtn.classList.remove('ready');
  }

  ask() {
    if (!this.done) speechManager.speak(schulteQuestion(this.mode).speech, null, true);
  }

  cellOf(n) { return this.buttons.find((b) => Number(b.dataset.n) === n); }

  tap(n) {
    if (this.done || this.seq.indexOf(n) < this.found) return; // found already: nothing to do
    if (this.started === null) this.startClock();
    const btn = this.cellOf(n);
    if (n !== this.next) {
      this.mistakes += 1;
      this.missesNow += 1;
      btn.classList.remove('shake');
      void btn.offsetWidth; // restart the shake
      btn.classList.add('shake');
      btn.addEventListener('animationend', () => btn.classList.remove('shake'), { once: true });
      if (this.missesNow >= SCHULTE_NUDGE_AFTER) this.cellOf(this.next).classList.add('nudge');
      this.setHint(`Це ${n}. Шукай ${this.next}.`, `Це ${sayNumber(n)}. Шукай ${sayNumber(this.next)}.`);
      speechManager.speak(this.speechText, null, true);
      return;
    }
    btn.classList.remove('nudge');
    btn.classList.add('found');
    btn.setAttribute('aria-disabled', 'true');
    btn.setAttribute('aria-label', `Число ${n} — знайдено`);
    this.missesNow = 0;
    this.found += 1;
    if (this.found === this.seq.length) { this.finish(); return; }
    this.targetEl.textContent = String(this.next);
    this.setHint(`Молодець! Тепер шукай ${this.next}.`, `Шукай ${sayNumber(this.next)}.`);
  }

  finish() {
    const ms = this.now() - this.started;
    this.stopClock();
    this.done = true;
    this.timeEl.textContent = timeText(ms);
    const key = schulteKey(this.mode);
    const prevBest = MathProgress.schulte(key).best;
    MathProgress.finishSchulte(key, ms);
    const r = schulteResult(ms, prevBest);
    this.targetEl.textContent = '✓';
    this.gridEl.classList.add('solved');
    this.syncBest();
    this.setHint(r.text, r.speech, true);
    speechManager.speak(r.speech, null, true);
    this.nextBtn.classList.add('ready');
  }

  startClock() {
    this.started = this.now();
    this.gridEl.classList.remove('solved');
    this.timer = setInterval(() => { this.timeEl.textContent = clockText(this.now() - this.started); }, 250);
  }

  stopClock() {
    clearInterval(this.timer);
    this.timer = null;
    this.gridEl.classList.remove('solved');
  }

  /** Leaving the screen: the clock stops, and the table starts again next time. */
  stop() {
    if (this.timer || (this.started !== null && !this.done)) this.newTable();
  }

  syncBest() {
    const { best } = MathProgress.schulte(schulteKey(this.mode));
    this.bestEl.hidden = !best;
    this.bestEl.textContent = `Рекорд: ${timeText(best)}`;
  }

  setHint(text, speech = text, success = false) {
    this.hintTextEl.textContent = text;
    this.speechText = speech;
    this.hintEl.classList.toggle('success-banner', success);
  }
}
