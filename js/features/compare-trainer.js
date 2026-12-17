import { speechManager } from '../audio/speech.js';
import { LINE_MAX, RANGES } from '../data/numbers.js';
import { SIGNS, compareHint, compareHintSpeech, compareQuestion, compareSentence, compareSentenceDigits, makeComparison, signOf } from '../data/compare.js';
import { MathProgress } from '../state/math-progress.js';
import { flashWrong } from '../ui/dom.js';

const capLabel = (sign) => SIGNS[sign].label.charAt(0).toUpperCase() + SIGNS[sign].label.slice(1);

/**
 * Comparing numbers («Порівняння»): two numbers 0–10, and the signs «>», «<», «=» to pick from — the numbers are
 * compared in the head. A row of objects under each (lined up from the left, so the pairs are plain to see) comes
 * only after a wrong sign, or with the right one: the objects without a pair light up — there are more on that side.
 * A wrong sign shakes and can be picked again: no guessing by crossing out.
 */
export class CompareTrainer {
  constructor({ max = LINE_MAX, rnd = Math.random } = {}) {
    this.taskEl = document.getElementById('cmp-task');
    this.aEl = document.getElementById('cmp-a');
    this.bEl = document.getElementById('cmp-b');
    this.slotEl = document.getElementById('cmp-slot');
    this.rowsEl = document.getElementById('cmp-rows');
    this.rowA = document.getElementById('cmp-row-a');
    this.rowB = document.getElementById('cmp-row-b');
    this.signBtns = [...document.querySelectorAll('.cmp-sign')];
    this.hintEl = document.getElementById('hint-compare');
    this.hintTextEl = document.getElementById('hint-text-compare');
    this.speakBtn = document.getElementById('btn-speak-compare');
    this.nextBtn = document.getElementById('btn-next-compare');
    this.streakEl = document.getElementById('cmp-streak');
    this.rangeBtns = [...document.querySelectorAll('[data-cmp-range]')];
    this.max = RANGES.includes(max) ? max : LINE_MAX;
    this.onRangeChange = null;
    this.rnd = rnd;
    this.run = 0;
    this.task = null;
    this.speechText = '';
    this.onSolved = null;

    this.signBtns.forEach((b) => b.addEventListener('click', () => this.answer(b.dataset.sign)));
    this.nextBtn.addEventListener('click', () => this.goNext());
    this.speakBtn.addEventListener('click', () => speechManager.speak(this.speechText, this.speakBtn));
    this.rangeBtns.forEach((b) => b.addEventListener('click', () => this.setRange(Number(b.dataset.cmpRange), true)));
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
    this.rangeBtns.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.cmpRange) === this.max)));
  }

  newTask() {
    this.task = makeComparison(this.rnd, this.task, this.max);
    this.solved = false;
    this.mistakes = 0;
    this.render();
  }

  render() {
    const { a, b, left, right } = this.task;
    this.aEl.textContent = String(a);
    this.bEl.textContent = String(b);
    this.slotEl.textContent = '?';
    this.taskEl.classList.remove('solved');
    this.taskEl.setAttribute('aria-label', `Порівняй ${a} і ${b}`);
    this.fillRow(this.rowA, a, left);
    this.fillRow(this.rowB, b, right);
    this.rowsEl.classList.remove('pairs');
    // the objects help only when needed: they would be counted instead of comparing the numbers
    this.rowsEl.hidden = true;
    this.rowsEl.setAttribute('aria-label', `Предмети: зліва ${a}, справа ${b}`);
    this.signBtns.forEach((btn) => {
      btn.classList.remove('wrong', 'right', 'shake');
      btn.removeAttribute('aria-disabled');
      btn.setAttribute('aria-label', capLabel(btn.dataset.sign));
    });
    const q = compareQuestion(this.task);
    this.setHint(`Порівняй ${a} і ${b}. Який знак поставити?`, q);
    this.nextBtn.classList.remove('ready');
    this.syncStreak();
  }

  /** n objects in a row, lined up from the left so that the pairs stand one under another. */
  fillRow(row, n, emoji) {
    row.innerHTML = '';
    row.dataset.count = String(n);
    for (let i = 0; i < n; i++) {
      const it = document.createElement('span');
      it.className = 'cmp-item';
      it.textContent = emoji;
      it.setAttribute('aria-hidden', 'true');
      row.appendChild(it);
    }
    if (!n) {
      const empty = document.createElement('span');
      empty.className = 'cmp-empty';
      empty.textContent = 'нічого';
      row.appendChild(empty);
    }
  }

  /** The objects without a pair light up: they show where there are more. */
  showPairs() {
    const { a, b } = this.task;
    this.rowsEl.classList.add('pairs');
    this.rowsEl.hidden = false;
    const mark = (row, from) => [...row.querySelectorAll('.cmp-item')].forEach((it, i) => it.classList.toggle('extra', i >= from));
    mark(this.rowA, b);
    mark(this.rowB, a);
  }

  ask() {
    if (!this.solved) speechManager.speak(compareQuestion(this.task), null, true);
  }

  answer(sign) {
    if (this.solved) return;
    const btn = this.signBtns.find((b) => b.dataset.sign === sign);
    if (!btn) return;
    const right = signOf(this.task.a, this.task.b);
    if (sign === right) {
      this.solved = true;
      if (this.mistakes === 0) this.run += 1; else this.run = 0;
      MathProgress.solveTask('compare', this.mistakes === 0, this.run);
      this.slotEl.textContent = right;
      this.taskEl.classList.add('solved');
      this.taskEl.setAttribute('aria-label', compareSentenceDigits(this.task));
      this.signBtns.forEach((b) => b.classList.remove('wrong'));
      btn.classList.add('right');
      this.signBtns.forEach((b) => { if (b !== btn) b.setAttribute('aria-disabled', 'true'); });
      this.showPairs();
      const speech = `Правильно! ${compareSentence(this.task)}`;
      this.setHint(`Правильно! ${compareSentenceDigits(this.task)} ⭐`, speech, true);
      speechManager.speak(speech, null, true);
      this.nextBtn.classList.add('ready');
      this.syncStreak();
      if (typeof this.onSolved === 'function') this.onSolved();
      return;
    }
    this.mistakes += 1;
    this.run = 0;
    flashWrong(btn); // red for a moment, not crossed out: no guessing by elimination
    this.showPairs();
    const hint = compareHint(this.task, sign, this.mistakes);
    const said = compareHintSpeech(this.task, sign, this.mistakes);
    this.setHint(hint, said);
    speechManager.speak(said, null, true);
    this.syncStreak();
  }

  goNext() {
    if (!this.solved) {
      const text = 'Спершу постав знак.';
      this.setHint(text, 'Спершу постав знак.');
      speechManager.speak('Спершу постав знак.', null, true);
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
