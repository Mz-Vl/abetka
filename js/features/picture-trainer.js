import { speechManager } from '../audio/speech.js';
import { VOWEL_LETTERS } from '../data/alphabet.js';
import {
  LADDER_WORDS, PICTURE_TASK, PICTURE_TASK_SPEECH, isOwnSource, makePictureRound, pictureChoices, roundStartingWith, wordSyllables,
} from '../data/reading.js';
import { ReadingProgress } from '../state/reading-progress.js';
import { ReadingBag } from '../state/reading-bag.js';
import { showPicture } from '../ui/picture.js';

/** Scrolls the page just enough for `el` to be seen above the tab bar. */
function keepVisible(el) {
  const tabH = document.querySelector('.tab-bar')?.offsetHeight || 0;
  const over = el.getBoundingClientRect().bottom - (window.innerHeight - tabH - 12);
  if (over <= 0) return;
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  window.scrollBy({ top: over, behavior: still ? 'auto' : 'smooth' });
}

/**
 * Reading, stage 4 — find the picture: a word is shown, the child reads it on their own and taps its picture
 * among three. The voice never says the word before it is found: the task is to understand what was read.
 * A wrong picture is put aside and the word is shown by syllables, so there is always a way on.
 */
export class PictureTrainer {
  constructor({ rnd = Math.random } = {}) {
    this.wordEl = document.getElementById('pic-word');
    this.optionsEl = document.getElementById('pic-options');
    this.countEl = document.getElementById('pic-count');
    this.hintEl = document.getElementById('hint-pic');
    this.hintTextEl = document.getElementById('hint-text-pic');
    this.speakBtn = document.getElementById('btn-speak-pic');
    this.nextBtn = document.getElementById('btn-next-pic');
    this.rnd = rnd;
    this.pick = ReadingBag.picker('pictures', (it) => it.word, rnd); // all of them come out before any comes back
    this.letters = [];
    this.round = [];
    this.index = 0;
    this.done = false;
    this.speechText = PICTURE_TASK_SPEECH;
    this.onRead = null; // app.js updates the count on the home screen

    this.nextBtn.addEventListener('click', () => this.goNext());
    this.speakBtn.addEventListener('click', () => speechManager.speak(this.speechText, this.speakBtn));
  }

  get item() { return this.round[this.index]; }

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
    const item = isOwnSource(this.letters) && (this.letters.pictures || []).find((it) => keyOf(it) === key);
    if (!item) return;
    this.onRoundStart?.(); // a «Що далі?» on the screen goes
    this.round = roundStartingWith(this.round, item, keyOf);
    this.index = 0;
    this.newWord();
  }

  newRound() {
    this.onRoundStart?.(); // app.js: the «Що далі?» of the round before goes
    const last = this.round[this.round.length - 1];
    this.round = makePictureRound(this.letters, this.rnd, last && last.word, this.pick);
    this.index = 0;
    this.newWord();
  }

  newWord() {
    this.done = false;
    this.showWord(false);
    this.optionsEl.innerHTML = '';
    // own words: their pictures go with the built-in ones
    const pool = isOwnSource(this.letters) ? [...this.letters.pictures, ...LADDER_WORDS] : LADDER_WORDS;
    pictureChoices(this.item, this.rnd, pool).forEach((choice, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pic-option';
      showPicture(btn, choice.picture);
      btn.dataset.word = choice.word;
      btn.setAttribute('aria-label', `Картинка ${i + 1}`);
      btn.addEventListener('click', () => this.choose(btn, choice));
      this.optionsEl.appendChild(btn);
    });
    this.countEl.textContent = `${this.index + 1} / ${this.round.length}`;
    this.setHint(PICTURE_TASK, PICTURE_TASK_SPEECH);
    this.nextBtn.classList.remove('ready');
  }

  /** The word in coloured letters; bySyllables — with a gap between its syllables («ко ро ва»), after a miss. */
  showWord(bySyllables) {
    const { word } = this.item;
    this.wordEl.innerHTML = '';
    this.wordEl.classList.toggle('by-syllables', bySyllables);
    (bySyllables ? wordSyllables(word) : [word]).forEach((part) => {
      const syl = document.createElement('span');
      syl.className = 'pic-syl';
      [...part].forEach((ch) => {
        const span = document.createElement('span');
        span.textContent = ch;
        span.className = VOWEL_LETTERS.has(ch.toUpperCase()) ? 'is-vowel' : 'is-consonant';
        syl.appendChild(span);
      });
      this.wordEl.appendChild(syl);
    });
    this.wordEl.setAttribute('aria-label', `Слово: ${bySyllables ? wordSyllables(word).join(' - ') : word}`);
  }

  ask() {
    if (!this.done) speechManager.speak(PICTURE_TASK_SPEECH, null, true);
  }

  choose(btn, choice) {
    const { word, picture } = this.item;
    if (this.done) {
      // the found picture: hear the word again; the others are put aside
      if (choice.word === word) speechManager.speak(word, btn, true);
      return;
    }
    if (btn.disabled) return;
    if (choice.word !== word) {
      // not this one: put it aside and help with the syllables, but never say the word
      btn.disabled = true;
      btn.classList.add('wrong');
      btn.classList.remove('shake');
      void btn.offsetWidth;
      btn.classList.add('shake');
      const syllables = wordSyllables(word);
      if (syllables.length > 1) this.showWord(true);
      this.setHint(
        syllables.length > 1 ? `Ні, не ця. Прочитай ще раз, по складах: «${syllables.join('-')}».` : 'Ні, не ця. Прочитай ще раз, по звуках.',
        'Прочитай ще раз.',
      );
      speechManager.speak('Прочитай ще раз.', null, true);
      // the keyboard's focus moves on (a touch leaves no focus: no picture is singled out)
      if (document.activeElement === btn) {
        const left = [...this.optionsEl.children].find((b) => !b.disabled);
        if (left) left.focus({ preventScroll: true });
      }
      return;
    }
    this.done = true;
    btn.classList.add('right');
    [...this.optionsEl.children].forEach((b) => { if (b !== btn) { b.disabled = true; b.classList.add('aside'); } });
    btn.setAttribute('aria-label', `${picture} — ${word}, правильно`);
    this.showWord(false);
    ReadingProgress.readWord();
    if (typeof this.onRead === 'function') this.onRead();
    const last = this.index === this.round.length - 1;
    if (last) this.onRoundDone?.();
    const n = this.round.length;
    const words = n === 1 ? 'слово' : n < 5 ? 'слова' : 'слів';
    const text = last ? `«${word}» ${picture} Молодець — прочитано ${n} ${words} ⭐` : `«${word}» ${picture} Правильно ⭐`;
    this.setHint(text, word, true);
    speechManager.speak(last ? `${word}. Молодець!` : word, btn, true);
    this.nextBtn.classList.add('ready');
    keepVisible(this.nextBtn);
  }

  goNext() {
    if (!this.done) {
      this.setHint('Спершу прочитай слово і знайди його картинку.', 'Спершу знайди картинку.');
      speechManager.speak('Спершу знайди картинку.', null, true);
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
