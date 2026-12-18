import { speechManager } from '../audio/speech.js';
import {
  TWISTERS, TWISTER_LETTERS, lineSpeech, markLetter, nextTwister, openRhymeOf, rhymesOf, wholeSpeech,
} from '../data/tongue-twisters.js';
import { TongueProgress } from '../state/tongue-progress.js';
import { showPicture } from '../ui/picture.js';

/** A little slower than usual: the child is to say it after the voice. */
export const TONGUE_RATE = 0.82;

/**
 * Чистомовки («Повторюй за мною»): the voice says a line, then the child says it aloud and taps «✅ Повторив»;
 * the next line is said on its own. After the last line — the whole rhyme together, and it is counted.
 * The sound of the rhyme is marked in its lines; tapping a line says it again. Each letter has a few rhymes: the
 * letter chips choose the sound, the number buttons — the rhyme of it.
 */
export class TongueTrainer {
  constructor() {
    this.chipsEl = document.getElementById('tw-chips');
    this.rhymesEl = document.getElementById('tw-rhymes');
    this.pictureEl = document.getElementById('tw-picture');
    this.titleEl = document.getElementById('tw-title');
    this.linesEl = document.getElementById('tw-lines');
    this.hintEl = document.getElementById('hint-tw');
    this.hintTextEl = document.getElementById('hint-text-tw');
    this.listenBtn = document.getElementById('btn-tw-listen');
    this.repeatBtn = document.getElementById('btn-tw-repeated');
    this.nextBtn = document.getElementById('btn-next-tw');
    this.twister = null;
    /** Called with the letter and the number of the rhyme to open (no number: the letter's first one not done). */
    this.onOpen = null;

    this.listenBtn.addEventListener('click', () => this.listen(this.listenBtn));
    this.repeatBtn.addEventListener('click', () => this.repeated());
    this.nextBtn.addEventListener('click', () => {
      // in a lesson, a rhyme said leads to the lesson's next step (app.js)
      if (this.finished && this.onRoundEnd?.()) return;
      // all said: simply the one after it
      const next = nextTwister(this.twister.id, (id) => TongueProgress.isDone(id))
        || TWISTERS[(TWISTERS.indexOf(this.twister) + 1) % TWISTERS.length];
      this.onOpen?.(next.letter, next.n);
    });
    this.renderChips();
  }

  renderChips() {
    this.chipsEl.innerHTML = '';
    for (const letter of TWISTER_LETTERS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tw-chip';
      b.dataset.letter = letter;
      b.textContent = `${letter}${letter.toLowerCase()}`;
      b.addEventListener('click', () => { if (letter !== this.twister?.letter) this.onOpen?.(letter); });
      this.chipsEl.appendChild(b);
    }
    this.syncChips();
  }

  syncChips() {
    this.chipsEl.querySelectorAll('.tw-chip').forEach((b) => {
      const all = rhymesOf(b.dataset.letter);
      const said = all.filter((t) => TongueProgress.isDone(t.id)).length;
      b.classList.toggle('done', said === all.length);
      b.classList.toggle('some', said > 0 && said < all.length);
      b.setAttribute('aria-pressed', String(b.dataset.letter === this.twister?.letter));
      // «Мм: …» — what the chip shows comes first (Label in Name)
      const ch = b.dataset.letter;
      b.setAttribute('aria-label', `${ch}${ch.toLowerCase()}: чистомовки на ${ch}${said ? `, повторено ${said} з ${all.length}` : ''}`);
    });
    this.rhymesEl.querySelectorAll('.tw-rhyme').forEach((b) => {
      const done = TongueProgress.isDone(b.dataset.id);
      b.classList.toggle('done', done);
      b.setAttribute('aria-pressed', String(b.dataset.id === this.twister?.id));
      b.setAttribute('aria-label', `Чистомовка ${b.textContent} з ${this.twister.count}${done ? ', повторено' : ''}`);
    });
  }

  /** The number buttons of the letter's rhymes. */
  renderRhymes() {
    const { letter } = this.twister;
    this.rhymesEl.innerHTML = '';
    this.rhymesEl.setAttribute('aria-label', `Чистомовки на ${letter}`);
    for (const t of rhymesOf(letter)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tw-rhyme';
      b.dataset.id = t.id;
      b.textContent = String(t.n);
      b.addEventListener('click', () => { if (t.id !== this.twister.id) this.onOpen?.(t.letter, t.n); });
      this.rhymesEl.appendChild(b);
    }
  }

  /**
   * Opens a rhyme: by its id («М3»), or a letter's first one not done yet («М»), or — with neither — the first one
   * not done at all. Returns the id of the rhyme opened.
   */
  open(key) {
    speechManager.stop();
    const isDone = (id) => TongueProgress.isDone(id);
    const k = String(key || '').toUpperCase();
    this.twister = TWISTERS.find((t) => t.id === k) || openRhymeOf(k.replace(/\d+$/, ''), isDone) || nextTwister(null, isDone) || TWISTERS[0];
    this.step = 0; // the line to say; lines.length — the whole rhyme; lines.length + 1 — done
    const t = this.twister;
    showPicture(this.pictureEl, t.picture);
    this.titleEl.textContent = `${t.letter}${t.letter.toLowerCase()}`;
    this.linesEl.innerHTML = '';
    t.lines.forEach((line) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tw-line';
      b.setAttribute('aria-label', `${line} Послухати`);
      for (const part of markLetter(line, t.letter)) {
        if (part.mark) {
          const m = document.createElement('b');
          m.className = 'tw-mark';
          m.textContent = part.text;
          b.appendChild(m);
        } else b.appendChild(document.createTextNode(part.text));
      }
      b.addEventListener('click', () => speechManager.speak(lineSpeech(line), b, false, { rate: TONGUE_RATE }));
      li.appendChild(b);
      this.linesEl.appendChild(li);
    });
    this.lineEls = [...this.linesEl.querySelectorAll('.tw-line')];
    this.renderRhymes();
    this.syncChips();
    this.render();
    return this.twister.id;
  }

  get whole() { return this.step === this.twister.lines.length; }

  get finished() { return this.step > this.twister.lines.length; }

  render() {
    const all = this.whole || this.finished;
    this.lineEls.forEach((el, i) => {
      el.dataset.state = all ? 'all' : i < this.step ? 'done' : i === this.step ? 'active' : 'later';
    });
    this.repeatBtn.classList.remove('ready');
    this.repeatBtn.hidden = this.finished;
    this.listenBtn.querySelector('span').textContent = this.whole || this.finished ? '🔊 Усю' : '🔊 Послухай';
    this.nextBtn.classList.toggle('ready', this.finished);
    if (this.finished) {
      this.setHint('Чудово! Чистомовку повторено ⭐', 'Чудово! Чистомовку повторено.', true);
    } else if (this.whole) {
      this.setHint('А тепер — усю чистомовку разом! Послухай і повтори.', 'А тепер — усю чистомовку разом!');
    } else if (this.step === 0) {
      this.setHint('Послухай рядок і повтори його вголос.', 'Послухай і повтори.');
    } else {
      this.setHint('Молодець! Слухай далі.', 'Молодець!');
    }
  }

  /** What is said now: the line, or the whole rhyme. */
  current() {
    return this.whole || this.finished ? wholeSpeech(this.twister) : lineSpeech(this.twister.lines[this.step]);
  }

  /** The voice says it; then it is the child's turn. */
  listen(trigger = null) {
    // (a speech stopped or replaced by another one never ends here)
    speechManager.speak(this.current(), trigger, !trigger, {
      rate: TONGUE_RATE,
      onEnd: () => {
        if (this.finished) return;
        this.setHint('Тепер ти! Повтори вголос 🗣', 'Тепер ти! Повтори вголос.');
        this.repeatBtn.classList.add('ready');
      },
    });
  }

  /** On opening the screen: the first line (or what is next). */
  ask() {
    if (!this.finished) this.listen();
  }

  /** The child said it: the next line, or the whole rhyme, or done. */
  repeated() {
    if (this.finished) return;
    this.step += 1;
    if (this.finished) {
      TongueProgress.finish(this.twister.id);
      this.onRoundDone?.();
      this.syncChips();
      this.render();
      speechManager.speak(this.speechText, null, true);
      return;
    }
    this.render();
    this.listen();
  }

  stop() { speechManager.stop(); }

  setHint(text, speech = text, success = false) {
    this.hintTextEl.textContent = text;
    this.speechText = speech;
    this.hintEl.classList.toggle('success-banner', success);
  }
}
