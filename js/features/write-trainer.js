import { speechManager } from '../audio/speech.js';
import { GRID_CONFIG } from '../config/grid.js';
import { RAW_LETTERS_SHAPES } from '../data/letters.js';
import {
  makeItemTasks, makeLessonTasks, makeOwnTasks, makeTasks, wrLessonDone, parseWriteWords, shown, wrCase, wrFeedback, wrItemFeedback, wrItemQuestion, wrItemRight, wrItemsDone, wrKind, wrLine,
  wrOrder, wrQuestion, wrRight, wrRoundDone, wrShow,
} from '../data/write.js';
import { distanceTo, recognize, setOwnTemplates, untraced } from '../recognize/printed.js';
import { segmentLine } from '../recognize/segment.js';
import { pointsToPathD } from '../render/path.js';
import { createSvgElement } from '../render/svg.js';
import { Confusions } from '../state/confusions.js';
import { WriteProgress } from '../state/write-progress.js';
import { WriteSamples } from '../state/write-samples.js';

/** After a task written well the next one comes after this pause. */
export const WR_NEXT_DELAY = 1600;
const INK = '#1e3a8a';
const INK_RIGHT = '#15803d';
const MODEL = '#94a3b8';
/** A finger that moves less than this (in sheet units) between two points adds no point. */
const MIN_STEP = 1.5;
/** A cell of a syllable or a word, in sheet units (a small printed letter is at most 90 wide). */
export const CELL = 120;
/** The rows of the sheet a syllable or a word needs: from above the top line to below the bottom one. */
const ROWS = { y: 45, h: 255 };

/** Strokes moved by dx (sheet units). */
const shifted = (strokes, dx) => strokes.map((s) => s.map(([x, y]) => [x + dx, y]));
/** Strokes moved so that their middle is the middle of the letter canvas (a letter found on a free line). */
const centered = (strokes) => {
  const xs = strokes.flat().map((p) => p[0]);
  return xs.length ? shifted(strokes, GRID_CONFIG.width / 2 - (Math.min(...xs) + Math.max(...xs)) / 2) : strokes;
};
/** «Рядок»: letters closer than this (sheet units) have run together. */
const CROWDED = 3;

/**
 * «Письмо»: a printed letter, a syllable or a word is shown and said; the child writes it with a finger on a clean
 * lined sheet (a syllable or a word letter by letter, a cell for each) and presses «Готово». The recognizer checks
 * every letter: all well → the ink turns green and the next task comes; not yet → what is wrong (never how a letter
 * goes), the cells not right are marked and cleared for a new try; after WR_MODEL_AFTER mistakes the model shows
 * faintly in them. «На слух»: the task is only said; the child recalls how it looks, and «💡 Підказка» shows it.
 */
export class WriteTrainer {
  constructor({ rnd = Math.random, caseMode, order, show, kind, line, learned = () => [], sampling = () => false, strict = () => false,
    ownWords = () => [], saveOwnWords = () => {}, sounds = () => [] } = {}) {
    this.svg = document.getElementById('svg-write');
    this.targetEl = document.getElementById('wr-target');
    this.countEl = document.getElementById('wr-count');
    this.hintEl = document.getElementById('hint-wr');
    this.hintTextEl = document.getElementById('hint-text-wr');
    this.speakBtn = document.getElementById('btn-speak-wr');
    this.doneBtn = document.getElementById('btn-done-wr');
    this.undoBtn = document.getElementById('btn-undo-wr');
    this.clearBtn = document.getElementById('btn-clear-wr');
    this.nextBtn = document.getElementById('btn-next-wr');
    this.peekBtn = document.getElementById('btn-peek-wr');
    this.letterModes = document.getElementById('wr-letter-modes');
    this.verdictRow = document.getElementById('wr-verdict');
    this.rightBtn = document.getElementById('btn-wr-right');
    this.wrongBtn = document.getElementById('btn-wr-wrong');
    this.sampling = sampling;
    this.strict = strict;
    this.ownWords = ownWords;
    /** The child's hard sounds («Вимова»): favoured in the rounds of syllables and words. */
    this.sounds = sounds;
    this.saveOwnWords = saveOwnWords;
    this.ownPanel = document.getElementById('wr-own');
    this.panel = document.getElementById('panel-write');
    this.lessonTasks = null;
    /** A lesson step: the round is over (onRoundDone), «Далі» pressed after it (onRoundEnd → true: handled). */
    this.onRoundDone = null;
    this.onRoundEnd = null;
    this.ownInput = document.getElementById('wr-own-input');
    this.ownStatus = document.getElementById('wr-own-status');
    this.ownCount = document.getElementById('wr-own-count');
    this.ownLoaded = false;
    this.last = null;
    this.kindBtns = [...document.querySelectorAll('[data-wr-kind]')];
    this.showBtns = [...document.querySelectorAll('[data-wr-show]')];
    this.caseBtns = [...document.querySelectorAll('[data-wr-case]')];
    this.orderBtns = [...document.querySelectorAll('[data-wr-order]')];
    this.rnd = rnd;
    this.learned = learned;
    this.caseMode = wrCase(caseMode);
    this.order = wrOrder(order);
    this.show = wrShow(show);
    this.kind = wrKind(kind);
    this.line = wrLine(line);
    this.lineBtns = [...document.querySelectorAll('[data-wr-line]')];
    this.lineModes = document.getElementById('wr-line-modes');
    /** «Рядок»: the letters found in the last check, [{ strokes, x0, x1 }] (null: not split). */
    this.found = null;
    this.tasks = null;
    this.strokes = [];
    this.pen = null;
    this.timers = new Set();
    this.speechText = '';
    /** Called with { kind, caseMode, order, show } when the child changes them. */
    this.onMode = null;

    // the loudspeaker by the task says it again (by ear it is all the child has)
    this.speakBtn.addEventListener('click', () => speechManager.speak(this.roundOver ? this.speechText : this.taskSpeech(), this.speakBtn));
    this.doneBtn.addEventListener('click', () => this.check());
    this.undoBtn.addEventListener('click', () => { this.strokes.pop(); this.afterInk(); });
    this.clearBtn.addEventListener('click', () => { this.strokes = []; this.marks.innerHTML = ''; this.afterInk(); });
    this.nextBtn.addEventListener('click', () => {
      if (!this.roundOver) return;
      // a lesson step: «Далі» leads on in the lesson
      if (this.onRoundEnd?.()) return;
      this.newRound();
      this.ask();
    });
    this.kindBtns.forEach((b) => b.addEventListener('click', () => {
      const kind = wrKind(b.dataset.wrKind);
      // syllables and words are picked anew on every press
      if (kind === 'letters' && this.kind === 'letters') return;
      this.kind = kind;
      this.changed();
    }));
    this.lineBtns.forEach((b) => b.addEventListener('click', () => {
      const line = wrLine(b.dataset.wrLine);
      if (line === this.line) return;
      this.line = line;
      this.syncButtons();
      this.tell();
      // the same task on the other sheet
      if (!this.tasks || this.roundOver || this.isLetter) return;
      this.strokes = [];
      this.mistakes = 0;
      this.drawSheet();
      this.afterInk();
      this.setHint('', '', false, false);
    }));
    this.caseBtns.forEach((b) => b.addEventListener('click', () => {
      const caseMode = wrCase(b.dataset.wrCase);
      if (caseMode === this.caseMode) return;
      this.caseMode = caseMode;
      this.changed();
    }));
    this.orderBtns.forEach((b) => b.addEventListener('click', () => {
      const order = wrOrder(b.dataset.wrOrder);
      // «🔀» shuffles again on every press
      if (order === 'alpha' && this.order === 'alpha') return;
      this.order = order;
      this.changed();
    }));
    this.showBtns.forEach((b) => b.addEventListener('click', () => {
      const show = wrShow(b.dataset.wrShow);
      if (show === this.show) return;
      this.show = show;
      this.syncButtons();
      this.tell();
      if (!this.tasks || this.roundOver) return;
      // the same task, shown or hidden now
      this.peeked = false;
      this.showTask();
      this.ask();
    }));
    this.peekBtn.addEventListener('click', () => this.peek());
    this.ownPanel.addEventListener('submit', (e) => { e.preventDefault(); this.keepOwnWords(); });
    this.rightBtn.addEventListener('click', () => this.grownUpSays('right'));
    this.wrongBtn.addEventListener('click', () => this.grownUpSays('wrong'));
    this.listen();
    this.syncButtons();
  }

  /** «Зберегти» under «Свої»: the grown-up's words are kept (what does not fit is told), and a round of them starts. */
  keepOwnWords() {
    const { words, skipped } = parseWriteWords(this.ownInput.value);
    this.saveOwnWords(words);
    this.ownInput.value = words.join(' ');
    const lines = [words.length ? `Збережено слів: ${words.length}.` : 'Слів немає — пишемо звичайні слова.'];
    skipped.forEach(({ entry, reason }) => lines.push(`Не додано «${entry}»: ${reason}.`));
    this.ownStatus.textContent = lines.join(' ');
    this.ownStatus.hidden = false;
    this.changed();
  }

  tell() { this.onMode?.({ kind: this.kind, caseMode: this.caseMode, order: this.order, show: this.show, line: this.line }); }

  /** A mode changed: a new round of it. */
  changed() {
    this.syncButtons();
    this.tell();
    this.newRound();
    this.ask();
  }

  /** By ear and not peeked yet: the screen does not tell the task. */
  get hidden() { return this.show === 'ear' && !this.peeked; }

  get isLetter() { return this.task.kind === 'letters'; }

  /** A syllable or a word on a free line: no cells, the letters are found in the ink. */
  get isLine() { return !this.isLetter && this.line === 'line'; }

  /** «💡 Підказка»: by ear, the task is shown; it no longer counts as written from memory. */
  peek() {
    if (!this.hidden || this.roundOver) return;
    this.peeked = true;
    this.showTask();
  }

  syncButtons() {
    this.kindBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.wrKind === this.kind)));
    this.caseBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.wrCase === this.caseMode)));
    this.orderBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.wrOrder === this.order)));
    this.showBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.wrShow === this.show)));
    this.lineBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.wrLine === this.line)));
    // capitals and the order are for letters; syllables and words are written in small letters
    this.letterModes.hidden = this.kind !== 'letters';
    // cells or a free line: for syllables and words
    this.lineModes.hidden = this.kind === 'letters';
    // «Свої»: the grown-up's list, to be written as words
    const own = this.kind === 'own';
    this.ownPanel.hidden = !own;
    if (own) {
      const words = this.ownWords();
      if (document.activeElement !== this.ownInput) this.ownInput.value = words.join(' ');
      this.ownCount.textContent = words.length ? `Слів у списку: ${words.length}` : 'Список порожній';
    } else this.ownStatus.hidden = true;
  }

  /** The width of a cell: the whole sheet for one letter, CELL for the letters of a syllable or a word. */
  get cellW() { return this.isLetter ? GRID_CONFIG.width : CELL; }

  /**
   * The clean sheet: the four lines of a school notebook, no slant (printed letters stand upright); for a syllable
   * or a word a cell for each letter.
   */
  drawSheet() {
    const n = this.task.cells.length;
    const width = this.cellW * n;
    const { y, h } = this.isLetter ? { y: 0, h: GRID_CONFIG.height } : ROWS;
    this.svg.innerHTML = '';
    this.svg.setAttribute('viewBox', `0 ${y} ${width} ${h}`);
    this.svg.dataset.cells = String(n);
    this.svg.dataset.line = String(this.isLine);
    this.found = null;
    this.svg.closest('.canvas-wrapper')?.style.setProperty('--wr-aspect', `${width} / ${h}`);
    this.svg.closest('.canvas-wrapper')?.classList.toggle('wr-cells', !this.isLetter);
    const lines = createSvgElement('g', { class: 'wr-lines', 'aria-hidden': 'true' });
    [
      [GRID_CONFIG.topAscenderY, 'wr-line-top'], [GRID_CONFIG.midLineY, 'wr-line-mid'],
      [GRID_CONFIG.baseLineY, 'wr-line-base'], [GRID_CONFIG.bottomDescenderY, 'wr-line-bottom'],
    ].forEach(([ly, cls]) => lines.appendChild(createSvgElement('line', { x1: 0, x2: width, y1: ly, y2: ly, class: cls })));
    for (let i = 1; i < n && !this.isLine; i++) {
      lines.appendChild(createSvgElement('line', { x1: i * CELL, x2: i * CELL, y1: y, y2: y + h, class: 'wr-cell-line' }));
    }
    this.marks = createSvgElement('g', { class: 'wr-marks', 'pointer-events': 'none' });
    this.modelLayer = createSvgElement('g', { class: 'wr-model', 'pointer-events': 'none' });
    this.inkLayer = createSvgElement('g', { class: 'wr-ink', 'pointer-events': 'none' });
    this.svg.append(this.marks, lines, this.modelLayer, this.inkLayer);
  }

  listen() {
    const svg = this.svg;
    svg.style.touchAction = 'none';
    const point = (e) => {
      const ctm = svg.getScreenCTM();
      if (!ctm) return null;
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
      return [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10];
    };
    svg.addEventListener('pointerdown', (e) => {
      if (this.locked || this.pen !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const p = point(e);
      if (!p) return;
      e.preventDefault();
      this.pen = e.pointerId;
      svg.setPointerCapture?.(e.pointerId);
      svg.classList.add('pen-down');
      this.strokes.push([p]);
      this.drawInk();
    });
    svg.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.pen) return;
      const p = point(e);
      const s = this.strokes[this.strokes.length - 1];
      const last = s[s.length - 1];
      if (!p || Math.hypot(p[0] - last[0], p[1] - last[1]) < MIN_STEP) return;
      s.push(p);
      this.drawInk();
    });
    const up = (e) => {
      if (e.pointerId !== this.pen) return;
      this.pen = null;
      svg.classList.remove('pen-down');
      this.afterInk();
    };
    svg.addEventListener('pointerup', up);
    svg.addEventListener('pointercancel', up);
  }

  /** The cell a stroke is in: by the middle of its box. */
  cellOf(stroke) {
    const xs = stroke.map((p) => p[0]);
    const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
    return Math.max(0, Math.min(this.task.cells.length - 1, Math.floor(mid / this.cellW)));
  }

  /** The strokes of each cell, moved onto the letter canvas (its middle at the canvas middle). */
  cellStrokes() {
    const cells = this.task.cells.map(() => []);
    for (const s of this.strokes) cells[this.cellOf(s)].push(s);
    if (this.isLetter) return cells;
    return cells.map((list, i) => shifted(list, GRID_CONFIG.width / 2 - (i + 0.5) * CELL));
  }

  drawInk(color = INK) {
    this.inkLayer.innerHTML = '';
    for (const s of this.strokes) {
      if (s.length === 1) {
        this.inkLayer.appendChild(createSvgElement('circle', { cx: s[0][0], cy: s[0][1], r: 5, fill: color }));
      } else {
        this.inkLayer.appendChild(createSvgElement('path', {
          d: pointsToPathD(s), fill: 'none', stroke: color, 'stroke-width': 9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
        }));
      }
    }
  }

  /** The ink changed: the buttons that need ink follow it. */
  afterInk() {
    this.drawInk();
    const has = this.strokes.length > 0;
    this.doneBtn.disabled = !has || this.locked;
    this.undoBtn.disabled = !has || this.locked;
    this.clearBtn.disabled = !has || this.locked;
    this.doneBtn.classList.toggle('ready', has && !this.locked);
  }

  /**
   * «Рядок»: the ink split into the letters of the task (null: they run into each other, or too few). Each letter is
   * found by how near it is to its own letter; then it is checked as in a cell.
   */
  lineLetters() {
    const cells = this.task.cells;
    return segmentLine(this.strokes, cells.length, (strokes, k) => ({
      cost: Math.min(distanceTo(centered(strokes), { target: cells[k].letter, caseKey: cells[k].caseKey }), 10),
    }));
  }

  /** The middle of a letter on the sheet: its cell, or on a free line where it was found (or would be). */
  letterX(i) {
    const f = this.found?.[i];
    return f ? (f.x0 + f.x1) / 2 : (i + 0.5) * CELL;
  }

  /** The model of the letters in the given cells, faint and dotted. */
  showModel(cellIndexes = []) {
    this.modelLayer.innerHTML = '';
    for (const i of cellIndexes) {
      const { letter, caseKey } = this.task.cells[i];
      const dx = this.isLetter ? 0 : this.letterX(i) - GRID_CONFIG.width / 2;
      for (const s of shifted(untraced(RAW_LETTERS_SHAPES[letter][caseKey].print), dx)) {
        const dot = s.every((p) => p[0] === s[0][0] && p[1] === s[0][1]);
        this.modelLayer.appendChild(dot
          ? createSvgElement('circle', { cx: s[0][0], cy: s[0][1], r: 7, fill: MODEL })
          : createSvgElement('path', {
            d: pointsToPathD(s), fill: 'none', stroke: MODEL, 'stroke-width': 12, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-dasharray': '2 14',
          }));
      }
    }
  }

  /** Marks the cells after a check: right ones green, the others red (a syllable or a word only). */
  markCells(results) {
    this.marks.innerHTML = '';
    if (this.isLetter) return;
    const { y, h } = ROWS;
    if (this.isLine) {
      const width = CELL * this.task.cells.length;
      // not split: the whole line; else each letter where it was found
      const boxes = this.found ? this.found.map((f) => [f.x0 - 10, f.x1 + 10]) : [[3, width - 3]];
      boxes.forEach(([x0, x1], i) => {
        const r = this.found ? results[i] : 'joined';
        this.marks.appendChild(createSvgElement('rect', {
          x: Math.max(0, x0), y: y + 3, width: Math.min(width, x1) - Math.max(0, x0), height: h - 6, rx: 10, class: r === 'ok' ? 'wr-cell-ok' : 'wr-cell-wrong',
        }));
      });
      return;
    }
    results.forEach((r, i) => {
      this.marks.appendChild(createSvgElement('rect', {
        x: i * CELL + 3, y: y + 3, width: CELL - 6, height: h - 6, rx: 10, class: r === 'ok' ? 'wr-cell-ok' : 'wr-cell-wrong',
      }));
    });
  }

  /**
   * The «Напиши» step of a lesson: its letters (capital and small) and a few of its words, in a fixed round; the
   * modes are hidden. endLesson() goes back to the child's own choice.
   */
  startLesson({ letters = [], words = [] } = {}) {
    this.lessonTasks = makeLessonTasks(letters, words);
    this.panel.classList.add('wr-in-lesson');
    this.newRound();
  }

  endLesson() {
    if (!this.lessonTasks) return;
    this.lessonTasks = null;
    this.panel.classList.remove('wr-in-lesson');
    this.newRound();
  }

  newRound() {
    this.clearTimers();
    const own = this.kind === 'own' ? makeOwnTasks(this.ownWords(), this.rnd) : [];
    this.tasks = this.lessonTasks?.length ? this.lessonTasks.map((t) => ({ ...t, cells: t.cells.map((c) => ({ ...c })) }))
      : this.kind === 'letters'
      ? makeTasks(this.caseMode, this.order, this.rnd).map((t) => ({ kind: 'letters', cells: [t] }))
      // no own words yet: the usual ones meanwhile
      : own.length ? own : makeItemTasks(this.kind === 'own' ? 'words' : this.kind, this.learned(), this.rnd, this.sounds());
    this.total = this.tasks.length;
    this.done = 0;
    this.firstTry = 0;
    this.roundOver = false;
    this.nextTask();
  }

  nextTask() {
    this.task = this.tasks.shift();
    // a check the app took stays open for the grown-up's word until the next check; a rejected one is for this task
    if (this.last && !this.last.ok) { this.last = null; this.verdictRow.hidden = true; }
    this.mistakes = 0;
    this.peeked = false;
    this.mirrorCounted = new Set();
    this.locked = false;
    this.strokes = [];
    this.drawSheet();
    this.svg.removeAttribute('data-result');
    this.afterInk();
    this.showTask();
  }

  question(hidden = false) {
    return this.isLetter ? wrQuestion(this.task.cells[0], { hidden }) : wrItemQuestion(this.task, { hidden });
  }

  showTask() {
    const hidden = this.hidden;
    const q = this.question(hidden);
    this.targetEl.textContent = hidden ? '?' : this.isLetter ? shown(this.task.cells[0]) : this.task.text;
    this.targetEl.classList.toggle('wr-hidden', hidden);
    this.targetEl.classList.toggle('wr-item', !this.isLetter && !hidden);
    this.targetEl.setAttribute('aria-label', q.text);
    this.peekBtn.hidden = this.show !== 'ear' || this.roundOver;
    this.peekBtn.disabled = !hidden;
    this.countEl.textContent = `${this.done} / ${this.total}`;
    this.setHint(q.text, q.speech, false, false);
    this.nextBtn.hidden = true;
    this.nextBtn.classList.remove('ready');
    this.doneBtn.hidden = false;
  }

  /** The child's own models of letters, read once (they are made from the samples the grown-up called right). */
  loadOwn() {
    if (this.ownLoaded) return;
    this.ownLoaded = true;
    setOwnTemplates(WriteSamples.own());
  }

  /**
   * The grown-up's word on the last check (when samples are collected): kept with the sample. «Right» for a
   * writing the app did not take: those letters become the child's own models, and the task counts as done.
   */
  grownUpSays(verdict) {
    const last = this.last;
    if (!last) return;
    this.last = null;
    this.verdictRow.hidden = true;
    WriteSamples.verdict(last.id, verdict);
    if (verdict !== 'right' || last.ok) return;
    last.results.forEach((r, i) => { if (r !== 'ok' && last.byCell[i].length) WriteSamples.addOwn(shown(this.task.cells[i]), last.byCell[i]); });
    setOwnTemplates(WriteSamples.own());
    this.strokes = last.strokes;
    this.markCells(last.results.map(() => 'ok'));
    this.svg.dataset.result = 'ok';
    this.right();
  }

  ask() {
    this.loadOwn();
    if (!this.tasks) this.newRound();
    if (!this.roundOver) speechManager.speak(this.taskSpeech(), null, true);
  }

  taskSpeech() { return this.question().speech; }

  check() {
    if (this.locked || !this.strokes.length) return;
    let byCell;
    let crowded = false;
    if (this.isLine) {
      this.found = this.lineLetters();
      byCell = this.found ? this.found.map((f) => centered(f.strokes)) : this.task.cells.map(() => []);
      crowded = !this.found || this.found.some((f, i) => i > 0 && f.x0 - this.found[i - 1].x1 < CROWDED);
    } else byCell = this.cellStrokes();
    const lookAlike = [];
    const results = this.isLine && !this.found ? this.task.cells.map(() => 'joined') : this.task.cells.map((cell, i) => {
      const r = recognize(byCell[i], { target: cell.letter, caseKey: cell.caseKey, strict: this.strict() });
      if (r.reason === 'other' && r.best) lookAlike.push([cell.letter, r.best]);
      return r.ok ? 'ok' : r.reason;
    });
    const ok = results.every((r) => r === 'ok');
    this.keepSample(byCell, results, ok);
    this.svg.dataset.result = this.isLetter ? results[0] : ok ? 'ok' : results.join(' ');
    this.markCells(results);
    if (ok) { this.right(); return; }

    const anyInk = results.some((r) => r !== 'empty');
    if (anyInk) {
      if (this.mistakes === 0) {
        this.countMissed();
        // a letter that came out like another one: the two may be mixed up («Схожі літери» offers them)
        lookAlike.forEach(([asked, like]) => Confusions.add(asked, like, 'write'));
      }
      results.forEach((r, i) => {
        const key = shown(this.task.cells[i]);
        if (r === 'mirror' && !this.mirrorCounted.has(key)) { WriteProgress.mirrored(key); this.mirrorCounted.add(key); }
      });
      this.mistakes += 1;
    }
    const hidden = this.hidden;
    const f = this.isLetter
      ? wrFeedback(results[0], this.task.cells[0], this.mistakes, { hidden })
      : wrItemFeedback(results, this.mistakes, { line: this.isLine, crowded });
    const wrongCells = results.map((r, i) => (r === 'ok' ? -1 : i)).filter((i) => i >= 0);
    if (f.model) {
      this.showModel(wrongCells);
      // the model tells the task: show it above too
      if (hidden) { this.peeked = true; this.showTask(); }
    }
    // a new try: the cells not right are cleared, the right ones stay
    if (this.isLine) {
      const kept = new Set((this.found || []).filter((_, i) => results[i] === 'ok').flatMap((f) => f.strokes));
      this.strokes = this.strokes.filter((s) => kept.has(s));
    } else this.strokes = this.strokes.filter((s) => results[this.cellOf(s)] === 'ok');
    this.afterInk();
    this.setHint(f.text, f.speech);
    // by ear the task is said again, as it is not on the screen
    const speech = hidden && !f.model && anyInk ? `${f.speech} ${this.question().speech}` : f.speech;
    speechManager.speak(speech, null, true);
  }

  /** Samples collected: the check is kept, and the grown-up may say if the app was right. */
  keepSample(byCell, results, ok) {
    this.last = null;
    this.verdictRow.hidden = true;
    if (!this.sampling() || results.every((r) => r === 'empty')) return;
    const id = WriteSamples.add({ kind: this.task.kind, text: this.isLetter ? shown(this.task.cells[0]) : this.task.text, cells: this.task.cells, strokes: this.strokes, results });
    this.last = { id, byCell, results, ok, strokes: this.strokes.map((st) => st.slice()) };
    this.verdictRow.hidden = false;
    this.verdictRow.dataset.ok = String(ok);
  }

  countMissed() {
    if (this.isLetter) WriteProgress.missed(shown(this.task.cells[0]));
    else WriteProgress.item(this.task.kind, false);
  }

  right() {
    // by ear the task is seen now; written from memory only when no hint was needed
    const first = this.mistakes === 0 && !this.peeked;
    if (first) this.firstTry += 1;
    if (first) {
      if (this.isLetter) WriteProgress.right(shown(this.task.cells[0])); else WriteProgress.item(this.task.kind, true);
    } else if (this.mistakes === 0) {
      // with the hint and no mistake: done, but not from memory
      this.countMissed();
    }
    if (this.hidden) { this.peeked = true; this.showTask(); }
    this.peekBtn.disabled = true;
    this.done += 1;
    this.locked = true;
    this.afterInk();
    this.drawInk(INK_RIGHT);
    this.showModel([]);
    this.countEl.textContent = `${this.done} / ${this.total}`;
    const m = this.isLetter ? wrRight(this.task.cells[0]) : wrItemRight(this.task);
    this.setHint(m.text, m.speech, true);
    speechManager.speak(m.speech, null, true);
    this.later(() => {
      if (!this.tasks.length) { this.finishRound(); return; }
      this.nextTask();
      this.ask();
    }, WR_NEXT_DELAY);
  }

  finishRound() {
    this.roundOver = true;
    this.locked = true;
    WriteProgress.roundDone();
    const r = this.lessonTasks?.length ? wrLessonDone(this.firstTry, this.total)
      : this.kind === 'letters' ? wrRoundDone(this.firstTry, this.total) : wrItemsDone(this.kind, this.firstTry, this.total);
    this.targetEl.textContent = '🎉';
    this.targetEl.classList.remove('wr-hidden', 'wr-item');
    this.targetEl.setAttribute('aria-label', r.text);
    this.strokes = [];
    this.marks.innerHTML = '';
    this.afterInk();
    this.setHint(r.text, r.speech, true);
    speechManager.speak(r.speech, null, true);
    this.doneBtn.hidden = true;
    this.peekBtn.hidden = true;
    this.nextBtn.hidden = false;
    this.nextBtn.classList.add('ready');
    this.onRoundDone?.();
  }

  later(fn, ms) {
    const id = setTimeout(() => { this.timers.delete(id); fn(); }, ms);
    this.timers.add(id);
  }

  clearTimers() {
    this.timers.forEach((id) => clearTimeout(id));
    this.timers.clear();
  }

  /** Leaving the screen: no task comes on its own; a pending one is shown at once next time. */
  stop() {
    const pending = this.locked && !this.roundOver && this.timers.size > 0;
    this.clearTimers();
    if (pending) {
      if (this.tasks.length) this.nextTask(); else this.finishRound();
    }
  }

  setHint(text, speech = text, success = false, shown = true) {
    this.hintTextEl.textContent = text;
    this.speechText = speech;
    this.hintEl.hidden = !shown;
    this.hintEl.classList.toggle('success-banner', success);
  }
}
