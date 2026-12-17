import { speechManager } from '../audio/speech.js';
import { VOWEL_LETTERS } from '../data/alphabet.js';
import { SYLLABLE_TASK, SYLLABLE_TASK_SPEECH, isOwnSource, makeSyllableRound, roundStartingWith, wordSyllables } from '../data/reading.js';
import { ReadingProgress } from '../state/reading-progress.js';
import { ReadingBag } from '../state/reading-bag.js';
import { showPicture } from '../ui/picture.js';

/** Fills an element with the letters of `text`, coloured as vowels and consonants. */
function letters(el, text) {
  [...text].forEach((ch) => {
    const span = document.createElement('span');
    span.textContent = ch;
    span.className = VOWEL_LETTERS.has(ch.toUpperCase()) ? 'is-vowel' : 'is-consonant';
    el.appendChild(span);
  });
}

/** Scrolls the page just enough for `el` to be seen above the tab bar (the card grows as the word is read). */
function keepVisible(el) {
  const tabH = document.querySelector('.tab-bar')?.offsetHeight || 0;
  const over = el.getBoundingClientRect().bottom - (window.innerHeight - tabH - 12);
  if (over <= 0) return;
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  window.scrollBy({ top: over, behavior: still ? 'auto' : 'smooth' });
}

/**
 * Reading, stage 3 — a word by syllables: «со‿ва», with an arc under each syllable as in school books.
 * The child reads one syllable at a time and taps it to hear it (a check, not a model); the syllables go in order.
 * Then the whole word is read at once, without stops, and checked with «🔊 Перевір себе» — its picture appears.
 */
export class SyllableWordTrainer {
  constructor({ rnd = Math.random } = {}) {
    /** Whether a word read shows its picture (set by the app from the settings). */
    this.withPictures = () => true;
    this.wordEl = document.getElementById('sw-word');
    this.wholeEl = document.getElementById('sw-whole');
    this.wholeWordEl = document.getElementById('sw-whole-word');
    this.pictureEl = document.getElementById('sw-picture');
    this.checkBtn = document.getElementById('btn-sw-check');
    this.countEl = document.getElementById('sw-count');
    this.hintEl = document.getElementById('hint-sw');
    this.hintTextEl = document.getElementById('hint-text-sw');
    this.speakBtn = document.getElementById('btn-speak-sw');
    this.nextBtn = document.getElementById('btn-next-sw');
    this.rnd = rnd;
    this.pick = ReadingBag.picker('sylwords', (it) => it.word, rnd); // all of them come out before any comes back
    this.letters = [];
    this.round = [];
    this.index = 0;
    this.reached = 0; // the syllable to read now
    this.done = false;
    this.speechText = SYLLABLE_TASK_SPEECH;
    this.onRead = null; // app.js updates the count on the home screen

    this.checkBtn.addEventListener('click', () => this.checkWord());
    this.nextBtn.addEventListener('click', () => this.goNext());
    this.speakBtn.addEventListener('click', () => speechManager.speak(this.speechText, this.speakBtn));
  }

  get item() { return this.round[this.index]; }

  get syllables() { return wordSyllables(this.item.word); }

  /** Letters to read with, or the parent's own lists ({ own: true, … }); a new round starts when they change. */
  setLetters(list) {
    const key = JSON.stringify(list);
    if (key === this.lettersKey && this.round.length) return;
    this.lettersKey = key;
    this.letters = Array.isArray(list) ? [...list] : list;
    this.newRound();
  }

  /** The round starts with this word (just added on the screen, «✏️ Свої»), when the own lists have it. */
  startWith(key) {
    const keyOf = (w) => w.word;
    const item = isOwnSource(this.letters) && (this.letters.sylwords || []).find((it) => keyOf(it) === key);
    if (!item) return;
    this.onRoundStart?.(); // a «Що далі?» on the screen goes
    this.round = roundStartingWith(this.round, item, keyOf);
    this.index = 0;
    this.newWord();
  }

  newRound() {
    this.onRoundStart?.(); // app.js: the «Що далі?» of the round before goes
    const last = this.round[this.round.length - 1];
    this.round = makeSyllableRound(this.letters, this.rnd, last && last.word, this.pick);
    this.index = 0;
    this.newWord();
  }

  newWord() {
    this.reached = 0;
    this.done = false;
    this.wordEl.innerHTML = '';
    this.syllables.forEach((syl, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sw-syl';
      letters(btn, syl);
      btn.addEventListener('click', () => this.readSyllable(i, btn));
      this.wordEl.appendChild(btn);
    });
    this.wordEl.setAttribute('aria-label', `Слово по складах: ${this.syllables.join(' - ')}`);
    this.wholeEl.hidden = true;
    this.wholeWordEl.innerHTML = '';
    letters(this.wholeWordEl, this.item.word);
    this.pictureEl.textContent = '';
    this.pictureEl.hidden = true;
    this.countEl.textContent = `${this.index + 1} / ${this.round.length}`;
    this.setHint(SYLLABLE_TASK, SYLLABLE_TASK_SPEECH);
    this.nextBtn.classList.remove('ready');
    this.markSyllables();
  }

  /** The syllable to read now is marked, the ones after it wait, the ones before it are read. */
  markSyllables() {
    [...this.wordEl.children].forEach((btn, i) => {
      const syl = this.syllables[i];
      const state = i < this.reached ? 'read' : i === this.reached ? 'active' : 'waiting';
      btn.classList.toggle('read', state === 'read');
      btn.classList.toggle('active', state === 'active');
      btn.classList.toggle('waiting', state === 'waiting');
      const n = `Склад ${i + 1}: ${syl}`;
      btn.setAttribute('aria-label', state === 'read' ? `${n}, прочитано` : state === 'active' ? `${n}. Прочитай і натисни` : n);
    });
  }

  ask() {
    if (!this.done) speechManager.speak(SYLLABLE_TASK_SPEECH, null, true);
  }

  readSyllable(i, btn) {
    const syl = this.syllables[i];
    // a syllable already read: hear it again
    if (i < this.reached) {
      speechManager.speak(syl, btn, true);
      return;
    }
    // syllables go in order
    if (i > this.reached) {
      const now = this.syllables[this.reached];
      this.setHint(`Читай по черзі: спершу «${now}».`, `Спершу ${now}.`);
      speechManager.speak(`Спершу ${now}.`, null, true);
      const active = this.wordEl.children[this.reached];
      active.classList.remove('shake');
      void active.offsetWidth;
      active.classList.add('shake');
      return;
    }
    speechManager.speak(syl, btn, true);
    this.reached = i + 1;
    this.markSyllables();
    if (this.reached < this.syllables.length) {
      const next = this.wordEl.children[this.reached];
      this.setHint(`«${syl}» ✓ Далі — «${this.syllables[this.reached]}».`, SYLLABLE_TASK_SPEECH);
      if (document.activeElement === btn) next.focus();
      return;
    }
    // all syllables are read: now the whole word, at once
    this.wordEl.classList.add('all-read');
    this.wholeEl.hidden = false;
    this.setHint('А тепер прочитай слово цілим — разом, без зупинок. Тоді натисни «🔊 Перевір себе».', 'Тепер прочитай ціле слово.');
    if (document.activeElement === btn) this.checkBtn.focus({ preventScroll: true });
    keepVisible(this.checkBtn);
  }

  checkWord() {
    const { word, picture } = this.item;
    const last = this.index === this.round.length - 1;
    if (last) this.onRoundDone?.();
    if (this.done) {
      speechManager.speak(word, this.checkBtn, true);
      return;
    }
    this.done = true;
    // the picture after the word — unless it is turned off («Свої слова»)
    const shown = this.withPictures() && picture ? picture : '';
    if (shown) showPicture(this.pictureEl, shown);
    this.pictureEl.hidden = !shown;
    this.wholeEl.classList.add('done');
    ReadingProgress.readWord();
    if (typeof this.onRead === 'function') this.onRead();
    const n = this.round.length;
    const words = n === 1 ? 'слово' : n < 5 ? 'слова' : 'слів';
    const said = shown ? `«${word}» ${shown}` : `«${word}»`;
    const text = last ? `${said} Молодець — прочитано ${n} ${words} ⭐` : `${said} Правильно ⭐`;
    this.setHint(text, word, true);
    speechManager.speak(last ? `${word}. Молодець!` : word, this.checkBtn, true);
    this.nextBtn.classList.add('ready');
    keepVisible(this.nextBtn);
  }

  goNext() {
    if (!this.done) {
      this.setHint('Спершу прочитай слово по складах, а потім цілим.', 'Спершу прочитай.');
      speechManager.speak('Спершу прочитай.', null, true);
      return;
    }
    this.wordEl.classList.remove('all-read');
    this.wholeEl.classList.remove('done');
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
