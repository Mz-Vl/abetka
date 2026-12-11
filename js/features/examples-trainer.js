import { speechManager } from '../audio/speech.js';
import { answersFor, questionSpeech, questionText, rightAnswerSpeech, wrongAnswer } from '../data/examples.js';
import { LINE_MAX, OPS, RANGES, exampleText, makeExample, resultOf } from '../data/numbers.js';
import { MathProgress } from '../state/math-progress.js';

/**
 * Examples within 10 («Приклади»): the child picks the answer on a pad 0–10.
 * A wrong answer is crossed out with a hint that names the slip; «Покажи на промені» opens the number line
 * with this very example, and the example waits here until it is solved.
 */
export class ExamplesTrainer {
  constructor({ kind = 'mix', max = LINE_MAX, rnd = Math.random } = {}) {
    this.eqEl = document.getElementById('ex-equation');
    this.padEl = document.getElementById('ex-pad');
    this.hintEl = document.getElementById('hint-examples');
    this.hintTextEl = document.getElementById('hint-text-examples');
    this.speakBtn = document.getElementById('btn-speak-examples');
    this.lineBtn = document.getElementById('btn-ex-line');
    this.nextBtn = document.getElementById('btn-next-examples');
    this.streakEl = document.getElementById('ex-streak');
    this.kindBtns = [...document.querySelectorAll('[data-ex-kind]')];
    this.rangeBtns = [...document.querySelectorAll('[data-ex-range]')];
    this.kind = kind;
    this.max = RANGES.includes(max) ? max : LINE_MAX;
    this.onRangeChange = null;
    this.rnd = rnd;
    this.run = 0; // examples in a row without a mistake (this visit)
    this.example = null;
    this.speechText = '';
    /** Called with the example when the child asks to see it on the number line. */
    this.onShowOnLine = null;
    this.onSolved = null;

    // every answer up to 20; within 10 the pad shows 0–10 only
    this.padButtons = answersFor(RANGES[RANGES.length - 1]).map((n) => {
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
    this.kindBtns.forEach((b) => b.addEventListener('click', () => this.setKind(b.dataset.exKind)));
    this.rangeBtns.forEach((b) => b.addEventListener('click', () => this.setRange(Number(b.dataset.exRange), true)));
    this.nextBtn.addEventListener('click', () => this.goNext());
    this.lineBtn.addEventListener('click', () => {
      if (typeof this.onShowOnLine === 'function') this.onShowOnLine({ ...this.example });
    });
    this.speakBtn.addEventListener('click', () => speechManager.speak(this.speechText, this.speakBtn));
    this.syncKindButtons();
    this.newExample();
  }

  setKind(kind) {
    if (!['+', '-', 'mix'].includes(kind) || kind === this.kind) return;
    this.kind = kind;
    this.syncKindButtons();
    this.newExample();
    this.ask();
  }

  /** Within 10 or 20 (byChild: picked on this screen — a new example is asked aloud). */
  setRange(max, byChild = false) {
    if (!RANGES.includes(max) || max === this.max) return;
    this.max = max;
    this.syncKindButtons();
    if (byChild && typeof this.onRangeChange === 'function') this.onRangeChange(max);
    this.newExample();
    if (byChild) this.ask();
  }

  syncKindButtons() {
    this.kindBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.exKind === this.kind)));
    this.rangeBtns.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.exRange) === this.max)));
    this.padButtons?.forEach((b) => { b.hidden = Number(b.dataset.answer) > this.max; });
    this.padEl.classList.toggle('wide', this.max > LINE_MAX);
  }

  newExample() {
    this.example = makeExample(this.kind, this.rnd, this.example, this.max);
    this.solved = false;
    this.mistakes = 0;
    this.render();
  }

  render() {
    const ex = this.example;
    this.eqEl.textContent = exampleText(ex, this.solved);
    this.eqEl.setAttribute('aria-label', `${ex.a} ${OPS[ex.op].word} ${ex.b} дорівнює ${this.solved ? resultOf(ex) : 'скільки?'}`);
    this.eqEl.classList.toggle('solved', this.solved);
    this.padButtons.forEach((b) => {
      b.classList.remove('wrong', 'right', 'shake');
      b.removeAttribute('aria-disabled');
      b.setAttribute('aria-label', `Відповідь ${b.dataset.answer}`);
    });
    this.lineBtn.classList.remove('nudge-on');
    this.setHint(questionText(ex), questionSpeech(ex));
    this.syncNext();
    this.syncStreak();
  }

  /** Says the question (on entering the screen and for every new example). */
  ask() {
    if (!this.solved) speechManager.speak(questionSpeech(this.example), null, true);
  }

  answer(n) {
    if (this.solved) return;
    const ex = this.example;
    const btn = this.padButtons[n];
    if (btn.classList.contains('wrong')) return;
    if (n === resultOf(ex)) {
      this.solved = true;
      if (this.mistakes === 0) this.run += 1; else this.run = 0;
      MathProgress.solveExample(this.mistakes === 0, this.run);
      this.eqEl.textContent = exampleText(ex, true);
      this.eqEl.setAttribute('aria-label', `${ex.a} ${OPS[ex.op].word} ${ex.b} дорівнює ${n}`);
      this.eqEl.classList.add('solved');
      btn.classList.add('right');
      this.padButtons.forEach((b) => { if (b !== btn) b.setAttribute('aria-disabled', 'true'); });
      this.lineBtn.classList.remove('nudge-on');
      const speech = rightAnswerSpeech(ex);
      this.setHint(`Правильно! ${exampleText(ex, true)} ⭐`, speech, true);
      speechManager.speak(speech, null, true);
      this.syncNext();
      this.syncStreak();
      if (typeof this.onSolved === 'function') this.onSolved();
      return;
    }
    this.mistakes += 1;
    this.run = 0;
    btn.classList.add('wrong', 'shake');
    btn.setAttribute('aria-disabled', 'true');
    btn.setAttribute('aria-label', `Відповідь ${n} — неправильна`);
    btn.addEventListener('animationend', () => btn.classList.remove('shake'), { once: true });
    // after a wrong answer the number line is the way to find it
    this.lineBtn.classList.add('nudge-on');
    const hint = wrongAnswer(ex, n, this.mistakes);
    this.setHint(hint.text, hint.speech);
    speechManager.speak(hint.speech, null, true);
    this.syncStreak();
  }

  goNext() {
    if (!this.solved) {
      const text = 'Спершу розв’яжи приклад. Не знаєш — натисни «На промені».';
      this.setHint(text, 'Спершу розв’яжи.');
      speechManager.speak('Спершу розв’яжи.', null, true);
      this.lineBtn.classList.add('nudge-on');
      return;
    }
    this.newExample();
    this.ask();
  }

  syncNext() {
    this.nextBtn.classList.toggle('ready', this.solved);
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
