import { speechManager } from '../audio/speech.js';
import {
  DICTATION_TASK, HINT_AFTER, dictationRepeat, dictationSpeech, isNextLetter, magnetColour, magnetsFor, makeDictationRound,
} from '../data/dictation.js';
import { isOwnSource, LADDER_STARTER_LETTERS } from '../data/reading.js';
import { ReadingProgress } from '../state/reading-progress.js';
import { ReadingBag } from '../state/reading-bag.js';
import { showPicture } from '../ui/picture.js';

const still = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Scrolls the page just enough for `el` to be seen above the tab bar. */
function keepVisible(el) {
  const tabH = document.querySelector('.tab-bar')?.offsetHeight || 0;
  const over = el.getBoundingClientRect().bottom - (window.innerHeight - tabH - 12);
  if (over > 0) window.scrollBy({ top: over, behavior: still() ? 'auto' : 'smooth' });
}

/**
 * Reading, stage 6 — dictation with magnets: the voice says a word («Склади слово: сова.»), the child taps the magnets
 * in the order of its sounds and each right one flies to its place. A wrong magnet shakes and stays, and the voice
 * says the word again by syllables; after HINT_AFTER wrong ones for a place the right magnet lights up.
 */
export class DictationTrainer {
  constructor({ rnd = Math.random } = {}) {
    this.countEl = document.getElementById('dict-count');
    this.picEl = document.getElementById('dict-pic');
    this.slotsEl = document.getElementById('dict-slots');
    this.bankEl = document.getElementById('dict-bank');
    this.listenBtn = document.getElementById('btn-dict-listen');
    this.hintEl = document.getElementById('hint-dict');
    this.hintTextEl = document.getElementById('hint-text-dict');
    this.speakBtn = document.getElementById('btn-speak-dict');
    this.nextBtn = document.getElementById('btn-next-dict');
    this.rnd = rnd;
    this.pick = ReadingBag.picker('dictation', (it) => it.word, rnd);
    this.letters = [];
    this.round = [];
    this.index = 0;
    this.placed = 0;
    this.misses = 0; // wrong magnets for the current place
    this.done = false;
    this.speechText = '';
    this.onRead = null; // app.js updates the count on the home screen

    this.listenBtn.addEventListener('click', () => speechManager.speak(this.item.word, this.listenBtn));
    this.speakBtn.addEventListener('click', () => speechManager.speak(this.speechText, this.speakBtn));
    this.nextBtn.addEventListener('click', () => this.goNext());
  }

  get item() { return this.round[this.index]; }

  /** Letters to build words of, or the parent's own lists ({ own: true, … }); a new round starts when they change. */
  setLetters(list) {
    const key = JSON.stringify(list);
    if (key === this.lettersKey && this.round.length) return;
    this.lettersKey = key;
    this.letters = Array.isArray(list) ? [...list] : list;
    this.newRound();
  }

  /** The letters the extra magnets come from: those read with, or, for own words, the starter letters. */
  get magnetLetters() {
    return isOwnSource(this.letters) ? LADDER_STARTER_LETTERS : this.letters;
  }

  newRound() {
    const last = this.round[this.round.length - 1];
    this.round = makeDictationRound(this.letters, this.rnd, last && last.word, this.pick);
    this.index = 0;
    this.newWord();
  }

  newWord() {
    const { word, picture } = this.item;
    this.done = false;
    this.placed = 0;
    this.misses = 0;
    showPicture(this.picEl, picture);
    this.picEl.classList.remove('found');
    this.slotsEl.classList.remove('done');
    this.slotsEl.innerHTML = '';
    [...word].forEach((_, i) => {
      const slot = document.createElement('span');
      slot.className = 'dict-slot';
      slot.setAttribute('role', 'img');
      slot.setAttribute('aria-label', `Місце ${i + 1}, порожнє`);
      this.slotsEl.appendChild(slot);
    });
    this.bankEl.innerHTML = '';
    magnetsFor(word, this.magnetLetters, this.rnd).forEach((ch) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `magnet dict-magnet ${magnetColour(ch)}`;
      btn.textContent = ch;
      btn.dataset.letter = ch;
      btn.setAttribute('aria-label', `Літера ${ch}`);
      btn.addEventListener('click', () => this.choose(btn));
      this.bankEl.appendChild(btn);
    });
    this.countEl.textContent = `${this.index + 1} / ${this.round.length}`;
    this.setHint(DICTATION_TASK, dictationSpeech(word));
    this.nextBtn.classList.remove('ready');
  }

  /** Says the word to build (on entry and with every new word). */
  ask() {
    if (!this.done && this.item) speechManager.speak(dictationSpeech(this.item.word), null, true);
  }

  choose(btn) {
    if (this.done || btn.disabled) return;
    const { word } = this.item;
    const ch = btn.dataset.letter;
    if (!isNextLetter(word, this.placed, ch)) {
      this.misses += 1;
      btn.classList.remove('shake');
      void btn.offsetWidth;
      btn.classList.add('shake');
      const help = this.misses >= HINT_AFTER;
      if (help) this.showRight();
      this.setHint(
        help ? `Не «${ch}». Послухай ще раз — потрібний магніт світиться.` : `Не «${ch}». ${dictationRepeat(word)}`,
        dictationRepeat(word),
      );
      speechManager.speak(dictationRepeat(word), null, true, { rate: 0.75 });
      return;
    }
    this.place(btn);
    if (this.placed === [...word].length) this.finish();
  }

  /** The right magnet for the next place lights up. */
  showRight() {
    const next = [...this.item.word][this.placed];
    const right = [...this.bankEl.children].find((b) => !b.disabled && b.dataset.letter === next);
    right?.classList.add('hint');
  }

  /** The magnet flies from the bank to its place; its place in the bank stays, empty. */
  place(btn) {
    const slot = this.slotsEl.children[this.placed];
    const from = btn.getBoundingClientRect();
    btn.disabled = true;
    btn.classList.remove('hint', 'shake');
    btn.classList.add('used');
    btn.setAttribute('aria-hidden', 'true');
    const magnet = document.createElement('span');
    magnet.className = `magnet ${magnetColour(btn.dataset.letter)}`;
    magnet.textContent = btn.dataset.letter;
    slot.appendChild(magnet);
    slot.classList.add('filled');
    slot.setAttribute('aria-label', `Місце ${this.placed + 1}: ${btn.dataset.letter}`);
    this.placed += 1;
    this.misses = 0;
    if (!still() && typeof magnet.animate === 'function') {
      const to = magnet.getBoundingClientRect();
      magnet.animate([
        { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` },
        { transform: 'none' },
      ], { duration: 280, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' });
    }
    // the keyboard's focus moves to a magnet still in the bank
    if (document.activeElement === btn) [...this.bankEl.children].find((b) => !b.disabled)?.focus({ preventScroll: true });
  }

  finish() {
    const { word, picture } = this.item;
    this.done = true;
    this.slotsEl.classList.add('done');
    this.picEl.classList.add('found');
    [...this.bankEl.children].forEach((b) => { b.disabled = true; b.classList.remove('hint'); });
    ReadingProgress.readWord();
    if (typeof this.onRead === 'function') this.onRead();
    const last = this.index === this.round.length - 1;
    const n = this.round.length;
    const words = n === 1 ? 'слово' : n < 5 ? 'слова' : 'слів';
    this.setHint(last ? `«${word}» ${picture} Молодець — складено ${n} ${words} ⭐` : `«${word}» ${picture} Правильно ⭐`, word, true);
    speechManager.speak(last ? `${word}. Молодець!` : `${word}. Правильно!`, null, true);
    this.nextBtn.classList.add('ready');
    keepVisible(this.nextBtn);
  }

  goNext() {
    if (!this.done) {
      this.setHint('Спершу склади слово з магнітів.', 'Спершу склади слово.');
      speechManager.speak('Спершу склади слово.', null, true);
      return;
    }
    if (this.index < this.round.length - 1) {
      this.index += 1;
      this.newWord();
    } else {
      this.newRound();
    }
    this.ask();
  }

  setHint(text, speech = text, success = false) {
    this.hintTextEl.textContent = text;
    this.speechText = speech;
    this.hintEl.classList.toggle('success-banner', success);
  }
}
