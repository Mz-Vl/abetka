import { speechManager } from '../audio/speech.js';
import { NUMBER_WORDS } from '../data/numbers.js';
import {
  SCHULTE_NUDGE_AFTER, clockText, makeSchulte, schulteQuestion, schulteResult, schulteSize, timeText,
} from '../data/schulte.js';
import { MathProgress } from '../state/math-progress.js';

/**
 * The Schulte table («Таблиця Шульте»): tap the numbers 1, 2, 3… in order. A found number stays coloured;
 * a wrong tap shakes and says which number it was; after SCHULTE_NUDGE_AFTER wrong taps the right cell pulses.
 * The clock starts with the first tap and stops on the last number; the best time is kept for each size.
 */
export class SchulteTrainer {
  constructor({ rnd = Math.random, now = () => performance.now(), size } = {}) {
    this.gridEl = document.getElementById('schulte-grid');
    this.targetEl = document.getElementById('schulte-target');
    this.timeEl = document.getElementById('schulte-time');
    this.bestEl = document.getElementById('schulte-best');
    this.hintEl = document.getElementById('hint-schulte');
    this.hintTextEl = document.getElementById('hint-text-schulte');
    this.speakBtn = document.getElementById('btn-speak-schulte');
    this.nextBtn = document.getElementById('btn-next-schulte');
    this.sizeBtns = [...document.querySelectorAll('[data-schulte-size]')];
    this.rnd = rnd;
    this.now = now;
    this.cells = null;
    this.speechText = '';
    this.timer = null;
    this.onSize = null;

    this.nextBtn.addEventListener('click', () => { this.newTable(); this.ask(); });
    this.speakBtn.addEventListener('click', () => speechManager.speak(this.speechText, this.speakBtn));
    this.sizeBtns.forEach((b) => b.addEventListener('click', () => {
      const s = schulteSize(b.dataset.schulteSize);
      if (s === this.size) return;
      this.setSize(s);
      this.onSize?.(s);
      this.ask();
    }));
    this.setSize(size);
  }

  setSize(size) {
    this.size = schulteSize(size);
    this.sizeBtns.forEach((b) => b.setAttribute('aria-pressed', String(schulteSize(b.dataset.schulteSize) === this.size)));
    this.newTable();
  }

  get last() { return this.size * this.size; }

  newTable() {
    this.stopClock();
    this.cells = makeSchulte(this.size, this.rnd, this.cells?.length === this.last ? this.cells : null);
    this.next = 1;
    this.started = null;
    this.done = false;
    this.mistakes = 0;
    this.missesNow = 0;
    this.gridEl.innerHTML = '';
    this.gridEl.style.setProperty('--schulte-size', this.size);
    this.gridEl.dataset.size = String(this.size);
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
    this.targetEl.textContent = '1';
    this.timeEl.textContent = clockText(0);
    this.syncBest();
    const q = schulteQuestion(this.size);
    this.setHint(q.text, q.speech);
    this.nextBtn.classList.remove('ready');
  }

  ask() {
    if (!this.done) speechManager.speak(schulteQuestion(this.size).speech, null, true);
  }

  cellOf(n) { return this.buttons.find((b) => Number(b.dataset.n) === n); }

  tap(n) {
    if (this.done || n < this.next) return; // found already: nothing to do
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
      this.setHint(`Це ${n}. Шукай ${this.next}.`, `Це ${NUMBER_WORDS[n]}. Шукай ${NUMBER_WORDS[this.next]}.`);
      speechManager.speak(this.speechText, null, true);
      return;
    }
    btn.classList.remove('nudge');
    btn.classList.add('found');
    btn.setAttribute('aria-disabled', 'true');
    btn.setAttribute('aria-label', `Число ${n} — знайдено`);
    this.missesNow = 0;
    if (n === this.last) { this.finish(); return; }
    this.next = n + 1;
    this.targetEl.textContent = String(this.next);
    this.setHint(`Молодець! Тепер шукай ${this.next}.`, `Шукай ${NUMBER_WORDS[this.next]}.`);
  }

  finish() {
    const ms = this.now() - this.started;
    this.stopClock();
    this.done = true;
    this.timeEl.textContent = timeText(ms);
    const prevBest = MathProgress.schulte(this.size).best;
    MathProgress.finishSchulte(this.size, ms);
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
    const { best } = MathProgress.schulte(this.size);
    this.bestEl.hidden = !best;
    this.bestEl.textContent = `Рекорд: ${timeText(best)}`;
  }

  setHint(text, speech = text, success = false) {
    this.hintTextEl.textContent = text;
    this.speechText = speech;
    this.hintEl.classList.toggle('success-banner', success);
  }
}
