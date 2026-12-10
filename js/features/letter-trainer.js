import { speechManager } from '../audio/speech.js';
import { GRID_CONFIG } from '../config/grid.js';
import { ALPHABET_DATA } from '../data/letters.js';
import { TracingSession, starsText } from './tracing.js';
import { pointsToPathD } from '../render/path.js';
import { createSvgElement, easeInOutCubic, interpolatePoints, renderCalligraphyGrid } from '../render/svg.js';
import { ProgressStore } from '../state/progress.js';
import { setButtonLabel } from '../ui/dom.js';

const MODES = ['morph', 'strokes', 'trace'];

/**
 * Where a trainer takes its shapes from and what a finished trace means. Letters are the default;
 * digits (js/data/digits.js) pass their own source with a squared-notebook grid.
 */
export const LETTER_SOURCE = {
  has: (key) => Boolean(ALPHABET_DATA[key]),
  data: (key, caseKey) => ALPHABET_DATA[key][caseKey],
  renderGrid: (svg, x0, width) => renderCalligraphyGrid(svg, false, x0, width),
  // the trace zoom always keeps the working row (mid and base lines) on the screen
  traceRows: [GRID_CONFIG.midLineY, GRID_CONFIG.baseLineY],
  traceHint: 'Обведи писану літеру пальцем або стилусом. Почни від червоної крапки і веди за стрілкою!',
  onTraced(key, caseKey, stars) {
    const name = caseKey === 'uppercase' ? 'велику' : 'маленьку';
    ProgressStore.setStars(key, caseKey, stars);
    return {
      text: `Чудово! Ти написав ${name} писану «${caseKey === 'uppercase' ? key : key.toLowerCase()}» ${starsText(stars)}`,
      speech: 'Чудово!',
    };
  },
};
const MODE_TITLES = { morph: 'Перетворення', strokes: 'Штрихи', trace: 'Обведи' };

/**
 * Letter trainer animation (uppercase and lowercase steps): morph, strokes, tracing
 */
export class LetterTrainerController {
  constructor(stageId, letterKey, caseKey, source = LETTER_SOURCE) {
    this.stageId = stageId;
    this.source = source;
    this.letterKey = letterKey;
    this.caseKey = caseKey;
    this.letterData = source.data(letterKey, caseKey);

    this.svg = document.getElementById(`svg-stage-${stageId}`);
    this.headingEl = document.getElementById(`heading-stage-${stageId}`);
    this.hintEl = document.getElementById(`hint-stage-${stageId}`);
    this.hintTextEl = document.getElementById(`hint-text-${stageId}`);
    this.speakBtn = document.getElementById(`btn-speak-${stageId}`);
    this.legendEl = document.getElementById(`legend-stage-${stageId}`);
    this.playPauseBtn = document.getElementById(`btn-play-pause-${stageId}`);
    this.playPauseIcon = document.getElementById(`icon-play-pause-${stageId}`);
    this.restartBtn = document.getElementById(`btn-restart-${stageId}`);
    this.speedBtn = document.getElementById(`btn-speed-${stageId}`);
    this.speedIcon = document.getElementById(`icon-speed-${stageId}`);
    this.nextStageBtn = document.getElementById(`btn-next-stage-${stageId}`);
    this.demoBtn = document.getElementById(`btn-demo-${stageId}`);
    this.onNextStage = null;
    this.onProgress = null;
    this.traceSession = null;
    this.modeBtns = [...document.querySelectorAll(`.mode-btn[data-stage="${stageId}"]`)];
    this.nextLabelEl = document.getElementById(`text-next-stage-${stageId}`);
    this.stageNextLabel = 'Далі';
    // Guided order every time a letter form is opened: first watch the morph, then the strokes, then trace.
    // unlockedIdx is the last mode in MODES the child may open; once traced in this visit, every mode is open.
    this.unlockedIdx = MODES.length - 1;
    this.traced = true;

    this.currentSpeechText = this.letterData.morphStartSpeech;
    this.mode = 'morph';
    this.isPaused = false;
    this.isSlow = false;
    this.speedMultiplier = 1.0;
    this.onSpeedChange = null;
    this.elapsedMs = 0;
    this.lastFrameTime = null;
    this.rafId = null;
    this.isFinished = false;

    this.strokePaths = [];
    this.guidePaths = [];
    this.penMarker = null;
    this.startDot = null;
    this.strokeLengths = [];

    this.renderLegendPills();
    this.initSvgScene();
    this.bindEvents();
    this.resetGuide();
  }

  setLetter(newLetterKey) {
    if (!this.source.has(newLetterKey)) return;
    this.letterKey = newLetterKey;
    this.letterData = this.source.data(newLetterKey, this.caseKey);
    if (this.traceSession) { this.traceSession.destroy(); this.traceSession = null; }
    if (this.headingEl) this.headingEl.textContent = this.letterData.title;
    this.renderLegendPills();
    this.initSvgScene();
    this.resetGuide();
  }

  /**
   * Opening a letter form always starts with the morph, and the order is enforced until it is traced
   * in this visit — also for a form traced on an earlier day, so capitals and small letters behave the same.
   */
  resetGuide() {
    this.traced = false;
    this.unlockedIdx = 0;
    this.applyMode('morph');
  }

  /** Guided until this letter form has been traced in this visit. */
  get isGuided() { return !this.traced; }

  isUnlocked(mode) { return MODES.indexOf(mode) <= this.unlockedIdx; }

  /** Called when the morph or the strokes animation has been watched to the end. */
  completeMode(mode) {
    const idx = MODES.indexOf(mode);
    if (idx === this.unlockedIdx && idx < MODES.length - 1) this.unlockedIdx = idx + 1;
    if (mode === 'trace') { this.unlockedIdx = MODES.length - 1; this.traced = true; }
    this.syncModeButtons();
  }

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
    if (!this.nextLabelEl) return;
    const nextMode = MODES[MODES.indexOf(this.mode) + 1];
    // While guided, "Next" leads through the modes in order; afterwards it goes to the next step
    this.nextLabelEl.textContent = this.isGuided && nextMode ? `Далі: ${MODE_TITLES[nextMode]}` : this.stageNextLabel;
  }

  /** A mode button was pressed: locked modes explain what to do first instead of opening. */
  requestMode(mode) {
    if (!this.isUnlocked(mode)) {
      const prev = MODES[this.unlockedIdx];
      const msg = `Спочатку подивись «${MODE_TITLES[prev]}» до кінця, а тоді — «${MODE_TITLES[mode]}».`;
      // said short: the child wants to tap on, the screen keeps the details
      this.setHintContent(msg, 'Спершу додивись.');
      speechManager.speak('Спершу додивись.', null, true);
      this.modeBtns.find((b) => b.dataset.mode === mode)?.classList.add('shake');
      setTimeout(() => this.modeBtns.forEach((b) => b.classList.remove('shake')), 400);
      return false;
    }
    this.setMode(mode);
    return true;
  }

  /** "Next" button: the next mode while guided, otherwise the next step. */
  goNext() {
    const nextMode = MODES[MODES.indexOf(this.mode) + 1];
    if (this.isGuided && nextMode) {
      if (this.isUnlocked(nextMode)) this.setMode(nextMode);
      else {
        const msg = 'Додивись до кінця — тоді підемо далі.';
        this.setHintContent(msg, 'Спершу додивись.');
        speechManager.speak('Спершу додивись.', null, true);
      }
      return;
    }
    if (typeof this.onNextStage === 'function') this.onNextStage();
  }

  renderLegendPills() {
    if (!this.legendEl) return;
    this.legendEl.innerHTML = '';
    this.letterData.activeScriptStrokes.forEach((stroke, idx) => {
      const pill = document.createElement('div');
      pill.className = 'stroke-pill';
      pill.setAttribute('data-stroke', String(idx));
      pill.textContent = stroke.label;
      this.legendEl.appendChild(pill);
    });
  }

  initSvgScene() {
    this.svg.innerHTML = '';
    this.svg.setAttribute('viewBox', '0 0 360 320');
    this.source.renderGrid(this.svg, 0, 360, 0, 320);

    this.guideGroup = createSvgElement('g', { opacity: '0' });
    this.guidePaths = this.letterData.activeScriptStrokes.map(stroke => {
      const path = createSvgElement('path', {
        d: pointsToPathD(stroke.points),
        fill: 'none',
        stroke: '#cbd5e1',
        'stroke-width': '11',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        'stroke-dasharray': '8, 10'
      });
      this.guideGroup.appendChild(path);
      return path;
    });
    this.svg.appendChild(this.guideGroup);

    this.strokesGroup = createSvgElement('g');
    this.strokePaths = this.letterData.scriptStrokes.map((stroke, idx) => {
      const path = createSvgElement('path', {
        d: pointsToPathD(this.letterData.printStrokes[idx].points),
        fill: 'none',
        stroke: '#334155',
        'stroke-width': '11',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
      });
      this.strokesGroup.appendChild(path);
      return path;
    });
    this.svg.appendChild(this.strokesGroup);

    this.startDot = createSvgElement('circle', {
      r: '8', fill: '#ef4444', stroke: '#ffffff', 'stroke-width': '2.5', opacity: '0'
    });
    this.svg.appendChild(this.startDot);

    this.penMarker = createSvgElement('g', { opacity: '0' });
    this.penMarker.appendChild(createSvgElement('circle', { r: '15', fill: 'rgba(245, 158, 11, 0.28)' }));
    this.penMarker.appendChild(createSvgElement('circle', { r: '7', fill: '#ea580c', stroke: '#ffffff', 'stroke-width': '2.5' }));
    this.penArrow = createSvgElement('polygon', {
      points: '10,-5 22,0 10,5',
      fill: '#dc2626',
      stroke: '#ffffff',
      'stroke-width': '1'
    });
    this.penMarker.appendChild(this.penArrow);
    this.svg.appendChild(this.penMarker);
  }

  bindEvents() {
    this.playPauseBtn.addEventListener('click', () => {
      if (this.isFinished) this.restart();
      else this.togglePause();
    });
    this.restartBtn.addEventListener('click', () => this.restart());
    if (this.demoBtn) this.demoBtn.addEventListener('click', () => { if (this.traceSession) this.traceSession.demo(); });
    if (this.nextStageBtn) {
      this.nextStageBtn.addEventListener('click', () => this.goNext());
    }
    this.speedBtn.addEventListener('click', () => {
      const nextSlow = !this.isSlow;
      this.setSlowMode(nextSlow);
      if (typeof this.onSpeedChange === 'function') this.onSpeedChange(nextSlow);
    });
    this.speakBtn.addEventListener('click', () => {
      speechManager.speak(this.currentSpeechText, this.speakBtn);
    });
  }

  setSlowMode(isSlow) {
    this.isSlow = isSlow;
    this.speedMultiplier = this.isSlow ? 0.45 : 1.0;
    this.speedIcon.textContent = this.isSlow ? '🐢' : '🐰';
    setButtonLabel(this.speedBtn, this.isSlow ? 'Швидкість: повільно' : 'Швидкість: звичайно');
    this.speedBtn.classList.toggle('slow-active', this.isSlow);
  }

  setHintContent(visibleText, speechText = null) {
    this.hintTextEl.textContent = visibleText;
    this.currentSpeechText = speechText || visibleText;
  }

  setMode(newMode) {
    speechManager.stop();
    this.applyMode(newMode);
    if (typeof this.onModeChange === 'function') this.onModeChange(newMode);
    this.restart();
  }

  applyMode(newMode) {
    this.mode = newMode;
    this.syncModeButtons();
    const tracing = this.mode === 'trace';
    this.legendEl.classList.toggle('visible', this.mode === 'strokes' || tracing);
    this.svg.closest('.canvas-wrapper').classList.toggle('tracing', tracing);
    this.playPauseBtn.hidden = tracing;
    this.speedBtn.hidden = tracing;
    if (this.demoBtn) this.demoBtn.hidden = !tracing;
  }

  togglePause() {
    this.isPaused = !this.isPaused;
    this.updatePlayPauseButton();
    if (!this.isPaused) {
      this.lastFrameTime = performance.now();
      this.loop(this.lastFrameTime);
    }
  }

  updatePlayPauseButton() {
    if (this.nextStageBtn) {
      // "Next" is always visible; it pulses once the letter has been shown or traced
      this.nextStageBtn.classList.toggle('ready', this.isFinished);
      this.restartBtn.hidden = this.isFinished && this.mode !== 'trace';
    }
    if (this.isFinished) {
      this.playPauseIcon.textContent = '🔄';
      setButtonLabel(this.playPauseBtn, 'Показати ще раз');
    } else if (this.isPaused) {
      this.playPauseIcon.textContent = '▶️';
      setButtonLabel(this.playPauseBtn, 'Продовжити');
    } else {
      this.playPauseIcon.textContent = '⏸';
      setButtonLabel(this.playPauseBtn, 'Пауза');
    }
  }

  stopLoop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  restart() {
    this.stopLoop();
    if (this.traceSession) {
      this.traceSession.destroy();
      this.traceSession = null;
      this.initSvgScene();
    }
    this.elapsedMs = 0;
    this.isPaused = false;
    this.isFinished = false;
    this.morphHintShown = false;
    this.lastFrameTime = performance.now();
    this.hintEl.classList.remove('success-banner');
    this.updatePlayPauseButton();

    if (this.mode === 'trace') {
      this.setupTraceMode();
      return;
    }
    if (this.mode === 'morph') this.setupMorphMode();
    else this.setupStrokesMode();

    this.loop(this.lastFrameTime);
  }

  setupTraceMode() {
    this.svg.innerHTML = '';
    const scriptStrokes = this.letterData.activeScriptStrokes;
    // Zoom in on the letter so it is comfortable to trace with a finger on a phone
    const allPts = scriptStrokes.flatMap(st => st.points);
    const minX = Math.min(...allPts.map(p => p[0])), maxX = Math.max(...allPts.map(p => p[0]));
    const minY = Math.min(...allPts.map(p => p[1]), ...this.source.traceRows);
    const maxY = Math.max(...allPts.map(p => p[1]), ...this.source.traceRows);
    const aspect = 360 / 320;
    let vh = Math.max(maxY - minY + 70, 190);
    let vw = Math.max(maxX - minX + 70, vh * aspect);
    vh = Math.max(vh, vw / aspect);
    vw = vh * aspect;
    const vx = (minX + maxX) / 2 - vw / 2, vy = (minY + maxY) / 2 - vh / 2;
    this.svg.setAttribute('viewBox', `${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`);
    this.source.renderGrid(this.svg, vx - 20, vw + 40, vy - 20, vh + 40);
    const strokes = scriptStrokes.map(st => {
      const isDot = st.points.every(p => Math.abs(p[0] - st.points[0][0]) < 0.5 && Math.abs(p[1] - st.points[0][1]) < 0.5);
      return { pts: st.points, parts: [{ pts: st.points, kind: isDot ? 'dot' : 'letter' }] };
    });
    this.updateLegendPills(0);
    this.setHintContent(this.source.traceHint);
    this.traceSession = new TracingSession(this.svg, strokes, {
      onStrokeStart: (i) => {
        this.updateLegendPills(i);
        this.hintEl.classList.remove('success-banner');
        if (i > 0 || strokes.length > 1) this.setHintContent(scriptStrokes[i].hint, scriptStrokes[i].speech);
      },
      onFail: (msg) => {
        this.setHintContent(msg);
        speechManager.speak(msg, null, true);
      },
      onPartial: (msg) => this.setHintContent(msg),
      onDemo: () => this.setHintContent('Дивись, як писати цей штрих, а потім спробуй ще раз.'),
      onFinish: (stars) => {
        this.updateLegendPills(strokes.length);
        this.isFinished = true;
        const { text, speech } = this.source.onTraced(this.letterKey, this.caseKey, stars);
        this.setHintContent(text, speech);
        this.hintEl.classList.add('success-banner');
        speechManager.speak(speech, null, true);
        this.completeMode('trace');
        if (typeof this.onProgress === 'function') this.onProgress();
        this.updatePlayPauseButton();
      }
    });
  }

  setupMorphMode() {
    this.guideGroup.setAttribute('opacity', '0');
    this.penMarker.setAttribute('opacity', '0');
    this.startDot.setAttribute('opacity', '0');
    this.setHintContent(this.letterData.morphStartHint, this.letterData.morphStartSpeech);

    this.strokePaths.forEach((path, idx) => {
      path.setAttribute('d', pointsToPathD(this.letterData.printStrokes[idx].points));
      path.setAttribute('stroke', '#334155');
      path.setAttribute('opacity', '1');
      path.removeAttribute('stroke-dasharray');
      path.removeAttribute('stroke-dashoffset');
    });
  }

  setupStrokesMode() {
    this.guideGroup.setAttribute('opacity', '1');
    this.penMarker.setAttribute('opacity', '0');
    this.startDot.setAttribute('opacity', '0');

    this.strokeLengths = [];
    this.strokeDurations = [];
    const activeCount = this.letterData.activeScriptStrokes.length;

    this.strokePaths.forEach((path, idx) => {
      if (idx >= activeCount) {
        path.setAttribute('opacity', '0');
        return;
      }
      path.setAttribute('opacity', '1');
      const scriptD = pointsToPathD(this.letterData.activeScriptStrokes[idx].points);
      path.setAttribute('d', scriptD);
      path.setAttribute('stroke', '#1d4ed8');
      const len = Math.max(path.getTotalLength(), 1);
      this.strokeLengths.push(len);
      this.strokeDurations.push(len < 3 ? 260 : Math.min(3400, Math.max(450, len * 4.4)));
      path.setAttribute('stroke-dasharray', `${len} ${len}`);
      path.setAttribute('stroke-dashoffset', `${len}`);
    });

    this.updateLegendPills(-1);
  }

  updateLegendPills(activeIdx) {
    const pills = this.legendEl.querySelectorAll('.stroke-pill');
    pills.forEach((pill, idx) => {
      pill.classList.remove('active', 'done');
      if (idx < activeIdx) pill.classList.add('done');
      else if (idx === activeIdx) pill.classList.add('active');
    });
  }

  loop(now) {
    if (this.isPaused) return;
    if (!this.lastFrameTime) this.lastFrameTime = now;
    const dt = (now - this.lastFrameTime) * this.speedMultiplier;
    this.lastFrameTime = now;
    this.elapsedMs += dt;

    if (this.mode === 'morph') this.renderMorphFrame(this.elapsedMs);
    else this.renderStrokesFrame(this.elapsedMs);

    if (!this.isFinished) {
      this.rafId = requestAnimationFrame((t) => this.loop(t));
    }
  }

  renderMorphFrame(tMs) {
    const holdDuration = 1000;
    const morphDuration = 2100;

    let progress = 0;
    if (tMs <= holdDuration) {
      progress = 0;
    } else if (tMs < holdDuration + morphDuration) {
      progress = easeInOutCubic((tMs - holdDuration) / morphDuration);
      // set once per run, not on every frame, so a message shown meanwhile is not wiped out at once
      if (!this.morphHintShown) {
        this.morphHintShown = true;
        this.setHintContent(
          'Дивись, літера плавно нахиляється і стає писаною...',
          'Дивись, літера плавно нахиляється і стає писаною.'
        );
      }
    } else {
      progress = 1;
      this.isFinished = true;
      this.completeMode('morph');
      this.setHintContent(this.letterData.morphDoneHint, this.letterData.morphDoneSpeech);
      this.hintEl.classList.add('success-banner');
      this.updatePlayPauseButton();
    }

    const r = Math.round(51 + (29 - 51) * progress);
    const g = Math.round(65 + (78 - 65) * progress);
    const b = Math.round(85 + (216 - 85) * progress);
    const color = `rgb(${r}, ${g}, ${b})`;

    this.strokePaths.forEach((path, idx) => {
      const printPts = this.letterData.printStrokes[idx].points;
      const scriptObj = this.letterData.scriptStrokes[idx];
      const currentPts = interpolatePoints(printPts, scriptObj.points, progress);
      path.setAttribute('d', pointsToPathD(currentPts));
      path.setAttribute('stroke', color);
      if (scriptObj.isCollapseHelper) {
        path.setAttribute('opacity', String(Math.max(0, 1 - progress * 1.4)));
      } else {
        path.setAttribute('opacity', '1');
      }
    });
  }

  renderStrokesFrame(tMs) {
    const strokes = this.letterData.activeScriptStrokes;
    const preDelay = 520;
    const pauseBetween = 320;
    // Each stroke's duration depends on its length: a dot is instant, "ш" takes longer
    let currentStrokeIdx = 0;
    let timeInStep = tMs;
    let drawDuration = this.strokeDurations[0] || 1200;
    while (currentStrokeIdx < strokes.length) {
      drawDuration = this.strokeDurations[currentStrokeIdx] || 1200;
      const stepTotal = preDelay + drawDuration + pauseBetween;
      if (timeInStep < stepTotal) break;
      timeInStep -= stepTotal;
      currentStrokeIdx++;
    }

    if (currentStrokeIdx >= strokes.length) {
      strokes.forEach((_, idx) => {
        this.strokePaths[idx].setAttribute('stroke-dashoffset', '0');
      });
      this.penMarker.setAttribute('opacity', '0');
      this.startDot.setAttribute('opacity', '0');
      this.updateLegendPills(strokes.length);
      this.setHintContent(this.letterData.morphDoneHint, this.letterData.morphDoneSpeech);
      this.hintEl.classList.add('success-banner');
      this.isFinished = true;
      this.completeMode('strokes');
      this.updatePlayPauseButton();
      return;
    }

    strokes.forEach((_, idx) => {
      const len = this.strokeLengths[idx];
      if (idx < currentStrokeIdx) this.strokePaths[idx].setAttribute('stroke-dashoffset', '0');
      else if (idx > currentStrokeIdx) this.strokePaths[idx].setAttribute('stroke-dashoffset', `${len}`);
    });

    this.updateLegendPills(currentStrokeIdx);
    const strokeObj = strokes[currentStrokeIdx];
    this.setHintContent(strokeObj.hint, strokeObj.speech);

    const activePath = this.strokePaths[currentStrokeIdx];
    const totalLen = this.strokeLengths[currentStrokeIdx];
    const startPt = activePath.getPointAtLength(0);

    this.startDot.setAttribute('cx', startPt.x.toFixed(1));
    this.startDot.setAttribute('cy', startPt.y.toFixed(1));
    this.startDot.setAttribute('opacity', '1');

    if (timeInStep < preDelay) {
      activePath.setAttribute('stroke-dashoffset', `${totalLen}`);
      const nextPt = activePath.getPointAtLength(Math.min(4, totalLen));
      const angle = Math.atan2(nextPt.y - startPt.y, nextPt.x - startPt.x) * (180 / Math.PI);
      this.penMarker.setAttribute('transform', `translate(${startPt.x.toFixed(1)}, ${startPt.y.toFixed(1)}) rotate(${angle.toFixed(1)})`);
      this.penMarker.setAttribute('opacity', '1');
    } else if (timeInStep < preDelay + drawDuration) {
      const easedP = easeInOutCubic((timeInStep - preDelay) / drawDuration);
      const currentLen = totalLen * easedP;
      activePath.setAttribute('stroke-dashoffset', `${(totalLen - currentLen).toFixed(2)}`);

      const pt = activePath.getPointAtLength(currentLen);
      const prevPt = activePath.getPointAtLength(Math.max(0, currentLen - 3));
      const nextPt = activePath.getPointAtLength(Math.min(totalLen, currentLen + 3));
      const angle = Math.atan2(nextPt.y - prevPt.y, nextPt.x - prevPt.x) * (180 / Math.PI);

      this.penMarker.setAttribute('transform', `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)}) rotate(${angle.toFixed(1)})`);
      this.penMarker.setAttribute('opacity', '1');
    } else {
      activePath.setAttribute('stroke-dashoffset', '0');
      this.penMarker.setAttribute('opacity', '0');
      this.startDot.setAttribute('opacity', '0');
    }
  }
}

