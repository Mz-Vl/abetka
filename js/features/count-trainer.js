import { speechManager } from '../audio/speech.js';
import { countHint, countQuestion, countRightSpeech, countRows, makeCount } from '../data/count.js';
import { LINE_MAX, RANGES } from '../data/numbers.js';
import { MathProgress } from '../state/math-progress.js';
import { flashWrong } from '../ui/dom.js';

/**
 * Counting objects («Лічба»): the same objects in rows of five, 1–10 (or 11–20), and a pad of numbers. A tap on an
 * object marks it as counted (a tap again takes the mark away) — silently: the voice does not count for the child.
 * A wrong number is red for a moment and can be picked again; the hint never tells the number.
 */
export class CountTrainer {
  constructor({ max = LINE_MAX, rnd = Math.random } = {}) {
    this.fieldEl = document.getElementById('count-field');
    this.padEl = document.getElementById('count-pad');
    this.hintEl = document.getElementById('hint-count');
    this.hintTextEl = document.getElementById('hint-text-count');
    this.speakBtn = document.getElementById('btn-speak-count');
    this.nextBtn = document.getElementById('btn-next-count');
    this.streakEl = document.getElementById('count-streak');
    this.rangeBtns = [...document.querySelectorAll('[data-count-range]')];
    this.max = RANGES.includes(max) ? max : LINE_MAX;
    this.onRangeChange = null;
    this.rnd = rnd;
    this.run = 0;
    this.task = null;
    this.speechText = '';

    // 1…20; within 10 the pad shows 1–10 only
    this.padButtons = Array.from({ length: RANGES[RANGES.length - 1] }, (_, i) => {
      const n = i + 1;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ex-answer';
      b.textContent = String(n);
      b.dataset.answer = String(n);
      b.setAttribute('aria-label', `Відповідь ${n}`);
      b.addEventListener('click', () => this.answer(n));
      this.padEl.appendChild(b);
      return b;
    });
    this.nextBtn.addEventListener('click', () => this.goNext());
    this.speakBtn.addEventListener('click', () => speechManager.speak(this.speechText, this.speakBtn));
    this.rangeBtns.forEach((b) => b.addEventListener('click', () => this.setRange(Number(b.dataset.countRange), true)));
    this.syncRange();
    this.newTask();
  }

  /** Within 10 or 20 — one setting for all the maths (byChild: picked on this screen — a new task is asked aloud). */
  setRange(max, byChild = false) {
    if (!RANGES.includes(max) || max === this.max) return;
    this.max = max;
    this.syncRange();
    if (byChild && typeof this.onRangeChange === 'function') this.onRangeChange(max);
    this.newTask();
    if (byChild) this.ask();
  }

  syncRange() {
    this.rangeBtns.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.countRange) === this.max)));
    this.padButtons?.forEach((b) => { b.hidden = Number(b.dataset.answer) > this.max; });
  }

  newTask() {
    this.task = makeCount(this.rnd, this.task, this.max);
    this.solved = false;
    this.mistakes = 0;
    this.render();
  }

  render() {
    const { n, emoji } = this.task;
    this.fieldEl.innerHTML = '';
    this.fieldEl.classList.remove('solved');
    for (const len of countRows(n)) {
      const row = document.createElement('div');
      row.className = 'count-row';
      for (let i = 0; i < len; i++) {
        const it = document.createElement('button');
        it.type = 'button';
        it.className = 'count-item';
        it.textContent = emoji;
        it.setAttribute('aria-label', 'Предмет');
        it.setAttribute('aria-pressed', 'false');
        it.addEventListener('click', () => {
          if (this.solved) return;
          it.setAttribute('aria-pressed', String(it.getAttribute('aria-pressed') !== 'true'));
        });
        row.appendChild(it);
      }
      this.fieldEl.appendChild(row);
    }
    this.padButtons.forEach((b) => {
      b.classList.remove('wrong', 'right', 'shake');
      b.removeAttribute('aria-disabled');
    });
    const q = countQuestion(this.task);
    this.setHint(q, q);
    this.nextBtn.classList.remove('ready');
    this.syncStreak();
  }

  ask() {
    if (!this.solved) speechManager.speak(countQuestion(this.task), null, true);
  }

  answer(n) {
    if (this.solved) return;
    const btn = this.padButtons[n - 1];
    if (!btn || btn.hidden) return;
    if (n === this.task.n) {
      this.solved = true;
      if (this.mistakes === 0) this.run += 1; else this.run = 0;
      MathProgress.solveTask('count', this.mistakes === 0, this.run);
      btn.classList.add('right');
      this.padButtons.forEach((b) => { if (b !== btn) b.setAttribute('aria-disabled', 'true'); });
      this.fieldEl.classList.add('solved');
      const speech = countRightSpeech(this.task);
      this.setHint(`Правильно! Тут ${n}. ⭐`, speech, true);
      speechManager.speak(speech, null, true);
      this.nextBtn.classList.add('ready');
      this.syncStreak();
      return;
    }
    this.mistakes += 1;
    this.run = 0;
    flashWrong(btn);
    const hint = countHint(this.task, this.mistakes);
    this.setHint(hint.text, hint.speech);
    speechManager.speak(hint.speech, null, true);
    this.syncStreak();
  }

  goNext() {
    if (!this.solved) {
      this.setHint('Спершу порахуй і вибери число.', 'Спершу порахуй.');
      speechManager.speak('Спершу порахуй.', null, true);
      return;
    }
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
