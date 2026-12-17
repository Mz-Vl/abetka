import { speechManager } from '../audio/speech.js';
import { isOwnSource, roundStartingWith } from '../data/reading.js';
import { makeSentenceRound, sentenceWords } from '../data/sentences.js';
import { ReadingProgress } from '../state/reading-progress.js';
import { ReadingBag } from '../state/reading-bag.js';
import { pluralUk } from '../utils/plural.js';
import { showPicture } from '../ui/picture.js';

export const SENTENCE_TASK = 'Читай слово вголос і натискай на нього — перевір себе 🔊 Так до кінця речення.';
export const SENTENCE_TASK_SPEECH = 'Читай речення по словах.';

/**
 * Reading sentences: the words are read one by one, in order. The word to read now is marked; the child reads it
 * aloud, then taps it and hears it (a check). When the last word is read, it is said, then the whole sentence, and its
 * picture appears.
 */
export class SentenceTrainer {
  constructor({ rnd = Math.random } = {}) {
    this.wordsEl = document.getElementById('sent-words');
    this.pictureEl = document.getElementById('sent-picture');
    this.countEl = document.getElementById('sent-count');
    this.hintEl = document.getElementById('hint-sentences');
    this.hintTextEl = document.getElementById('hint-text-sentences');
    this.speakBtn = document.getElementById('btn-speak-sentences');
    this.nextBtn = document.getElementById('btn-next-sentences');
    this.rnd = rnd;
    this.pick = ReadingBag.picker('sentences', (s) => s.text, rnd);
    this.letters = [];
    this.round = [];
    this.index = 0;
    this.reached = 0; // the word to read now
    this.done = false;
    this.speechText = SENTENCE_TASK_SPEECH;
    this.onRead = null;

    this.nextBtn.addEventListener('click', () => this.goNext());
    this.speakBtn.addEventListener('click', () => speechManager.speak(this.speechText, this.speakBtn));
  }

  /** The keyboard's focus on the first word (a new round from «Що далі?»). */
  focusStart() {
    this.wordsEl.querySelector('.sent-word')?.focus({ preventScroll: true });
  }

  get item() { return this.round[this.index]; }

  /** Letters to read with, or a source with its sentences; a new round starts when they change. */
  setLetters(letters) {
    const key = JSON.stringify(letters);
    if (key === this.lettersKey && this.round.length) return;
    this.lettersKey = key;
    this.letters = Array.isArray(letters) ? [...letters] : letters;
    this.newRound();
  }

  /** The round starts with this sentence (just added on the screen, «✏️ Свої»), when the own lists have it. */
  startWith(key) {
    const keyOf = (s) => s.text;
    const item = isOwnSource(this.letters) && (this.letters.sentences || []).find((it) => keyOf(it) === key);
    if (!item) return;
    this.onRoundStart?.(); // a «Що далі?» on the screen goes
    this.round = roundStartingWith(this.round, item, keyOf);
    this.index = 0;
    this.newSentence();
  }

  newRound() {
    this.onRoundStart?.(); // app.js: the «Що далі?» of the round before goes
    const last = this.round[this.round.length - 1];
    this.round = makeSentenceRound(this.letters, this.rnd, last && last.text, this.pick);
    this.index = 0;
    this.newSentence();
  }

  newSentence() {
    this.reached = 0;
    this.done = false;
    this.words = this.item ? sentenceWords(this.item.text) : [];
    this.wordsEl.innerHTML = '';
    this.buttons = this.words.map((w, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sent-word';
      btn.textContent = w.text;
      if (w.tail) {
        const tail = document.createElement('span');
        tail.className = 'sent-tail';
        tail.textContent = w.tail;
        btn.append(tail);
      }
      btn.addEventListener('click', () => this.tap(i));
      this.wordsEl.append(btn);
      return btn;
    });
    this.pictureEl.hidden = true;
    this.pictureEl.textContent = '';
    this.countEl.textContent = `${this.index + 1} / ${this.round.length}`;
    this.setHint(SENTENCE_TASK, SENTENCE_TASK_SPEECH);
    this.nextBtn.classList.remove('ready');
    this.mark();
  }

  /** The state of every word: read, to read now, or later. */
  mark() {
    this.buttons.forEach((btn, i) => {
      const state = i < this.reached ? 'read' : i === this.reached && !this.done ? 'active' : 'later';
      btn.dataset.state = state;
      const w = this.words[i].text;
      btn.setAttribute('aria-label', state === 'read' ? `${w}, прочитано` : state === 'active' ? `${w}. Прочитай і натисни` : w);
    });
  }

  ask() {
    if (!this.done) speechManager.speak(SENTENCE_TASK_SPEECH, null, true);
  }

  tap(i) {
    const btn = this.buttons[i];
    // a word already read: hear it again
    if (i < this.reached || this.done) {
      speechManager.speak(this.words[i].say, btn, true);
      return;
    }
    if (i > this.reached) {
      // in order: the marked word first
      const now = this.words[this.reached].text;
      this.setHint(`Читай по порядку — спершу «${now}».`, `Спершу ${now}.`);
      speechManager.speak(`Спершу ${now}.`, null, true);
      this.shake(this.buttons[this.reached]);
      return;
    }
    this.reached = i + 1;
    if (this.reached === this.words.length) {
      this.finish();
      return;
    }
    speechManager.speak(this.words[i].say, btn, true);
    this.mark();
    this.setHint(`«${this.words[i].text}» ✓ Далі — «${this.words[this.reached].text}».`, SENTENCE_TASK_SPEECH);
    if (document.activeElement === btn) this.buttons[this.reached].focus();
  }

  finish() {
    const { text, picture } = this.item;
    this.done = true;
    this.mark();
    showPicture(this.pictureEl, picture);
    this.pictureEl.hidden = !picture;
    ReadingProgress.readSentence();
    if (typeof this.onRead === 'function') this.onRead();
    const last = this.index === this.round.length - 1;
    if (last) this.onRoundDone?.();
    const n = this.round.length;
    const said = picture ? `${text} ${picture}` : text; // an own sentence may have no picture
    const shown = last ? `${said} Молодець — прочитано ${n} ${pluralUk(n, ['речення', 'речення', 'речень'])} ⭐` : `${said} Правильно ⭐`;

    // the last word is said too, like every other one, and only then the whole sentence
    const word = `${this.words[this.words.length - 1].say}.`;
    const speech = last ? `${word} ${text} Молодець!` : `${word} ${text}`;
    this.setHint(shown, text, true);
    speechManager.speak(speech, null, true);
    this.nextBtn.classList.add('ready');
  }

  goNext() {
    if (!this.done) {
      this.setHint('Спершу прочитай усе речення — до останнього слова.', 'Спершу прочитай.');
      speechManager.speak('Спершу прочитай.', null, true);
      if (this.buttons[this.reached]) this.shake(this.buttons[this.reached]);
      return;
    }
    if (this.index < this.round.length - 1) {
      this.index += 1;
      this.newSentence();
    } else {
      // the round is over: in a lesson, its next step (app.js); else a new round
      if (this.onRoundEnd?.()) return;
      this.newRound();
    }
  }

  shake(el) {
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
  }

  setHint(text, speech = text, success = false) {
    this.hintTextEl.textContent = text;
    this.speechText = speech;
    this.hintEl.classList.toggle('success-banner', success);
  }
}
