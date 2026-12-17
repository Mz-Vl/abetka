import { speechManager } from '../audio/speech.js';
import {
  BOND_ANSWERS, bondHint, bondHintSpeech, bondQuestion, bondSentence, bondSentenceDigits, knownOf, makeBond, missingOf,
} from '../data/bonds.js';
import { MathProgress } from '../state/math-progress.js';
import { flashWrong } from '../ui/dom.js';

/**
 * Number bonds («Склад числа»): a «house» with the whole on the roof and the parts in two windows, one of them «?».
 * The child picks the missing part on a pad 0–10, thinking of it first: the circles under the house (as many as the
 * whole, the known part filled in, the missing part empty, so it can be counted) come only after a wrong answer, or
 * with the right one. A wrong answer shakes with a hint and can be picked again: no guessing by crossing out.
 */
export class BondsTrainer {
  constructor({ rnd = Math.random } = {}) {
    this.houseEl = document.getElementById('bond-house');
    this.wholeEl = document.getElementById('bond-whole');
    this.partEls = { a: document.getElementById('bond-a'), b: document.getElementById('bond-b') };
    this.dotsEl = document.getElementById('bond-dots');
    this.padEl = document.getElementById('bond-pad');
    this.hintEl = document.getElementById('hint-bonds');
    this.hintTextEl = document.getElementById('hint-text-bonds');
    this.speakBtn = document.getElementById('btn-speak-bonds');
    this.nextBtn = document.getElementById('btn-next-bonds');
    this.streakEl = document.getElementById('bond-streak');
    this.rnd = rnd;
    this.run = 0;
    this.task = null;
    this.speechText = '';

    this.buttons = BOND_ANSWERS.map((n) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ex-answer';
      b.textContent = String(n);
      b.dataset.answer = String(n);
      b.addEventListener('click', () => this.answer(n));
      this.padEl.appendChild(b);
      return b;
    });
    this.nextBtn.addEventListener('click', () => this.goNext());
    this.speakBtn.addEventListener('click', () => speechManager.speak(this.speechText, this.speakBtn));
    this.newTask();
  }

  newTask() {
    this.task = makeBond(this.rnd, this.task);
    this.solved = false;
    this.mistakes = 0;
    this.render();
  }

  render() {
    const t = this.task;
    this.wholeEl.textContent = String(t.n);
    for (const part of ['a', 'b']) {
      const el = this.partEls[part];
      el.textContent = t.hide === part ? '?' : String(t[part]);
      el.classList.toggle('missing', t.hide === part);
    }
    this.houseEl.classList.remove('solved');
    this.houseEl.setAttribute('aria-label', `Будиночок: ${t.n} — це ${t.hide === 'a' ? 'скільки' : t.a} і ${t.hide === 'b' ? 'скільки' : t.b}`);
    this.renderDots();
    this.buttons.forEach((b) => {
      b.classList.remove('wrong', 'right', 'shake');
      b.removeAttribute('aria-disabled');
      b.setAttribute('aria-label', `Відповідь ${b.dataset.answer}`);
    });
    this.setHint(`${t.n} — це ${t.hide === 'a' ? '?' : t.a} і ${t.hide === 'b' ? '?' : t.b}. Скільки замість «?»?`, bondQuestion(t));
    this.nextBtn.classList.remove('ready');
    this.syncStreak();
  }

  /** n circles: part a first, then part b (rows of five); the missing part empty. */
  renderDots() {
    const t = this.task;
    this.dotsEl.innerHTML = '';
    this.dotsEl.classList.remove('nudge-on');
    // counted only when the child needs them: after a wrong answer (or to show the right one)
    this.dotsEl.hidden = true;
    for (let i = 0; i < t.n; i++) {
      const part = i < t.a ? 'a' : 'b';
      const dot = document.createElement('span');
      // the colour follows the window: the known part green, the missing one orange (empty until solved)
      dot.className = `bond-dot part-${part} ${t.hide === part ? 'missing empty' : 'known'}`;
      dot.setAttribute('aria-hidden', 'true');
      this.dotsEl.appendChild(dot);
    }
    const known = knownOf(t);
    this.dotsEl.setAttribute('aria-label', `Кружечків: ${t.n}, зафарбовано ${known}`);
  }

  ask() {
    if (!this.solved) speechManager.speak(bondQuestion(this.task), null, true);
  }

  answer(n) {
    if (this.solved) return;
    const btn = this.buttons[n];
    if (!btn) return;
    const t = this.task;
    if (n === missingOf(t)) {
      this.solved = true;
      if (this.mistakes === 0) this.run += 1; else this.run = 0;
      MathProgress.solveTask('bonds', this.mistakes === 0, this.run);
      const el = this.partEls[t.hide];
      el.textContent = String(n);
      el.classList.remove('missing');
      this.houseEl.classList.add('solved');
      this.houseEl.setAttribute('aria-label', bondSentenceDigits(t));
      this.dotsEl.querySelectorAll('.bond-dot.empty').forEach((d) => d.classList.replace('empty', 'filled'));
      this.dotsEl.classList.remove('nudge-on');
      this.dotsEl.hidden = false;
      this.buttons.forEach((b) => b.classList.remove('wrong'));
      btn.classList.add('right');
      this.buttons.forEach((b) => { if (b !== btn) b.setAttribute('aria-disabled', 'true'); });
      const speech = `Правильно! ${bondSentence(t)}`;
      this.setHint(`Правильно! ${bondSentenceDigits(t)} ⭐`, speech, true);
      speechManager.speak(speech, null, true);
      this.nextBtn.classList.add('ready');
      this.syncStreak();
      return;
    }
    this.mistakes += 1;
    this.run = 0;
    flashWrong(btn); // red for a moment, not crossed out: no guessing by elimination
    // the circles come to help; from the second mistake they call to be counted
    this.dotsEl.hidden = false;
    if (this.mistakes >= 2) this.dotsEl.classList.add('nudge-on');
    const hint = bondHint(t, n, this.mistakes);
    const said = bondHintSpeech(t, n, this.mistakes);
    this.setHint(hint, said);
    speechManager.speak(said, null, true);
    this.syncStreak();
  }

  goNext() {
    if (!this.solved) {
      const text = 'Спершу знайди, скільки замість «?».';
      this.setHint(text, 'Спершу знайди число.');
      speechManager.speak('Спершу знайди число.', null, true);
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
