/**
 * Точка входу: екрани, кроки вивчення літери, уроки, налаштування, свайпи.
 * Самі вправи живуть у js/features/*, дані й геометрія — у js/data та js/geometry.
 */
import { speechManager } from './audio/speech.js';
import { GRID_MODE } from './config/grid.js';
import { LETTER_TYPE_LABEL, NUSH_LETTER_GROUPS, UKRAINIAN_ALPHABET_ORDER, letterType } from './data/alphabet.js';
import { ALPHABET_DATA } from './data/letters.js';
import { suggestWordsFor } from './data/words.js';
import { ComparisonAndGameController } from './features/game.js';
import { createLessonEditor } from './features/lesson-editor.js';
import { LetterTrainerController } from './features/letter-trainer.js';
import { WordTrainer } from './features/word-trainer.js';
import { LessonStore } from './state/lessons.js';
import { ProgressStore } from './state/progress.js';
import { Settings, isStorageAvailable } from './state/settings.js';
import { $, setPressed } from './ui/dom.js';
import { STEPS, letterHref, navigate, parseHash, screenHref } from './ui/router.js';

const STEP_TITLES = { upper: 'Велика', lower: 'Маленька', forms: 'Порівняй', game: 'Гра', words: 'Слова' };
const isKnownLetter = (ch) => Boolean(ALPHABET_DATA[ch]);
const letterName = (ch) => (ch === 'Ь' ? 'знак «Ь»' : `літера «${ch}»`);

// ---------- Стан ----------
const app = { screen: null, letter: 'А', step: 'upper' };

// ---------- Вправи ----------
const upperTrainer = new LetterTrainerController(1, app.letter, 'uppercase');
const lowerTrainer = new LetterTrainerController(2, app.letter, 'lowercase');
const formsAndGame = new ComparisonAndGameController(app.letter);
const wordTrainer = new WordTrainer(app.letter);
const animatedByStep = { upper: upperTrainer, lower: lowerTrainer, words: wordTrainer };
const panelByStep = {
  upper: $('panel-stage-1'), lower: $('panel-stage-2'), forms: $('panel-stage-3'), game: $('panel-stage-game'), words: $('panel-stage-4'),
};

// Налаштування, збережені раніше
speechManager.onToggle = (enabled) => { Settings.set({ sound: enabled }); syncSettingsUI(); };
if (!Settings.get('sound')) speechManager.setEnabled(false);
[upperTrainer, lowerTrainer].forEach((t) => t.setSlowMode(Settings.get('slow')));
upperTrainer.onSpeedChange = (slow) => applySpeed(slow);
lowerTrainer.onSpeedChange = (slow) => applySpeed(slow);
function applySpeed(slow) {
  Settings.set({ slow });
  [upperTrainer, lowerTrainer].forEach((t) => t.setSlowMode(slow));
  syncSettingsUI();
}

// ---------- Послідовність літер ----------
const activeLesson = () => LessonStore.active();
const inLesson = () => Boolean(activeLesson()?.letters?.length);
function letterSequence() {
  if (inLesson()) return activeLesson().letters;
  return Settings.get('grouping') === 'nush' ? NUSH_LETTER_GROUPS.flatMap((g) => g.letters) : UKRAINIAN_ALPHABET_ORDER;
}
function neighbourLetter(step) {
  const seq = letterSequence();
  const idx = seq.indexOf(app.letter);
  return seq[(idx + step + seq.length) % seq.length];
}
const isLastLessonLetter = () => {
  const l = activeLesson();
  return !l || l.letters.indexOf(app.letter) >= l.letters.length - 1;
};

// ---------- Навігація ----------
const goStep = (step) => navigate(letterHref(app.letter, step));
const goLetter = (ch, step = app.step, { replace = false } = {}) => navigate(letterHref(ch, step), { replace });

function render() {
  const route = parseHash(location.hash, isKnownLetter);
  const isFirstRender = app.screen === null;
  const screenChanged = route.screen !== app.screen;

  document.querySelectorAll('.screen').forEach((el) => { el.hidden = el.dataset.screen !== route.screen; });
  document.querySelectorAll('[data-nav]').forEach((el) => {
    if (el.dataset.nav === route.screen) el.setAttribute('aria-current', 'page');
    else el.removeAttribute('aria-current');
  });

  if (route.screen === 'letter') {
    const letterChanged = route.letter !== app.letter;
    const stepChanged = route.step !== app.step || screenChanged;
    app.screen = 'letter';
    if (letterChanged) applyLetter(route.letter);
    app.step = route.step;
    showStep(route.step, letterChanged || stepChanged);
    Settings.set({ lastLetter: app.letter, lastStep: app.step });
    document.title = `${STEP_TITLES[app.step]} — ${letterName(app.letter)} · Абетка`;
    if (stepChanged) window.scrollTo({ top: 0 });
  } else {
    app.screen = route.screen;
    stopAllExercises();
    if (route.screen === 'home') renderHome();
    if (route.screen === 'lessons') renderLessonList();
    if (route.screen === 'settings') syncSettingsUI();
    document.title = { home: 'Українська абетка — 1 клас НУШ', lessons: 'Уроки · Абетка', settings: 'Налаштування · Абетка' }[route.screen];
    if (screenChanged) window.scrollTo({ top: 0 });
  }
  // Після переходу на інший екран фокус — на початок вмісту (для клавіатури й екранного читача)
  if (screenChanged && !isFirstRender) $('main').focus({ preventScroll: true });
}

function stopAllExercises() {
  speechManager.stop();
  Object.values(animatedByStep).forEach((t) => t.stopLoop());
}

function showStep(step, restart) {
  Object.entries(panelByStep).forEach(([key, panel]) => panel.classList.toggle('active', key === step));
  document.querySelectorAll('#stepper .step').forEach((el) => {
    el.href = letterHref(app.letter, el.dataset.step);
    if (el.dataset.step === step) el.setAttribute('aria-current', 'step'); else el.removeAttribute('aria-current');
  });
  if (!restart) return;
  speechManager.stop();
  Object.entries(animatedByStep).forEach(([key, t]) => { if (key === step) t.restart(); else t.stopLoop(); });
}

function applyLetter(ch) {
  app.letter = ch;
  speechManager.stop();
  upperTrainer.setLetter(ch);
  lowerTrainer.setLetter(ch);
  formsAndGame.setLetter(ch);
  wordTrainer.setLetter(ch, false);
  updateLetterTitles();
  renderLessonStrip();
  refreshProgress();
}

function updateLetterTitles() {
  const ch = app.letter;
  const lower = ch.toLowerCase();
  const type = letterType(ch);
  const badge = $('active-letter-badge');
  badge.textContent = ch === 'Ь' ? 'ь' : `${ch}${lower}`;
  badge.className = `big-letter type-${type}`;
  badge.setAttribute('aria-label', letterName(ch));
  const typeEl = $('letter-type-pill');
  typeEl.textContent = type === 'sign' ? 'не позначає звука' : LETTER_TYPE_LABEL[type];
  typeEl.className = `letter-type-pill type-${type}`;
  $('step-label-upper').textContent = ch === 'Ь' ? 'Великий' : 'Велика';
  $('step-label-lower').textContent = ch === 'Ь' ? 'Малий' : 'Маленька';
  $('text-next-stage-1').textContent = ch === 'Ь' ? 'Далі: малий ь' : `Далі: маленька ${lower}`;
  $('text-next-stage-2').textContent = 'Далі: порівняй';
  updateNextLabels();
}

function updateNextLabels() {
  const gameLbl = $('text-next-letter-game');
  const wordsLbl = $('text-next-letter-words');
  if (inLesson()) {
    gameLbl.textContent = isLastLessonLetter() ? 'Далі: слова уроку' : `Далі: літера ${neighbourLetter(1)}`;
    const ws = wordTrainer.words || [];
    const next = ws.length > 1 ? ws[(ws.indexOf(wordTrainer.word) + 1) % ws.length] : '';
    wordsLbl.textContent = next ? `Наступне слово: ${next}` : 'Ще раз';
  } else {
    gameLbl.textContent = 'Далі: слова';
    wordsLbl.textContent = `Наступна літера: ${neighbourLetter(1)}`;
  }
}

// Кнопки «Далі» на кожному кроці
upperTrainer.onNextStage = () => goStep('lower');
lowerTrainer.onNextStage = () => goStep('forms');
$('btn-next-forms').addEventListener('click', () => goStep('game'));
$('btn-next-letter-game').addEventListener('click', () => {
  if (inLesson() && !isLastLessonLetter()) goLetter(neighbourLetter(1), 'upper');
  else goStep('words');
});
$('btn-next-letter-words').addEventListener('click', () => {
  if (inLesson()) {
    if ((wordTrainer.words || []).length > 1) wordTrainer.stepWord(1); else wordTrainer.restart();
    return;
  }
  goLetter(neighbourLetter(1), 'upper');
});
wordTrainer.onWordChange = () => updateNextLabels();
$('btn-prev-letter').addEventListener('click', () => goLetter(neighbourLetter(-1), app.step, { replace: true }));
$('btn-next-letter').addEventListener('click', () => goLetter(neighbourLetter(1), app.step, { replace: true }));

// Перемикачі режимів усередині вправи
document.querySelectorAll('.mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const stage = btn.dataset.stage;
    setPressed(document.querySelectorAll(`.mode-btn[data-stage="${stage}"]`), (b) => b === btn);
    const trainer = { 1: upperTrainer, 2: lowerTrainer, 4: wordTrainer }[stage];
    trainer?.setMode(btn.dataset.mode);
  });
});

// ---------- Прогрес ----------
[upperTrainer, lowerTrainer, formsAndGame].forEach((t) => { t.onProgress = () => refreshProgress(); });

function stepDone(step, ch = app.letter) {
  const p = ProgressStore.get(ch);
  if (step === 'upper') return p.upper > 0;
  if (step === 'lower') return p.lower > 0;
  if (step === 'game') return (p.game || []).length >= 4;
  return false;
}

function refreshProgress() {
  $('progress-counter').textContent = `⭐ ${ProgressStore.doneCount()}/33`;
  document.querySelectorAll('#stepper .step').forEach((el) => {
    const done = stepDone(el.dataset.step);
    el.classList.toggle('done', done);
    el.setAttribute('aria-label', `Крок ${STEPS.indexOf(el.dataset.step) + 1}: ${el.querySelector('.step-label').textContent}${done ? ' — пройдено' : ''}`);
  });
  if (app.screen === 'home') renderHome();
  if (inLesson()) renderLessonStrip();
}

function letterChip(ch, { href = letterHref(ch, 'upper'), small = false, active = false } = {}) {
  const a = document.createElement('a');
  const st = ProgressStore.status(ch);
  a.href = href;
  a.className = `letter-chip-btn type-${letterType(ch)}` + (small ? ' small' : '') + (active ? ' active' : '') + (st !== 'none' ? ` progress-${st}` : '');
  a.textContent = ch;
  const status = st === 'done' ? ', пройдено' : st === 'partial' ? ', почато' : '';
  a.setAttribute('aria-label', `${ch === 'Ь' ? 'Знак м’якшення' : `Літера ${ch}`}${status}`);
  if (active) a.setAttribute('aria-current', 'true');
  return a;
}

// ---------- Головна ----------
function renderHome() {
  const grouping = Settings.get('grouping');
  setPressed(document.querySelectorAll('[data-grouping]'), (b) => b.dataset.grouping === grouping);

  const groups = grouping === 'nush'
    ? NUSH_LETTER_GROUPS.map((g, i) => ({ ...g, title: `Етап ${i + 1}`, subtitle: g.title.replace(/^Етап \d+:\s*/, '').replace(/\s*\(.*\)$/, '') }))
    : [{ id: 'alpha', title: 'Усі 33 літери', subtitle: 'від А до Я', accentColor: '#2563eb', letters: UKRAINIAN_ALPHABET_ORDER }];
  const container = $('letter-groups-container');
  container.innerHTML = '';
  groups.forEach((group) => {
    const box = document.createElement('div');
    box.className = 'letter-group-box';
    box.style.borderLeftColor = group.accentColor;
    const label = document.createElement('div');
    label.className = 'letter-group-label';
    label.innerHTML = `${group.title} · <small></small>`;
    label.querySelector('small').textContent = group.subtitle;
    const row = document.createElement('div');
    row.className = 'letter-chips-row';
    group.letters.forEach((ch) => row.appendChild(letterChip(ch)));
    box.append(label, row);
    container.appendChild(box);
  });

  const last = Settings.get('lastLetter');
  const cont = $('btn-continue');
  cont.hidden = !isKnownLetter(last);
  if (isKnownLetter(last)) {
    cont.href = letterHref(last, Settings.get('lastStep'));
    $('text-continue').textContent = `Продовжити: ${letterName(last)}`;
  }

  const lesson = activeLesson();
  $('home-lesson').hidden = !lesson;
  if (lesson) {
    $('home-lesson-title').textContent = `📚 Урок «${lesson.name}»`;
    const row = $('home-lesson-letters');
    row.innerHTML = '';
    lesson.letters.forEach((ch) => row.appendChild(letterChip(ch)));
  }
}
document.querySelectorAll('[data-grouping]').forEach((btn) => {
  btn.addEventListener('click', () => {
    Settings.set({ grouping: btn.dataset.grouping });
    renderHome();
    syncSettingsUI();
    updateNextLabels();
  });
});

// ---------- Уроки ----------
function renderLessonStrip() {
  const lesson = activeLesson();
  $('lesson-banner').hidden = !lesson;
  if (!lesson) return;
  $('lesson-banner-title').textContent = `📚 ${lesson.name}`;
  const box = $('lesson-banner-letters');
  box.innerHTML = '';
  lesson.letters.forEach((ch) => box.appendChild(letterChip(ch, { small: true, active: ch === app.letter })));
  const ws = lesson.words || [];
  $('lesson-banner-info').textContent = ws.length
    ? `Слова уроку: ${ws.slice(0, 8).join(', ')}${ws.length > 8 ? '…' : ''}`
    : 'Слів у цьому уроці ще немає — на кроці «Слова» можна додати свої.';
}

function renderLessonList() {
  $('lesson-storage-note').hidden = isStorageAvailable();
  const list = $('lesson-list');
  list.innerHTML = '';
  const lessons = LessonStore.all();
  if (!lessons.length) {
    const empty = document.createElement('div');
    empty.className = 'card lesson-empty';
    empty.textContent = 'Ще немає уроків. Створи перший: обери літери й слова, які дитина вчить зараз.';
    list.appendChild(empty);
    return;
  }
  const activeId = activeLesson()?.id;
  lessons.forEach((lesson) => {
    const item = document.createElement('article');
    item.className = 'card lesson-item' + (lesson.id === activeId ? ' is-active' : '');
    item.dataset.lessonId = lesson.id;
    const body = document.createElement('div');
    body.className = 'lesson-item-body';
    const name = document.createElement('div');
    name.className = 'lesson-item-name';
    name.textContent = lesson.id === activeId ? `${lesson.name} · зараз` : lesson.name;
    const chips = document.createElement('div');
    chips.className = 'letter-chips-row';
    lesson.letters.forEach((ch) => chips.appendChild(letterChip(ch, { small: true })));
    const meta = document.createElement('div');
    meta.className = 'lesson-item-meta';
    const words = lesson.words || [];
    meta.textContent = `Літер: ${lesson.letters.length} · слів: ${words.length}${words.length ? ` (${words.slice(0, 5).join(', ')}${words.length > 5 ? '…' : ''})` : ''}`;
    body.append(name, chips, meta);

    const actions = document.createElement('div');
    actions.className = 'lesson-item-actions';
    const start = document.createElement('button');
    start.type = 'button';
    start.className = 'ctrl-btn btn-next small';
    start.textContent = '▶ Почати';
    start.setAttribute('aria-label', `Почати урок «${lesson.name}»`);
    start.addEventListener('click', () => startLesson(lesson.id));
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'icon-btn';
    edit.textContent = '✏️';
    edit.setAttribute('aria-label', `Редагувати урок «${lesson.name}»`);
    edit.title = 'Редагувати';
    edit.addEventListener('click', () => lessonEditor.open(lesson));
    actions.append(start, edit);
    item.append(body, actions);
    list.appendChild(item);
  });
}

function onLessonChanged() {
  wordTrainer.setLetter(app.letter, app.screen === 'letter' && app.step === 'words');
  renderLessonStrip();
  updateNextLabels();
  if (app.screen === 'home') renderHome();
  if (app.screen === 'lessons') renderLessonList();
}

function startLesson(id) {
  const lesson = LessonStore.get(id);
  if (!lesson) return;
  LessonStore.setActive(id);
  onLessonChanged();
  goLetter(lesson.letters[0], 'upper');
}

function exitLesson() {
  LessonStore.setActive(null);
  onLessonChanged();
}

const lessonEditor = createLessonEditor({
  onSaved: (id, wasActive) => {
    if (wasActive) onLessonChanged();
    else startLesson(id);
  },
  onDeleted: () => onLessonChanged(),
});

$('btn-lesson-new').addEventListener('click', () => lessonEditor.open(null));
$('btn-lesson-edit2').addEventListener('click', () => lessonEditor.open(activeLesson()));
$('btn-lesson-exit').addEventListener('click', exitLesson);
$('btn-home-lesson-exit').addEventListener('click', exitLesson);
$('btn-home-lesson-continue').addEventListener('click', () => {
  const lesson = activeLesson();
  if (!lesson) return;
  const ch = lesson.letters.includes(app.letter) ? app.letter : lesson.letters[0];
  goLetter(ch, lesson.letters.includes(app.letter) ? app.step : 'upper');
});

// 🔁 Урок «Повторення»: літери з найменшою кількістю зірочок
$('btn-lesson-review').addEventListener('click', () => {
  const started = UKRAINIAN_ALPHABET_ORDER.filter((c) => ProgressStore.status(c) !== 'none');
  if (!started.length) {
    showToast('Спершу пройди кілька літер — тоді буде що повторювати');
    return;
  }
  const score = (c) => { const e = ProgressStore.get(c); return (e.upper || 0) + (e.lower || 0) + Math.min(4, (e.game || []).length) * 0.75; };
  const sorted = started.slice().sort((a, b) => score(a) - score(b));
  const weak = sorted.filter((c) => score(c) < 9);
  const letters = (weak.length ? weak : sorted).slice(0, 5)
    .sort((a, b) => UKRAINIAN_ALPHABET_ORDER.indexOf(a) - UKRAINIAN_ALPHABET_ORDER.indexOf(b));
  LessonStore.upsert({ id: 'auto-review', name: 'Повторення', letters, words: suggestWordsFor(letters) });
  startLesson('auto-review');
});

// ---------- Налаштування ----------
function syncSettingsUI() {
  setPressed(document.querySelectorAll('[data-sound]'), (b) => (b.dataset.sound === 'on') === speechManager.isEnabled);
  setPressed(document.querySelectorAll('[data-grid]'), (b) => b.dataset.grid === GRID_MODE);
  setPressed(document.querySelectorAll('[data-grouping]'), (b) => b.dataset.grouping === Settings.get('grouping'));
  setPressed(document.querySelectorAll('[data-speed]'), (b) => (b.dataset.speed === 'slow') === Boolean(Settings.get('slow')));
}
document.querySelectorAll('[data-sound]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const on = btn.dataset.sound === 'on';
    if (on !== speechManager.isEnabled) speechManager.setEnabled(on, { announce: on });
  });
});
document.querySelectorAll('[data-speed]').forEach((btn) => {
  btn.addEventListener('click', () => applySpeed(btn.dataset.speed === 'slow'));
});
document.querySelectorAll('[data-grid]').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (btn.dataset.grid === GRID_MODE) return;
    // Геометрія літер будується під сітку один раз під час завантаження — тому перезавантажуємо сторінку
    try { localStorage.setItem('abetka-grid', btn.dataset.grid); } catch { /* ignore */ }
    location.reload();
  });
});
$('btn-reset-progress').addEventListener('click', () => {
  if (!window.confirm('Скинути всі зірочки й прогрес?')) return;
  ProgressStore.reset();
  refreshProgress();
  showToast('Прогрес скинуто');
});

// ---------- Тост ----------
const toastEl = $('swipe-toast');
let toastTimer = null;
function showToast(text) {
  toastEl.textContent = text;
  toastEl.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('visible'), 1400);
}

// ---------- Свайп і клавіші ← → на екрані літери ----------
function animatePanel(step) {
  const panel = panelByStep[app.step];
  panel.classList.remove('swipe-left', 'swipe-right');
  void panel.offsetWidth;
  panel.classList.add(step > 0 ? 'swipe-left' : 'swipe-right');
}
function swipeStep(step) {
  if (app.screen !== 'letter') return;
  if (app.step === 'words') {
    const w = wordTrainer.stepWord(step);
    if (w) showToast(`Слово «${w}»`);
  } else {
    const next = neighbourLetter(step);
    goLetter(next, app.step, { replace: true });
    showToast(next === 'Ь' ? 'Знак «Ь»' : `Літера «${next}»`);
  }
  animatePanel(step);
}
let swipeStart = null;
const letterScreen = $('screen-letter');
letterScreen.addEventListener('touchstart', (e) => {
  const t = e.target;
  if (e.touches.length !== 1 || !t.closest('.stage-panel') || t.closest('.is-tracing, input, textarea, .word-picker, .options-grid')) { swipeStart = null; return; }
  swipeStart = { x: e.touches[0].clientX, y: e.touches[0].clientY, time: Date.now() };
}, { passive: true });
letterScreen.addEventListener('touchend', (e) => {
  if (!swipeStart) return;
  const t = e.changedTouches[0];
  const dx = t.clientX - swipeStart.x;
  const dy = t.clientY - swipeStart.y;
  const dt = Date.now() - swipeStart.time;
  swipeStart = null;
  if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.8 && dt < 700) swipeStep(dx < 0 ? 1 : -1);
}, { passive: true });
document.addEventListener('keydown', (e) => {
  if (lessonEditor.isOpen() || e.target.closest('input, select, textarea') || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'ArrowRight') swipeStep(1);
  if (e.key === 'ArrowLeft') swipeStep(-1);
});

// ---------- Старт ----------
// Посилання на кроки задаємо одразу, щоб вони працювали ще до першого показу екрана літери
document.querySelectorAll('#stepper .step').forEach((el) => { el.href = letterHref(app.letter, el.dataset.step); });
document.querySelectorAll('a.brand, [data-nav]').forEach((a) => { a.href = screenHref(a.dataset.nav || 'home'); });
updateLetterTitles();
renderLessonStrip();
refreshProgress();
syncSettingsUI();
window.addEventListener('hashchange', render);
render();
