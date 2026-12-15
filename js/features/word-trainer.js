import { speechManager } from '../audio/speech.js';
import { letterType } from '../data/alphabet.js';
import { APOSTROPHE } from '../data/apostrophe.js';
import { normalizeTrainingWord, parseWordList } from '../data/words.js';
import { readingRouteFor } from '../data/own-reading.js';
import { TRACE_COLORS, TracingSession, starsText } from './tracing.js';
import { buildWordItems, mergeContinuousStrokes } from '../geometry/joins.js';
import { pointsToPathD } from '../render/path.js';
import { createSvgElement, renderCalligraphyGrid } from '../render/svg.js';
import { LessonStore, wordListFor } from '../state/lessons.js';
import { setButtonLabel } from '../ui/dom.js';

/**
 * "Words" step: syllables and words with joined letters
 */
export class WordTrainer {
  constructor(letterKey) {
    this.svg = document.getElementById('svg-stage-4');
    this.wrapper = this.svg.closest('.canvas-wrapper');
    this.headingEl = document.getElementById('heading-stage-4');
    this.printEl = document.getElementById('word-print');
    this.readBtn = document.getElementById('btn-read-word');
    this.pickerEl = document.getElementById('word-picker');
    this.watchWorkBar();
    this.hintEl = document.getElementById('hint-stage-4');
    this.hintTextEl = document.getElementById('hint-text-4');
    this.speakBtn = document.getElementById('btn-speak-4');
    this.restartBtn = document.getElementById('btn-restart-4');
    this.demoBtn = document.getElementById('btn-demo-4');
    this.joinToggle = document.getElementById('btn-join-toggle');
    this.mode = 'watch';
    // Guided order for every word, as on the letter steps: watch to the end → trace → next.
    // watched: the animation of this word has finished; traced: the word has been traced.
    this.watched = false;
    this.traced = false;
    this.modeBtns = Array.from(document.querySelectorAll('.mode-btn[data-stage="4"]'));
    this.nextLabelEl = document.getElementById('text-next-letter-words');
    this.stageNextLabel = 'Далі';
    this.highlightJoins = true;
    this.rafId = null;
    this.traceSession = null;
    this.currentSpeech = '';

    this.restartBtn.addEventListener('click', () => this.restart());
    this.demoBtn.addEventListener('click', () => { if (this.traceSession) this.traceSession.demo(); });
    const addInput = document.getElementById('word-add-input');
    const addBtn = document.getElementById('word-add-btn');
    const doAdd = () => { if (this.addOwnWords(addInput.value)) addInput.value = ''; };
    addBtn.addEventListener('click', doAdd);
    addInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); doAdd(); } });
    this.speakBtn.addEventListener('click', () => speechManager.speak(this.currentSpeech, this.speakBtn));
    this.joinToggle.addEventListener('click', () => {
      this.highlightJoins = !this.highlightJoins;
      this.joinToggle.setAttribute('aria-pressed', String(this.highlightJoins));
      setButtonLabel(this.joinToggle, this.highlightJoins ? 'Виділяти з’єднання кольором' : 'Усе одним кольором');
      this.restart();
    });
    this.setLetter(letterKey, false);
  }

  setHint(text, speech = null, success = false) {
    this.hintTextEl.textContent = text;
    this.currentSpeech = speech || text;
    this.hintEl.classList.toggle('success-banner', success);
  }

  // On narrow screens a long printed word wraps to its own row under the mode buttons.
  // Report that extra height to CSS so the canvas shrinks by the same amount and
  // "Next" stays where it was instead of sliding below the fold.
  watchWorkBar() {
    const bar = this.printEl && this.printEl.closest('.word-work-bar');
    const panel = bar && bar.closest('.stage-panel');
    if (!bar || !panel || typeof ResizeObserver === 'undefined') return;
    const seg = bar.querySelector('.segmented');
    const update = () => {
      const extra = seg ? Math.max(0, Math.round(bar.offsetHeight - seg.offsetHeight)) : 0;
      panel.style.setProperty('--word-bar-extra', `${extra}px`);
    };
    new ResizeObserver(update).observe(bar);
    update();
  }

  setLetter(letterKey, autoStart = true) {
    this.letterKey = letterKey;
    this.refreshWords(null, autoStart);
  }

  refreshWords(preferWord = null, autoStart = true) {
    this.words = wordListFor(this.letterKey);
    if (!this.words.length) this.words = ['мама'];
    const next = preferWord && this.words.includes(preferWord) ? preferWord : this.words[0];
    this.word = next;
    this.renderPicker();
    this.setWord(next, autoStart);
  }

  renderPicker() {
    this.pickerEl.innerHTML = '';
    const lesson = LessonStore.active();
    const custom = LessonStore.customWords();
    this.words.forEach(w => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'word-chip' + (w === this.word ? ' active' : '');
      b.textContent = w;
      b.dataset.word = w;
      b.addEventListener('click', () => this.setWord(w, true));
      this.pickerEl.appendChild(b);
      if (!lesson && custom.includes(w)) {
        b.classList.add('own');
        const x = document.createElement('span');
        x.className = 'word-chip-remove';
        x.textContent = '×';
        x.setAttribute('role', 'button');
        x.setAttribute('aria-label', `Видалити слово ${w}`);
        x.addEventListener('click', (e) => {
          e.stopPropagation();
          LessonStore.removeCustomWord(w);
          this.refreshWords(null, true);
        });
        b.appendChild(x);
      }
    });
    const note = document.getElementById('word-source-note');
    if (note) note.textContent = lesson && lesson.words && lesson.words.length ? `Слова з уроку «${lesson.name}» (${this.words.length})` : '';
  }

  addOwnWords(raw) {
    const msgEl = document.getElementById('word-add-msg');
    const items = parseWordList(raw);
    const added = [], errors = [], withApostrophe = [];
    items.forEach(item => {
      const r = normalizeTrainingWord(item);
      if (r.ok) { added.push(r.word); if (r.apostropheAdded) withApostrophe.push(r.word); } else errors.push(r.msg);
    });
    if (!added.length) {
      if (msgEl) { msgEl.textContent = errors[0] || 'Введи слово або склад.'; msgEl.classList.remove('ok'); }
      return false;
    }
    const lesson = LessonStore.active();
    if (lesson) {
      lesson.words = Array.from(new Set((lesson.words || []).concat(added)));
      LessonStore.upsert(lesson);
    } else {
      added.slice().reverse().forEach(w => LessonStore.addCustomWord(w));
    }
    if (msgEl) {
      const note = withApostrophe.length ? ` Поставили апостроф: ${withApostrophe.join(', ')}.` : '';
      msgEl.textContent = errors.length ? errors[0] : (lesson ? `Додано до уроку «${lesson.name}».` : 'Додано до твоїх слів.') + note;
      msgEl.classList.toggle('ok', !errors.length);
    }
    this.refreshWords(added[0], true);
    return true;
  }

  stepWord(step) {
    if (!this.words || !this.words.length) return;
    const idx = this.words.indexOf(this.word);
    const next = this.words[(idx + step + this.words.length) % this.words.length];
    this.setWord(next, true);
    return next;
  }

  setWord(word, autoStart = true) {
    this.word = word;
    // a new word always starts with watching how it is written
    this.mode = 'watch';
    this.watched = false;
    this.traced = false;
    this.syncModeButtons();
    this.items = buildWordItems(word);
    this.strokes = mergeContinuousStrokes(this.items);
    this.headingEl.textContent = `Слово «${word}»`;
    // «📖 Прочитай»: the same word in the reading exercise that suits it
    const readHref = readingRouteFor(word);
    this.readBtn.hidden = !readHref;
    if (readHref) {
      this.readBtn.href = readHref;
      this.readBtn.setAttribute('aria-label', `Прочитай «${word}»`);
    }
    if (typeof this.onWordChange === 'function') this.onWordChange(word);
    this.printEl.innerHTML = '';
    [...word].forEach(c => {
      const span = document.createElement('span');
      span.className = c === APOSTROPHE ? 'apostrophe' : `type-${letterType(c)}`;
      span.textContent = c;
      this.printEl.appendChild(span);
    });
    this.pickerEl.querySelectorAll('.word-chip').forEach(c => c.classList.toggle('active', c.dataset.word === word));
    if (autoStart) this.restart();
  }

  setMode(mode) {
    speechManager.stop();
    this.mode = mode;
    this.syncModeButtons();
    if (typeof this.onModeChange === 'function') this.onModeChange(mode);
    this.restart();
  }

  /** «Обведи» opens once the word has been watched to the end (or traced before). */
  isUnlocked(mode) { return mode === 'watch' || this.watched || this.traced; }

  setStageNextLabel(text) {
    this.stageNextLabel = text;
    this.syncModeButtons();
  }

  syncModeButtons() {
    this.modeBtns.forEach((btn) => {
      const locked = !this.isUnlocked(btn.dataset.mode);
      btn.setAttribute('aria-pressed', String(btn.dataset.mode === this.mode));
      btn.classList.toggle('locked', locked);
      if (locked) btn.setAttribute('aria-disabled', 'true'); else btn.removeAttribute('aria-disabled');
    });
    // While watching an untraced word, "Next" leads to tracing; afterwards to the next letter or word
    if (this.nextLabelEl) this.nextLabelEl.textContent = this.mode === 'watch' && !this.traced ? 'Далі: Обведи' : this.stageNextLabel;
  }

  /** A mode button was pressed: a locked «Обведи» explains what to do first. */
  requestMode(mode) {
    if (!this.isUnlocked(mode)) {
      const msg = 'Спочатку подивись, як пишеться слово, до кінця, а тоді — «Обведи».';
      this.setHint(msg, 'Спершу додивись.');
      speechManager.speak('Спершу додивись.', null, true);
      this.modeBtns.find((b) => b.dataset.mode === mode)?.classList.add('shake');
      setTimeout(() => this.modeBtns.forEach((b) => b.classList.remove('shake')), 400);
      return false;
    }
    if (mode !== this.mode) this.setMode(mode);
    return true;
  }

  /** "Next" button: from watching to tracing, then to the next letter or word. */
  goNext() {
    if (this.mode === 'watch' && !this.traced) {
      if (this.watched) this.setMode('trace');
      else {
        const msg = 'Додивись до кінця — тоді підемо далі.';
        this.setHint(msg, 'Спершу додивись.');
        speechManager.speak('Спершу додивись.', null, true);
      }
      return;
    }
    if (typeof this.onNextStage === 'function') this.onNextStage();
  }

  stopLoop() {
    if (this.rafId !== null) { cancelAnimationFrame(this.rafId); this.rafId = null; }
  }

  prepareScene() {
    this.stopLoop();
    if (this.traceSession) { this.traceSession.destroy(); this.traceSession = null; }
    this.svg.innerHTML = '';
    const xs = this.items.flatMap(it => it.pts.map(p => p[0]));
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const W = Math.max(360, maxX - minX + 90);
    const x0 = (minX + maxX) / 2 - W / 2;
    this.svg.setAttribute('viewBox', `${x0.toFixed(1)} 0 ${W.toFixed(1)} 320`);
    this.wrapper.style.aspectRatio = `${W.toFixed(0)} / 320`;
    renderCalligraphyGrid(this.svg, false, x0, W);
  }

  colorFor(kind) {
    return kind === 'join' && this.highlightJoins ? TRACE_COLORS.join : TRACE_COLORS.letter;
  }

  restart() {
    this.prepareScene();
    this.demoBtn.hidden = this.mode !== 'trace';
    if (this.mode === 'trace') this.startTrace();
    else this.startWatch();
  }

  startWatch() {
    const ghost = createSvgElement('g');
    this.items.forEach(it => {
      ghost.appendChild(createSvgElement('path', {
        d: pointsToPathD(it.pts), fill: 'none', stroke: '#e2e8f0', 'stroke-width': 11,
        'stroke-linecap': 'round', 'stroke-linejoin': 'round'
      }));
    });
    this.svg.appendChild(ghost);
    const paths = this.items.map(it => {
      const p = createSvgElement('path', {
        d: pointsToPathD(it.pts), fill: 'none', stroke: this.colorFor(it.kind), 'stroke-width': 11,
        'stroke-linecap': 'round', 'stroke-linejoin': 'round'
      });
      this.svg.appendChild(p);
      const len = Math.max(p.getTotalLength(), 1);
      p.setAttribute('stroke-dasharray', `${len} ${len}`);
      p.setAttribute('stroke-dashoffset', `${len}`);
      return { el: p, len };
    });
    const pen = createSvgElement('circle', { r: 8, fill: '#ea580c', stroke: '#ffffff', 'stroke-width': 2.5, opacity: 0 });
    this.svg.appendChild(pen);

    // schedule: continuous lines are drawn without a pause, as in a copybook
    const schedule = [];
    let t = 400;
    this.items.forEach((it, i) => {
      const prev = this.items[i - 1];
      const continuous = prev && Math.hypot(prev.pts[prev.pts.length - 1][0] - it.pts[0][0], prev.pts[prev.pts.length - 1][1] - it.pts[0][1]) < 2;
      t += i === 0 ? 0 : (continuous ? 0 : 380);
      const dur = paths[i].len < 3 ? 220 : Math.min(2600, Math.max(260, paths[i].len * 3.4));
      schedule.push({ start: t, dur });
      t += dur;
    });
    const total = t + 300;
    this.setHint('Дивись, як букви з’єднуються в слові. Оранжеві лінії — це з’єднання.', 'Дивись, як букви з’єднуються в слові. Оранжеві лінії — це з’єднання між буквами.');
    const t0 = performance.now();
    const frame = (now) => {
      const el = now - t0;
      paths.forEach((p, i) => {
        const s = schedule[i];
        const k = Math.min(1, Math.max(0, (el - s.start) / s.dur));
        p.el.setAttribute('stroke-dashoffset', (p.len * (1 - k)).toFixed(2));
        if (k > 0 && k < 1) {
          const pt = p.el.getPointAtLength(p.len * k);
          pen.setAttribute('cx', pt.x.toFixed(1));
          pen.setAttribute('cy', pt.y.toFixed(1));
          pen.setAttribute('opacity', 1);
        }
      });
      if (el < total) {
        this.rafId = requestAnimationFrame(frame);
      } else {
        this.rafId = null;
        pen.setAttribute('opacity', 0);
        this.setHint(`Ось так пишемо слово «${this.word}». Тепер спробуй обвести!`, `Ось так пишемо слово ${this.word}. Тепер спробуй обвести!`, true);
        this.watched = true;
        this.syncModeButtons();
        if (typeof this.onWatched === 'function') this.onWatched();
      }
    };
    this.rafId = requestAnimationFrame(frame);
  }

  startTrace() {
    const strokes = this.strokes.map(st => ({
      pts: st.pts,
      parts: st.parts.map(p => ({ pts: p.pts, kind: this.highlightJoins ? p.kind : (p.kind === 'join' ? 'letter' : p.kind) }))
    }));
    const describe = (st) => {
      if (st.kind === 'join') return `Проведи коротку лінію з’єднання до букви «${st.ch}».`;
      if (st.kind === 'dot') return `Тепер постав крапку над буквою «${st.ch}».`;
      if (st.ch === APOSTROPHE) return 'Тепер постав апостроф — коротку рисочку вгорі між буквами.';
      const joinIn = st.parts[0].kind === 'join';
      const step = st.stepsInLetter > 1 ? ` — рух ${st.stepInLetter} з ${st.stepsInLetter}` : '';
      const tail = st.exitTo ? ` і лінію з’єднання до «${st.exitTo}»` : '';
      return joinIn ? `Пишемо з’єднання і букву «${st.ch}»${step}${tail}.` : `Пишемо букву «${st.ch}»${step}${tail}.`;
    };
    this.setHint(`Обведи слово по буквах. ${describe(this.strokes[0])} Почни від червоної крапки.`);
    this.traceSession = new TracingSession(this.svg, strokes, {
      onStrokeStart: (i) => {
        if (i > 0) this.setHint(`Добре! ${describe(this.strokes[i])}`);
      },
      onFail: (msg) => { this.setHint(msg); speechManager.speak(msg, null, true); },
      onPartial: (msg) => this.setHint(msg),
      onFinish: (stars) => {
        const text = `Чудово! Ти написав слово «${this.word}»! ${starsText(stars)}`;
        this.setHint(text, `Чудово! ${this.word}!`, true);
        speechManager.speak(`Чудово! ${this.word}!`, null, true);
        this.traced = true;
        this.syncModeButtons();
        if (typeof this.onFinished === 'function') this.onFinished();
      }
    });
  }
}

