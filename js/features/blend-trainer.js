import { SlideSound } from '../audio/slide-sound.js';
import { speechManager } from '../audio/speech.js';
import {
  BLEND_TASK_SPEECH, ROUND_SIZE, blendTask, isOwnSource, letterFill, makeBlendRound, minSlideMs, partAt, roundSounds, roundStartingWith, stretchOf,
} from '../data/reading.js';
import { ReadingProgress } from '../state/reading-progress.js';
import { ReadingBag } from '../state/reading-bag.js';
import { pluralUk } from '../utils/plural.js';

/** The colour of a letter, as in the sound schemes of a primer: a vowel red, a consonant blue, a soft one green. */
const letterClass = (p) => (p.vowel ? 'is-vowel' : p.soft ? 'is-consonant is-soft' : 'is-consonant');

/** A finger may not jump ahead of the slider more than this part of the path. */
const MAX_JUMP = 0.25;
/** Where a slide may start: no further than this from the slider. */
const GRAB_ZONE = 0.18;
/** The slide counts as read from this point of the path. */
const DONE_AT = 0.97;
const KEY_STEP = 0.1;
/** The thumb's size (px), the same as in CSS. */
const THUMB = 56;

/**
 * Reading, stage 1 — blending: a syllable («ма», «ам» or «мак») and a path under it. The child slides a finger
 * along the path in one go and stretches the sound aloud; the letters fill with colour as the finger passes them
 * («ммм» first, then «ааа»). At the end the voice says the syllable, so the child can compare. A slide that stops
 * halfway or is too fast to stretch the sound starts again. A round is ROUND_SIZE syllables, shown in a row
 * (read ✓, the one now, those to come); a kind (BLEND_KINDS) makes the round of one kind of syllables.
 * Recorded sounds go with the finger: «ммм» while it is under «м», then «ааа» (see audio/slide-sound.js).
 */
export class BlendTrainer {
  constructor({ rnd = Math.random, now = () => performance.now() } = {}) {
    this.sylEl = document.getElementById('blend-syl');
    this.stretchEl = document.getElementById('blend-stretch');
    this.trackEl = document.getElementById('blend-track');
    this.fillEl = document.getElementById('blend-fill');
    this.thumbEl = document.getElementById('blend-thumb');
    this.countEl = document.getElementById('blend-count');
    this.roundEl = document.getElementById('blend-round');
    this.hintEl = document.getElementById('hint-reading');
    this.hintTextEl = document.getElementById('hint-text-reading');
    this.speakBtn = document.getElementById('btn-speak-reading');
    this.nextBtn = document.getElementById('btn-next-reading');
    this.rnd = rnd;
    this.pick = ReadingBag.picker('blend', (it) => it.text, rnd); // all of them come out before any comes back
    this.now = now;
    this.letters = [];
    this.round = [];
    this.index = 0;
    this.progress = 0;
    this.dragging = null;
    this.speechText = BLEND_TASK_SPEECH;
    this.onRead = null; // app.js updates the count on the home screen
    this.sound = new SlideSound({ target: this.trackEl, enabled: () => speechManager.isEnabled });
    // iPhone allows sound after a real tap or click («📖 Читати», a tab, «Далі»): unlock the sounds on the first one
    const unlock = () => this.sound.unlock();
    document.addEventListener('click', unlock, true);
    document.addEventListener('touchend', unlock, { capture: true, passive: true });

    this.trackEl.addEventListener('pointerdown', (e) => this.pointerDown(e));
    this.trackEl.addEventListener('pointermove', (e) => this.pointerMove(e));
    this.trackEl.addEventListener('pointerup', () => this.pointerUp());
    this.trackEl.addEventListener('pointercancel', () => this.pointerUp());
    this.trackEl.addEventListener('keydown', (e) => this.keyDown(e));
    this.nextBtn.addEventListener('click', () => this.goNext());
    this.speakBtn.addEventListener('click', () => speechManager.speak(this.speechText, this.speakBtn));
  }

  get syllable() { return this.round[this.index]; }

  /**
   * Letters to read with, or the parent's own lists ({ own: true, … }), and the kind of syllables (see BLEND_KINDS);
   * a new round starts when they change.
   */
  setLetters(letters, kind = 'mix') {
    const key = JSON.stringify([letters, kind]);
    if (key === this.lettersKey && this.round.length) return;
    this.lettersKey = key;
    this.letters = Array.isArray(letters) ? [...letters] : letters;
    this.kind = kind;
    this.newRound();
  }

  /** The round starts with this syllable (just added on the screen, «✏️ Свої»), when the own lists have it. */
  startWith(key) {
    const keyOf = (s) => s.text;
    const item = isOwnSource(this.letters) && (this.letters.syllables || []).find((it) => keyOf(it) === key);
    if (!item) return;
    this.onRoundStart?.(); // a «Що далі?» on the screen goes
    this.round = roundStartingWith(this.round, item, keyOf);
    this.sound.prepare(roundSounds(this.round));
    this.index = 0;
    this.newSyllable();
  }

  newRound() {
    this.onRoundStart?.(); // app.js: the «Що далі?» of the round before goes
    const last = this.round[this.round.length - 1];
    this.round = makeBlendRound(this.letters, this.rnd, last && last.text, this.pick, this.kind);
    // load the sounds of the whole round now: they are ready when the child gets to them
    this.sound.prepare(roundSounds(this.round));
    this.index = 0;
    this.newSyllable();
  }

  newSyllable() {
    this.done = false;
    this.dragging = null;
    this.render();
  }

  render() {
    const s = this.syllable;
    this.sylEl.innerHTML = '';
    this.letterEls = s.parts.map((p) => {
      const span = document.createElement('span');
      span.className = `blend-letter ${letterClass(p)}`;
      span.setAttribute('aria-hidden', 'true');
      // a magnet: the tile fills with colour under the finger, the letter on it turns white
      const ch = document.createElement('span');
      ch.className = 'blend-letter-ch';
      ch.textContent = p.ch;
      span.appendChild(ch);
      this.sylEl.appendChild(span);
      return span;
    });
    this.sylEl.classList.toggle('three', s.parts.length > 2);
    this.sylEl.setAttribute('aria-label', `Склад ${s.text}`);
    this.sylEl.classList.remove('read');
    this.stretchEl.innerHTML = '';
    s.parts.forEach((p) => {
      for (let i = 0; i < p.units; i++) {
        const span = document.createElement('span');
        span.textContent = p.ch;
        span.className = letterClass(p);
        this.stretchEl.appendChild(span);
      }
    });
    this.countEl.textContent = `${this.index + 1} / ${this.round.length}`;
    this.renderRound();
    this.sound.stop();
    this.setHint(blendTask(s), BLEND_TASK_SPEECH);
    this.nextBtn.classList.remove('ready');
    this.setProgress(0);
  }

  /** The syllables of the round in a row: read (✓), the one to read now, and those still to come. */
  renderRound() {
    this.roundEl.innerHTML = '';
    this.round.forEach((s, i) => {
      const li = document.createElement('li');
      const state = i < this.index || (i === this.index && this.done) ? 'read' : i === this.index ? 'now' : 'later';
      li.className = `blend-round-item ${state}`;
      li.textContent = s.text;
      const say = { read: 'прочитано', now: 'читаємо зараз', later: 'попереду' }[state];
      li.setAttribute('aria-label', `${s.text} — ${say}`);
      if (state === 'now') li.setAttribute('aria-current', 'step');
      this.roundEl.append(li);
    });
  }

  /** Moves the slider and fills the letters (0…1). */
  setProgress(p) {
    this.progress = Math.min(1, Math.max(0, p));
    const s = this.syllable;
    letterFill(s, this.progress).forEach((f, i) => this.letterEls[i].style.setProperty('--fill', `${Math.round(f * 100)}%`));
    // the thumb's centre runs from THUMB/2 to (width − THUMB/2), so it never sticks out of the path
    const at = `${this.progress.toFixed(3)} * (100% - ${THUMB}px)`;
    this.thumbEl.style.left = `calc(${at})`;
    this.fillEl.style.width = `calc(${at} + ${THUMB / 2}px)`;
    const chars = [...this.stretchEl.children];
    chars.forEach((el, i) => el.classList.toggle('lit', this.progress > i / chars.length));
    const value = Math.round(this.progress * 100);
    this.trackEl.setAttribute('aria-valuenow', String(value));
    this.trackEl.setAttribute('aria-valuetext', value >= 100 ? `Прочитано: ${s.text}` : `${value}%`);
  }

  ask() {
    if (!this.done) speechManager.speak(BLEND_TASK_SPEECH, null, true);
  }

  positionOf(e) {
    const r = this.trackEl.getBoundingClientRect();
    return (e.clientX - r.left - THUMB / 2) / (r.width - THUMB);
  }

  pointerDown(e) {
    if (this.done) return;
    const pos = this.positionOf(e);
    // a slide starts at the slider: a tap further along the path does not read the syllable
    if (pos > this.progress + GRAB_ZONE) {
      this.nudge('Веди від пальчика 👆 зліва — без перерви до кінця.', 'Веди від початку.');
      return;
    }
    e.preventDefault();
    // the recorded sounds go with the finger: the voice must not talk over them
    speechManager.stop();
    this.sound.resume();
    try { this.trackEl.setPointerCapture(e.pointerId); } catch (err) { /* synthetic events */ }
    this.dragging = { start: this.now(), keyboard: false };
    this.trackEl.classList.add('dragging');
  }

  pointerMove(e) {
    if (!this.dragging || this.dragging.keyboard || this.done) return;
    const pos = this.positionOf(e);
    if (pos <= this.progress || pos - this.progress > MAX_JUMP) return;
    this.setProgress(pos);
    if (this.progress >= DONE_AT) {
      this.finish();
      return;
    }
    // the sound of the letter the finger is under
    this.sound.play(this.syllable.parts[partAt(this.syllable, this.progress)].sound);
  }

  /** Stops the recorded sound (leaving the screen); nothing waits to be said. */
  stopSound() {
    this.sound.stop();
    this.sound.cancelWaiting();
  }

  /** Says a short phrase once the recorded sound is quiet: on iPhone the voice is silent while it plays. */
  say(text) {
    this.sound.afterQuiet(() => speechManager.speak(text, null, true));
  }

  pointerUp() {
    if (!this.dragging || this.dragging.keyboard) return;
    this.trackEl.classList.remove('dragging');
    this.dragging = null;
    this.sound.stop();
    if (this.done) return;
    if (this.progress > 0.05) this.restart('Не зупиняйся — веди до кінця без перерви.', 'Не зупиняйся.');
  }

  keyDown(e) {
    if (this.done) return;
    if (!['ArrowRight', 'ArrowUp', 'End'].includes(e.key)) return;
    e.preventDefault();
    if (!this.dragging) this.dragging = { start: this.now(), keyboard: true };
    this.setProgress(e.key === 'End' ? 1 : this.progress + KEY_STEP);
    if (this.progress >= DONE_AT) this.finish();
  }

  finish() {
    const tooFast = !this.dragging.keyboard && this.now() - this.dragging.start < minSlideMs(this.syllable);
    this.trackEl.classList.remove('dragging');
    if (tooFast) {
      this.sound.stop();
      const s = this.syllable;
      this.dragging = null;
      this.restart(`Повільніше — щоб устигнути протягнути «${stretchOf(s)}».`, 'Повільніше.');
      return;
    }
    const byFinger = !this.dragging.keyboard;
    this.dragging = null;
    this.done = true;
    // the last letter is heard even if the finger jumped over it; what still waits plays to the end
    if (byFinger) this.sound.play(this.syllable.parts[this.syllable.parts.length - 1].sound);
    this.sound.release();
    this.setProgress(1);
    ReadingProgress.readSyllable();
    if (typeof this.onRead === 'function') this.onRead();
    const s = this.syllable;
    this.renderRound();
    this.sylEl.classList.add('read');
    const last = this.index === this.round.length - 1;
    if (last) this.onRoundDone?.();
    const text = last ? `«${s.text}»! Молодець — прочитано ${this.round.length} ${pluralUk(this.round.length, ['склад', 'склади', 'складів'])} ⭐` : `«${s.text}»! Правильно ⭐`;
    const speech = last ? `${s.text}. Молодець!` : s.text;
    this.setHint(text, s.text, true);
    this.say(speech);
    this.nextBtn.classList.add('ready');
  }

  /** The slide did not count: the slider goes back to the start with a hint. */
  restart(text, speech) {
    this.setProgress(0);
    this.nudge(text, speech);
  }

  nudge(text, speech) {
    this.setHint(text, speech);
    this.say(speech);
    this.trackEl.classList.remove('shake');
    void this.trackEl.offsetWidth;
    this.trackEl.classList.add('shake');
  }

  goNext() {
    if (!this.done) {
      this.nudge('Спершу проведи пальцем під складом і прочитай його.', 'Спершу прочитай.');
      return;
    }
    if (this.index < this.round.length - 1) {
      this.index += 1;
      this.newSyllable();
    } else {
      // the round is over: in a lesson, its next step (app.js); else a new round
      if (this.onRoundEnd?.()) return;
      this.newRound();
    }
    // the task is said once, when the screen opens: said before every syllable it would cut off the last one
  }

  setHint(text, speech = text, success = false) {
    this.hintTextEl.textContent = text;
    this.speechText = speech;
    this.hintEl.classList.toggle('success-banner', success);
  }
}
