import { speechManager } from '../audio/speech.js';
import { VOWEL_LETTERS } from '../data/alphabet.js';
import { LADDER_TASK, LADDER_TASK_SPEECH, isOwnSource, ladderSteps, makeLadderRound, roundStartingWith } from '../data/reading.js';
import { ReadingProgress } from '../state/reading-progress.js';
import { ReadingBag } from '../state/reading-bag.js';
import { showPicture } from '../ui/picture.js';

/**
 * Reading, stage 2 — the word ladder: «м → ма → мам → мама». The rungs appear one by one, each with one
 * letter more than the one above; the new letter is marked. The child reads the rung aloud, then taps it
 * and hears it — a check, not a model to repeat. The first rung is one letter: the voice cannot say a
 * single sound, so it is shown as already known. When the whole word is read, its picture appears.
 */
export class LadderTrainer {
  constructor({ rnd = Math.random } = {}) {
    /** Whether a word read shows its picture (set by the app from the settings). */
    this.withPictures = () => true;
    this.rungsEl = document.getElementById('ladder-rungs');
    this.countEl = document.getElementById('ladder-count');
    this.hintEl = document.getElementById('hint-ladder');
    this.hintTextEl = document.getElementById('hint-text-ladder');
    this.speakBtn = document.getElementById('btn-speak-ladder');
    this.nextBtn = document.getElementById('btn-next-ladder');
    this.rnd = rnd;
    this.pick = ReadingBag.picker('ladder', (it) => it.word, rnd); // all of them come out before any comes back
    this.letters = [];
    this.round = [];
    this.index = 0;
    this.reached = 1; // the rung to read now (rung 0 — the first letter — is known)
    this.done = false;
    this.speechText = LADDER_TASK_SPEECH;
    this.onRead = null; // app.js updates the count on the home screen

    this.nextBtn.addEventListener('click', () => this.goNext());
    this.speakBtn.addEventListener('click', () => speechManager.speak(this.speechText, this.speakBtn));
  }

  get item() { return this.round[this.index]; }

  get steps() { return ladderSteps(this.item.word); }

  /** Letters to read with, or the parent's own lists ({ own: true, … }); a new round starts when they change. */
  setLetters(letters) {
    const key = JSON.stringify(letters);
    if (key === this.lettersKey && this.round.length) return;
    this.lettersKey = key;
    this.letters = Array.isArray(letters) ? [...letters] : letters;
    this.newRound();
  }

  /** The round starts with this word (just added on the screen, «✏️ Свої»), when the own lists have it. */
  startWith(key) {
    const keyOf = (w) => w.word;
    const item = isOwnSource(this.letters) && (this.letters.ladder || []).find((it) => keyOf(it) === key);
    if (!item) return;
    this.onRoundStart?.(); // a «Що далі?» on the screen goes
    this.round = roundStartingWith(this.round, item, keyOf);
    this.index = 0;
    this.newWord();
  }

  newRound() {
    this.onRoundStart?.(); // app.js: the «Що далі?» of the round before goes
    const last = this.round[this.round.length - 1];
    this.round = makeLadderRound(this.letters, this.rnd, last && last.word, this.pick);
    this.index = 0;
    this.newWord();
  }

  newWord() {
    this.reached = 1;
    this.done = false;
    this.rungsEl.innerHTML = '';
    this.steps.slice(0, 2).forEach((text, i) => this.addRung(text, i));
    this.countEl.textContent = `${this.index + 1} / ${this.round.length}`;
    this.setHint(LADDER_TASK, LADDER_TASK_SPEECH);
    this.nextBtn.classList.remove('ready');
  }

  /** One rung: its letters coloured by kind, the letter it adds to the rung above marked as new. */
  addRung(text, i) {
    const li = document.createElement('li');
    li.className = 'ladder-rung';
    li.style.setProperty('--step', String(i));
    const el = document.createElement(i === 0 ? 'span' : 'button');
    el.className = 'ladder-word';
    [...text].forEach((ch, k, all) => {
      const span = document.createElement('span');
      span.textContent = ch;
      span.className = VOWEL_LETTERS.has(ch.toUpperCase()) ? 'is-vowel' : 'is-consonant';
      if (i > 0 && k === all.length - 1) span.classList.add('is-new');
      el.appendChild(span);
    });
    if (i === 0) {
      li.classList.add('read', 'known');
      el.setAttribute('aria-label', `Перша літера: ${text}`);
    } else {
      el.type = 'button';
      el.setAttribute('aria-label', `Сходинка ${i + 1}: ${text}. Натисни, щоб перевірити себе`);
      el.addEventListener('click', () => this.readRung(i, el));
    }
    li.appendChild(el);
    this.rungsEl.appendChild(li);
    return el;
  }

  ask() {
    if (!this.done) speechManager.speak(LADDER_TASK_SPEECH, null, true);
  }

  readRung(i, el) {
    const steps = this.steps;
    const text = steps[i];
    // a rung already read: just hear it again
    if (i < this.reached || this.done) {
      speechManager.speak(text, el, true);
      return;
    }
    el.parentElement.classList.add('read');
    el.setAttribute('aria-label', `Сходинка ${i + 1}: ${text}, прочитано`);
    if (i === steps.length - 1) {
      this.finish(el);
      return;
    }
    speechManager.speak(text, el, true);
    this.reached = i + 1;
    const next = this.addRung(steps[i + 1], i + 1);
    const added = [...steps[i + 1]].at(-1);
    this.setHint(`«${text}» ✓ Тепер додай «${added}» і читай нову сходинку.`, LADDER_TASK_SPEECH);
    if (document.activeElement === el) next.focus();
  }

  finish(el) {
    const { word, picture } = this.item;
    this.done = true;
    this.reached = this.steps.length;
    // the picture after the word — unless it is turned off («Свої слова»)
    const shown = this.withPictures() && picture ? picture : '';
    if (shown) {
      const pic = document.createElement('span');
      pic.className = 'ladder-picture';
      pic.setAttribute('aria-hidden', 'true');
      showPicture(pic, shown);
      el.parentElement.appendChild(pic);
    }
    el.parentElement.classList.add('word');
    ReadingProgress.readWord();
    if (typeof this.onRead === 'function') this.onRead();
    const last = this.index === this.round.length - 1;
    if (last) this.onRoundDone?.();
    const n = this.round.length;
    const words = n === 1 ? 'слово' : n < 5 ? 'слова' : 'слів';
    const said = shown ? `«${word}» ${shown}` : `«${word}»`;
    const text = last ? `${said} Молодець — прочитано ${n} ${words} ⭐` : `${said} Правильно ⭐`;
    const speech = last ? `${word}. Молодець!` : word;
    this.setHint(text, word, true);
    speechManager.speak(speech, el, true);
    this.nextBtn.classList.add('ready');
  }

  goNext() {
    if (!this.done) {
      this.setHint('Спершу прочитай усі сходинки — до цілого слова.', 'Спершу прочитай.');
      speechManager.speak('Спершу прочитай.', null, true);
      const current = this.rungsEl.lastElementChild;
      current.classList.remove('shake');
      void current.offsetWidth;
      current.classList.add('shake');
      return;
    }
    if (this.index < this.round.length - 1) {
      this.index += 1;
      this.newWord();
    } else {
      // the round is over: in a lesson, its next step (app.js); else a new round
      if (this.onRoundEnd?.()) return;
      this.newRound();
    }
  }

  setHint(text, speech = text, success = false) {
    this.hintTextEl.textContent = text;
    this.speechText = speech;
    this.hintEl.classList.toggle('success-banner', success);
  }
}
