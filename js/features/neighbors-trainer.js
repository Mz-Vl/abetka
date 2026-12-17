import { speechManager } from '../audio/speech.js';
import { NEIGHBOR_SIDES, makeNeighbors, neighborHint, neighborOf, neighborsQuestion, neighborsRightSpeech, sideQuestion } from '../data/neighbors.js';
import { LINE_MAX, RANGES } from '../data/numbers.js';
import { MathProgress } from '../state/math-progress.js';
import { flashWrong } from '../ui/dom.js';

/**
 * Neighbours of a number («Сусіди числа»): «? 7 ?» — first the number before it, then the one after it, picked on a
 * pad 0–10 (0–20). The slot being asked is lit; a wrong number is red for a moment and the hint never tells it.
 */
export class NeighborsTrainer {
  constructor({ max = LINE_MAX, rnd = Math.random } = {}) {
    this.rowEl = document.getElementById('nb-row');
    this.numEl = document.getElementById('nb-num');
    this.slots = { before: document.getElementById('nb-before'), after: document.getElementById('nb-after') };
    this.padEl = document.getElementById('nb-pad');
    this.hintEl = document.getElementById('hint-neighbors');
    this.hintTextEl = document.getElementById('hint-text-neighbors');
    this.speakBtn = document.getElementById('btn-speak-neighbors');
    this.nextBtn = document.getElementById('btn-next-neighbors');
    this.streakEl = document.getElementById('nb-streak');
    this.rangeBtns = [...document.querySelectorAll('[data-nb-range]')];
    this.max = RANGES.includes(max) ? max : LINE_MAX;
    this.onRangeChange = null;
    this.rnd = rnd;
    this.run = 0;
    this.task = null;
    this.speechText = '';

    this.padButtons = Array.from({ length: RANGES[RANGES.length - 1] + 1 }, (_, n) => {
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
    this.rangeBtns.forEach((b) => b.addEventListener('click', () => this.setRange(Number(b.dataset.nbRange), true)));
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
    this.rangeBtns.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.nbRange) === this.max)));
    this.padButtons?.forEach((b) => { b.hidden = Number(b.dataset.answer) > this.max; });
    this.padEl.classList.toggle('wide', this.max > LINE_MAX);
  }

  get side() { return NEIGHBOR_SIDES[this.step]; }

  newTask() {
    this.task = makeNeighbors(this.rnd, this.task, this.max);
    this.step = 0;
    this.solved = false;
    this.mistakes = 0; // on the side being asked
    this.clean = true; // no mistake on this task
    this.render();
  }

  render() {
    const { n } = this.task;
    this.numEl.textContent = String(n);
    for (const side of NEIGHBOR_SIDES) {
      this.slots[side].textContent = '?';
      this.slots[side].classList.remove('filled');
    }
    this.rowEl.classList.remove('solved');
    this.padButtons.forEach((b) => {
      b.classList.remove('wrong', 'right', 'shake');
      b.removeAttribute('aria-disabled');
    });
    this.nextBtn.classList.remove('ready');
    this.showSide();
    this.syncStreak();
  }

  /** Lights the slot being asked and puts its question in the hint. */
  showSide() {
    for (const side of NEIGHBOR_SIDES) this.slots[side].classList.toggle('active', !this.solved && side === this.side);
    this.syncLabel();
    const q = sideQuestion(this.task, this.side);
    this.setHint(q.text, q.speech);
  }

  syncLabel() {
    const shown = (side) => (this.slots[side].classList.contains('filled') ? this.slots[side].textContent : 'невідомо');
    this.rowEl.setAttribute('aria-label', `Перед: ${shown('before')}, число ${this.task.n}, після: ${shown('after')}`);
  }

  /** The whole task aloud, then the side asked. */
  ask() {
    if (this.solved) return;
    speechManager.speak(`${neighborsQuestion(this.task)} ${sideQuestion(this.task, this.side).speech}`, null, true);
  }

  answer(picked) {
    if (this.solved) return;
    const btn = this.padButtons[picked];
    if (!btn || btn.hidden) return;
    const side = this.side;
    if (picked === neighborOf(this.task, side)) {
      this.slots[side].textContent = String(picked);
      this.slots[side].classList.add('filled');
      flashRight(btn);
      this.mistakes = 0;
      if (this.step === 0) {
        this.step = 1;
        this.showSide();
        speechManager.speak(sideQuestion(this.task, this.side).speech, null, true);
        return;
      }
      this.solved = true;
      if (this.clean) this.run += 1; else this.run = 0;
      MathProgress.solveTask('neighbors', this.clean, this.run);
      this.rowEl.classList.add('solved');
      this.showSide();
      this.padButtons.forEach((b) => b.setAttribute('aria-disabled', 'true'));
      const { n } = this.task;
      const speech = neighborsRightSpeech(this.task);
      this.setHint(`Правильно! ${n - 1}, ${n}, ${n + 1} ⭐`, speech, true);
      speechManager.speak(speech, null, true);
      this.nextBtn.classList.add('ready');
      this.syncStreak();
      return;
    }
    this.mistakes += 1;
    this.clean = false;
    this.run = 0;
    flashWrong(btn);
    const hint = neighborHint(this.task, side, picked, this.mistakes);
    this.setHint(hint.text, hint.speech);
    speechManager.speak(hint.speech, null, true);
    this.syncStreak();
  }

  goNext() {
    if (!this.solved) {
      this.setHint('Спершу назви обох сусідів.', 'Спершу назви обох сусідів.');
      speechManager.speak('Спершу назви обох сусідів.', null, true);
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

/** A right number on the pad is green for a moment (the next slot is asked with the same pad). */
function flashRight(btn) {
  btn.classList.add('right');
  setTimeout(() => btn.classList.remove('right'), 450);
}
