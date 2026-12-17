import { speechManager } from '../audio/speech.js';
import {
  clockText, makeSchulte, sayNumber, schulteKey, schulteMode, schulteQuestion,
  schulteResult, schulteSequence, timeText,
} from '../data/schulte.js';
import { MathProgress } from '../state/math-progress.js';

/**
 * The Schulte table («Таблиця Шульте»): tap the numbers in order — forwards (1, 2, 3…) or backwards (16, 15, 14…),
 * ones, tens (10, 20…) or hundreds (100, 200…). A found number stays coloured; a wrong tap shakes and says which
 * number it was. The number to find next is never shown or said (only the first one, in the task): the child keeps
 * it in mind — otherwise they just look for its shape. The clock starts with the first tap and stops on the last
 * number; the best time is kept for each kind of table.
 */
export class SchulteTrainer {
  constructor({ rnd = Math.random, now = () => performance.now(), size, order, step } = {}) {
    this.gridEl = document.getElementById('schulte-grid');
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
    this.timeEl.textContent = clockText(0);
    this.syncBest();
    this.showTask();
    this.nextBtn.classList.remove('ready');
  }

  /** The task: which numbers, in which order, and the first one. */
  showTask() {
    const q = schulteQuestion(this.mode);
    this.setHint(q.text, q.speech);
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
      btn.classList.remove('shake');
      void btn.offsetWidth; // restart the shake
      btn.classList.add('shake');
      btn.addEventListener('animationend', () => btn.classList.remove('shake'), { once: true });
      // which number it was, not which one to find: that the child keeps in mind
      this.setHint(`Ні, це ${n}.`, `Ні, це ${sayNumber(n)}.`);
      speechManager.speak(this.speechText, null, true);
      return;
    }
    btn.classList.add('found');
    btn.setAttribute('aria-disabled', 'true');
    btn.setAttribute('aria-label', `Число ${n} — знайдено`);
    this.found += 1;
    if (this.found === this.seq.length) { this.finish(); return; }
    // a right tap says nothing: the next number is the child's to think of; the «Ні» of a slip before goes
    this.showTask();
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
