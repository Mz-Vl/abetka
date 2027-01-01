/**
 * Entry point: screens, letter steps, lessons, settings, swipes.
 * The exercises live in js/features/*, data and geometry in js/data and js/geometry.
 */
import { speechManager } from './audio/speech.js';
import { LETTER_TYPE_LABEL, NUSH_LETTER_GROUPS, UKRAINIAN_ALPHABET_ORDER, letterType } from './data/alphabet.js';
import { DIGIT_DATA, DIGIT_ORDER } from './data/digits.js';
import { ALPHABET_DATA } from './data/letters.js';
import { suggestWordsFor } from './data/words.js';
import { ComparisonAndGameController } from './features/game.js';
import { createLessonEditor } from './features/lesson-editor.js';
import { DIGIT_SOURCE } from './features/digit-source.js';
import { LetterTrainerController } from './features/letter-trainer.js';
import { SCHULTE_KEYS } from './data/schulte.js';
import { TongueTrainer } from './features/tongue-trainer.js';
import { TWISTERS, twisterOf } from './data/tongue-twisters.js';
import { TongueProgress } from './state/tongue-progress.js';
import { Confusions } from './state/confusions.js';
import { ScriptProgress } from './state/script-progress.js';
import { WriteProgress } from './state/write-progress.js';
import { WriteSamples } from './state/write-samples.js';
import { SimilarProgress } from './state/similar-progress.js';
import { WordTrainer } from './features/word-trainer.js';
import { renderVoiceCheck } from './features/voice-check.js';
import { BlendTrainer } from './features/blend-trainer.js';
import { LadderTrainer } from './features/ladder-trainer.js';
import { SyllableWordTrainer } from './features/syllable-word-trainer.js';
import { PictureTrainer } from './features/picture-trainer.js';
import { DictationTrainer } from './features/dictation-trainer.js';
import { DICTATION_MAX_LETTERS, DICTATION_MIN_LETTERS, DICTATION_ROUND_SIZE, dictationLetters, fitsDictation } from './data/dictation.js';
import { SentenceTrainer } from './features/sentence-trainer.js';
import { sentenceLettersFor } from './data/sentences.js';
import {
  BLEND_KINDS, BLEND_KIND_NAME, BLEND_VOWELS, FEW_OF_KIND, blendKindCount, IOTATED_VOWELS, LONG_CONSONANTS, SHORT_CONSONANTS, hasBlendKind, isOwnSource, ladderLetters, pictureLetters, readingLetters,
  syllableWordLetters, wordSyllables,
} from './data/reading.js';
import { OWN_MAX, addOwnEntry, ownPools, ownText, ownWordsRoute, parseOwnSentences, parseOwnSyllables, parseOwnWords, singleSource } from './data/own-reading.js';
import { canReadWith, lessonSource, letterSource, readWithScreen } from './data/letter-reading.js';
import { LESSON_PARTS, READING_PARTS, lessonPlan, lessonProgressText, nextStep, nextStepLabel, stepOfRoute } from './data/lesson-plan.js';
import { OwnReading } from './state/own-reading.js';
import { SyllablePicker } from './features/syllable-picker.js';
import { WordPicker } from './features/word-picker.js';
import { SentencePicker } from './features/sentence-picker.js';
import { ReadingProgress } from './state/reading-progress.js';
import { SelfCheck } from './state/self-check.js';
import { LessonStore, reshuffleLessonWords } from './state/lessons.js';
import { MathProgress } from './state/math-progress.js';
import { ProgressStore } from './state/progress.js';
import { Settings, isStorageAvailable } from './state/settings.js';
import { $, setPressed } from './ui/dom.js';
import { createOwnAdd } from './ui/own-add.js';
import { createRoundEnd } from './ui/round-end.js';
import { numberUk, pluralUk } from './utils/plural.js';
import { STEPS, digitHref, letterHref, navigate, parseHash, readWithHref, screenHref } from './ui/router.js';
import { SECTIONS, sectionOf, pageTitle, tabOf } from './ui/sections.js';
import { applyTheme } from './ui/theme.js';
import { setupOffline } from './ui/offline.js';
import { setupSettingsFold } from './ui/settings-fold.js';
import { createDailySession } from './features/daily-session.js';
import { SPEECH_GROUPS, MAX_SPEECH_SOUNDS, cleanSpeechSounds } from './data/speech-sounds.js';
import { SpeechProgress } from './state/speech-progress.js';
import { ReadingBag } from './state/reading-bag.js';
import { keepScrollOnShrink } from './ui/keep-scroll.js';

const STEP_TITLES = { upper: 'Велика', lower: 'Маленька', forms: 'Порівняй', game: 'Гра', words: 'Слова' };
const isKnownLetter = (ch) => Boolean(ALPHABET_DATA[ch]);
const letterName = (ch) => (ch === 'Ь' ? 'знак «Ь»' : `літера «${ch}»`);

// ---------- State ----------
const app = { screen: null, letter: 'А', step: 'upper', digit: '1', lineFromExample: false, readingLesson: false, tongueLesson: false, writeLesson: false, speechLesson: false };
applyTheme(Settings.get('theme'));
setupOffline(document.getElementById('offline-status'));
setupSettingsFold();

// ---------- Exercises ----------
const upperTrainer = new LetterTrainerController(1, app.letter, 'uppercase');
const lowerTrainer = new LetterTrainerController(2, app.letter, 'lowercase');
const formsAndGame = new ComparisonAndGameController(app.letter);
const wordTrainer = new WordTrainer(app.letter);
const digitTrainer = new LetterTrainerController('digit', app.digit, 'digit', DIGIT_SOURCE);
/**
 * An exercise made the first time its screen opens: its module is loaded then, not with the app, so the page is up
 * sooner. `now` is the exercise once made (null before); `when(fn)` runs fn with it — at once, or once it is loaded.
 */
function lazyTrainer(load, make) {
  let instance = null;
  let pending = null;
  return {
    get now() { return instance; },
    /** fn(exercise, late): late when it had to be loaded first. */
    when(fn) {
      if (instance) { fn(instance, false); return; }
      // the screen is busy until its exercise is there (screen readers wait; so do the tests)
      document.body.setAttribute('aria-busy', 'true');
      pending ??= load().then((mod) => { instance = make(mod); return instance; });
      // late: the screen was drawn before, so it is brought into view at once (revealWork { now })
      pending.then((t) => fn(t, true), (e) => { pending = null; console.warn('Exercise not loaded', e); })
        .finally(() => document.body.removeAttribute('aria-busy'));
    },
  };
}
/** The range «10 / 20» is one setting for the maths exercises. */
const onRange = (screen) => (max) => {
  Settings.set({ mathMax: max });
  revealWork(screen, { onlyIfHidden: true }); // the pad 0–20 is taller: keep «Далі» on the screen
};
const lineTrainer = lazyTrainer(() => import('./features/number-line.js'), ({ NumberLineTrainer }) => {
  const t = new NumberLineTrainer({ max: Settings.get('mathMax') });
  t.onRangeChange = onRange('numline');
  t.onModeChange = () => revealWork('numline', { onlyIfHidden: true });
  t.setSlowMode(Settings.get('slow'));
  return t;
});
const examplesTrainer = lazyTrainer(() => import('./features/examples-trainer.js'), ({ ExamplesTrainer }) => {
  const t = new ExamplesTrainer({ max: Settings.get('mathMax') });
  t.onRangeChange = onRange('examples');
  /** «Покажи на промені»: the number line opens with this example; «← До прикладу» brings the child back. */
  t.onShowOnLine = (ex) => lineTrainer.when((line) => {
    line.showExample(ex);
    app.lineFromExample = true;
    navigate('#/math/line');
  });
  return t;
});
const countTrainer = lazyTrainer(() => import('./features/count-trainer.js'), ({ CountTrainer }) => {
  const t = new CountTrainer({ max: Settings.get('mathMax') });
  t.onRangeChange = onRange('count');
  return t;
});
const neighborsTrainer = lazyTrainer(() => import('./features/neighbors-trainer.js'), ({ NeighborsTrainer }) => {
  const t = new NeighborsTrainer({ max: Settings.get('mathMax') });
  t.onRangeChange = onRange('neighbors');
  return t;
});
const shapesTrainer = lazyTrainer(() => import('./features/shapes-trainer.js'), ({ ShapesTrainer }) => {
  const t = new ShapesTrainer({ set: Settings.get('shapesSet') });
  t.onSetChange = (set) => {
    Settings.set({ shapesSet: set });
    revealWork('shapes', { onlyIfHidden: true });
  };
  return t;
});
const compareTrainer = lazyTrainer(() => import('./features/compare-trainer.js'), ({ CompareTrainer }) => {
  const t = new CompareTrainer({ max: Settings.get('mathMax') });
  t.onRangeChange = onRange('compare');
  return t;
});
const bondsTrainer = lazyTrainer(() => import('./features/bonds-trainer.js'), ({ BondsTrainer }) => new BondsTrainer());
const scalesTrainer = lazyTrainer(() => import('./features/scales-trainer.js'), ({ ScalesTrainer }) => {
  const t = new ScalesTrainer({ kind: Settings.get('scalesWeights') });
  t.onKind = (kind) => {
    Settings.set({ scalesWeights: kind });
    revealWork('scales', { onlyIfHidden: true });
  };
  return t;
});
const schulteTrainer = lazyTrainer(() => import('./features/schulte-trainer.js'), ({ SchulteTrainer }) => {
  const t = new SchulteTrainer({ size: Settings.get('schulteSize'), order: Settings.get('schulteOrder'), step: Settings.get('schulteStep') });
  t.onMode = ({ size, order, step }) => {
    Settings.set({ schulteSize: size, schulteOrder: order, schulteStep: step });
    revealWork('schulte', { onlyIfHidden: true });
  };
  return t;
});
const sfTrainer = lazyTrainer(() => import('./features/script-find.js'), ({ ScriptFindTrainer }) => {
  const t = new ScriptFindTrainer({ caseMode: Settings.get('sfCase'), order: Settings.get('sfOrder') });
  t.onMode = ({ caseMode, order }) => {
    Settings.set({ sfCase: caseMode, sfOrder: order });
    revealWork('scriptfind', { onlyIfHidden: true });
  };
  return t;
});
const similarTrainer = lazyTrainer(() => import('./features/similar-trainer.js'), ({ SimilarTrainer }) => {
  const t = new SimilarTrainer({
    pairId: Settings.get('similarPair'),
    ownIds: () => (Array.isArray(Settings.get('similarOwn')) ? Settings.get('similarOwn') : []),
    saveOwnIds: (ids) => Settings.set({ similarOwn: ids }),
    noticedIds: () => Confusions.often().map((e) => e.id),
  });
  // the pair is in the address: back and forward go between pairs
  t.onPair = (id) => { Settings.set({ similarPair: id }); history.replaceState(null, '', `#/similar/${encodeURIComponent(id)}`); };
  return t;
});
const speechSounds = () => cleanSpeechSounds(Settings.get('speechSounds'));
/** «Вимова» is in use: the grown-up picked the sounds, or the child practised there. */
const speechInUse = () => Array.isArray(Settings.get('speechSounds')) || Object.keys(SpeechProgress.stats()).length > 0;
/** The child's sounds in «Читання» and «Письмо»: while «Вимова» is in use, unless switched off. */
const readingFavor = () => (speechInUse() && Settings.get('speechInReading') !== false ? speechSounds() : []);
ReadingBag.favor(readingFavor());
const mirrorTrainer = lazyTrainer(() => import('./features/speech-mirror.js'), ({ SpeechMirrorTrainer }) => {
  const t = new SpeechMirrorTrainer({ sounds: speechSounds, mode: Settings.get('speechMirrorMode') });
  // the sound is in the address: back and forward go between sounds
  t.onChange = () => {
    Settings.set({ speechMirrorMode: t.mode });
    history.replaceState(null, '', `#/speech/mirror/${encodeURIComponent(t.sound)}${app.speechLesson ? '/lesson' : ''}`);
    document.body.dataset.route = location.hash;
  };
  // «Вимова» as a lesson step: the round done is the step done; «Далі в уроці: …» leads on
  t.onRoundDone = () => {
    if (!app.speechLesson || app.screen !== 'speechmirror') return;
    LessonRun.mark('speech');
    renderLessonSteps();
    const plan = currentPlan();
    setNextText(t, nextStepLabel(plan, plan.findIndex((st) => st.id === 'speech')));
  };
  t.onRoundEnd = () => {
    if (!app.speechLesson || app.screen !== 'speechmirror') return false;
    goNextLessonStep('speech');
    return true;
  };
  return t;
});
const backchainTrainer = lazyTrainer(() => Promise.all([import('./features/speech-backchain.js'), import('./data/speech.js')]), ([{ SpeechBackchainTrainer }, { normalizeSpeechWord }]) => {
  const speechOwnWords = () => (Array.isArray(Settings.get('speechOwnWords')) ? Settings.get('speechOwnWords') : [])
    .filter((w) => normalizeSpeechWord(w) === w);
  const t = new SpeechBackchainTrainer({
    sounds: speechSounds,
    ownWords: speechOwnWords,
    saveOwnWords: (words) => Settings.set({ speechOwnWords: words }),
    source: Settings.get('speechWordSource'),
  });
  t.onChange = () => Settings.set({ speechWordSource: t.source });
  return t;
});
const clusterTrainer = lazyTrainer(() => import('./features/speech-cluster.js'), ({ SpeechClusterTrainer }) => {
  const t = new SpeechClusterTrainer({ sounds: speechSounds, cluster: Settings.get('speechCluster') });
  // the cluster is in the address: back and forward go between clusters
  t.onChange = () => {
    Settings.set({ speechCluster: t.cluster });
    history.replaceState(null, '', `#/speech/cluster/${encodeURIComponent(t.cluster)}`);
  };
  return t;
});
const soundTrainer = lazyTrainer(() => import('./features/speech-sound.js'), ({ SpeechSoundTrainer }) => {
  const t = new SpeechSoundTrainer({ sounds: speechSounds, mode: Settings.get('speechSoundMode') });
  t.onChange = () => {
    Settings.set({ speechSoundMode: t.mode });
    history.replaceState(null, '', `#/speech/sound/${encodeURIComponent(t.sound)}`);
  };
  return t;
});
const writeTrainer = lazyTrainer(() => Promise.all([import('./features/write-trainer.js'), import('./data/write.js')]), ([{ WriteTrainer }, { parseWriteWords }]) => {
  const t = new WriteTrainer({
    caseMode: Settings.get('writeCase'), order: Settings.get('writeOrder'), show: Settings.get('writeShow'), kind: Settings.get('writeKind'), line: Settings.get('writeLine'),
    learned: () => learnedLetters(),
    sounds: () => readingFavor(),
    sampling: () => Settings.get('writeSamples') === true,
    strict: () => Settings.get('writeStrict') === true,
    ownWords: () => {
      const list = Settings.get('writeOwnWords');
      return Array.isArray(list) ? parseWriteWords(list.filter((w) => typeof w === 'string').join(' ')).words : [];
    },
    saveOwnWords: (words) => Settings.set({ writeOwnWords: words }),
  });
  t.onMode = ({ kind, caseMode, order, show, line }) => {
    Settings.set({ writeKind: kind, writeCase: caseMode, writeOrder: order, writeShow: show, writeLine: line });
    revealWork('write', { onlyIfHidden: true });
  };
  // «Напиши» as a lesson step: the round done is the step done; «Далі в уроці: …» leads on
  t.onRoundDone = () => {
    if (!app.writeLesson || app.screen !== 'write') return;
    LessonRun.mark('write');
    renderLessonSteps();
    const plan = currentPlan();
    setNextText(t, nextStepLabel(plan, plan.findIndex((st) => st.id === 'write')));
  };
  t.onRoundEnd = () => {
    if (!app.writeLesson || app.screen !== 'write') return false;
    setNextText(t, '🔁 Ще раз');
    goNextLessonStep('write');
    return true;
  };
  return t;
});
const tongueTrainer = new TongueTrainer();
// in a lesson step another rhyme stays in the lesson
tongueTrainer.onOpen = (letter, n) => { location.hash = `#/say/${encodeURIComponent(letter.toLowerCase())}${n ? `/${n}` : ''}${app.tongueLesson ? '/lesson' : ''}`; };
const blendTrainer = new BlendTrainer();
const ladderTrainer = new LadderTrainer();
const syllableWordTrainer = new SyllableWordTrainer();
const pictureTrainer = new PictureTrainer();
const dictationTrainer = new DictationTrainer();
const sentenceTrainer = new SentenceTrainer();
const animatedByStep = { upper: upperTrainer, lower: lowerTrainer, words: wordTrainer };
const panelByStep = {
  upper: $('panel-stage-1'), lower: $('panel-stage-2'), forms: $('panel-stage-3'), game: $('panel-stage-game'), words: $('panel-stage-4'),
};

// Apply previously saved settings
speechManager.onToggle = (enabled) => { Settings.set({ sound: enabled }); syncSettingsUI(); };
if (!Settings.get('sound')) speechManager.setEnabled(false);
const speedTrainers = [upperTrainer, lowerTrainer, digitTrainer];
speedTrainers.forEach((t) => { t.setSlowMode(Settings.get('slow')); t.onSpeedChange = (slow) => applySpeed(slow); });
function applySpeed(slow) {
  Settings.set({ slow });
  speedTrainers.forEach((t) => t.setSlowMode(slow));
  lineTrainer.now?.setSlowMode(slow);
  syncSettingsUI();
}

// ---------- Letter sequence ----------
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
/** The steps of the active lesson (see data/lesson-plan.js); [] — no lesson. */
function currentPlan() {
  const lesson = activeLesson();
  if (!lesson) return [];
  return lessonPlan(lesson, { twisterLetter: lesson.letters.find((ch) => twisterOf(ch)) || null });
}
/** The step of the plan the screen is (-1: not a step of the lesson). */
const currentStepIndex = () => stepOfRoute(currentPlan(), parseHash(location.hash, isKnownLetter), activeLesson()?.letters || []);

/** The steps done in this run of the lesson (kept for the browser tab, as the order of its words). */
const LESSON_DONE_KEY = 'abetka-lesson-done-v1';
const LessonRun = {
  read() {
    try { return JSON.parse(sessionStorage.getItem(LESSON_DONE_KEY) || 'null') || {}; } catch (e) { return {}; }
  },
  done(id = activeLesson()?.id) {
    const run = LessonRun.read();
    return run.id === id && Array.isArray(run.done) ? run.done : [];
  },
  mark(part) {
    const id = activeLesson()?.id;
    if (!id) return;
    const done = LessonRun.done(id);
    if (!done.includes(part)) done.push(part);
    try { sessionStorage.setItem(LESSON_DONE_KEY, JSON.stringify({ id, done })); } catch (e) { /* ignore */ }
  },
  reset() {
    try { sessionStorage.setItem(LESSON_DONE_KEY, JSON.stringify({ id: activeLesson()?.id || null, done: [] })); } catch (e) { /* ignore */ }
  },
};

/** The step after the given part: open it, or end the lesson after the last one. */
function goNextLessonStep(part) {
  const plan = currentPlan();
  const index = plan.findIndex((st) => st.id === part);
  LessonRun.mark(part);
  renderLessonSteps();
  const next = nextStep(plan, index);
  if (next) navigate(next.href);
  else showLessonDone();
}

const isLastLessonLetter = () => {
  const l = activeLesson();
  return !l || l.letters.indexOf(app.letter) >= l.letters.length - 1;
};
/** Is the word on the screen the last of the letter's (or the lesson's) words? */
const isLastLessonWord = () => {
  const ws = wordTrainer.words || [];
  return ws.indexOf(wordTrainer.word) >= ws.length - 1;
};

// ---------- Navigation ----------
const goStep = (step) => navigate(letterHref(app.letter, step));
const goLetter = (ch, step = app.step, { replace = false } = {}) => navigate(letterHref(ch, step), { replace });

/** The header names the section the child is in, as its tab does («Літери», «Читання»…), or the app name. */
function showSection(key) {
  const section = SECTIONS[key];
  $('brand-title').textContent = section.title;
  $('brand-badge').textContent = section.badge;
  $('app-header').dataset.section = key;
}

/** The page keeps where it is when something on it gets shorter under a child scrolled to its end. */
const scrollKeeper = keepScrollOnShrink($('main'));

function render() {
  // the route drawn last (tests wait for it after a navigation)
  document.body.dataset.route = location.hash;
  scrollKeeper.release();
  const route = parseHash(location.hash, isKnownLetter);
  const isFirstRender = app.screen === null;
  const screenChanged = route.screen !== app.screen;
  // the child's sounds for the next reading round (practised just now in «Вимова» counts too)
  if (screenChanged) ReadingBag.favor(readingFavor());

  document.querySelectorAll('.screen').forEach((el) => { el.hidden = el.dataset.screen !== route.screen; });
  // the tab of the section stays current on every screen of it: «Літери» while a letter is open, «Батькам» on the stats…
  const tab = tabOf(route.screen);
  document.querySelectorAll('[data-nav]').forEach((el) => {
    if (el.dataset.nav === tab) el.setAttribute('aria-current', 'page');
    else el.removeAttribute('aria-current');
  });
  // «Продовжити»: where the child was in maths and in reading
  rememberMath(route);
  rememberReading(route);

  if (route.screen !== 'digit') digitTrainer.stopLoop();
  if (route.screen !== 'numline') lineTrainer.now?.stopLoop();
  if (route.screen === 'letter') {
    const letterChanged = route.letter !== app.letter;
    const stepChanged = route.step !== app.step || screenChanged;
    app.screen = 'letter';
    if (letterChanged) applyLetter(route.letter);
    app.step = route.step;
    showStep(route.step, letterChanged || stepChanged);
    syncSwipeTip();
    Settings.set({ lastLetter: app.letter, lastStep: app.step });
    document.title = pageTitle('letter', `${STEP_TITLES[app.step]} — ${letterName(app.letter)}`);
    if (stepChanged || letterChanged) revealWork(route.step, { smooth: !isFirstRender });
  } else if (route.screen === 'examples') {
    app.screen = 'examples';
    app.lineFromExample = false;
    document.title = pageTitle('examples', 'Приклади');
    if (screenChanged) {
      stopAllExercises();
      const smooth = !isFirstRender;
      examplesTrainer.when((t, late) => {
        if (app.screen !== 'examples') return;
        // «10 / 20» is one setting for the number line and the examples
        t.setRange(Settings.get('mathMax'));
        t.ask();
        revealWork('examples', { smooth, now: late });
      });
    }
  } else if (route.screen === 'count') {
    app.screen = 'count';
    document.title = pageTitle('count', 'Лічба');
    if (screenChanged) {
      stopAllExercises();
      const smooth = !isFirstRender;
      countTrainer.when((t, late) => {
        if (app.screen !== 'count') return;
        t.setRange(Settings.get('mathMax'));
        t.ask();
        revealWork('count', { smooth, now: late });
      });
    }
  } else if (route.screen === 'neighbors') {
    app.screen = 'neighbors';
    document.title = pageTitle('neighbors', 'Сусіди числа');
    if (screenChanged) {
      stopAllExercises();
      const smooth = !isFirstRender;
      neighborsTrainer.when((t, late) => {
        if (app.screen !== 'neighbors') return;
        t.setRange(Settings.get('mathMax'));
        t.ask();
        revealWork('neighbors', { smooth, now: late });
      });
    }
  } else if (route.screen === 'shapes') {
    app.screen = 'shapes';
    document.title = pageTitle('shapes', 'Фігури');
    if (screenChanged) {
      stopAllExercises();
      const smooth = !isFirstRender;
      shapesTrainer.when((t, late) => {
        if (app.screen !== 'shapes') return;
        t.ask();
        revealWork('shapes', { smooth, now: late });
      });
    }
  } else if (route.screen === 'compare') {
    app.screen = 'compare';
    document.title = pageTitle('compare', 'Порівняння');
    if (screenChanged) {
      stopAllExercises();
      const smooth = !isFirstRender;
      compareTrainer.when((t, late) => {
        if (app.screen !== 'compare') return;
        t.setRange(Settings.get('mathMax'));
        t.ask();
        revealWork('compare', { smooth, now: late });
      });
    }
  } else if (route.screen === 'scales') {
    app.screen = 'scales';
    document.title = pageTitle('scales', 'Склад числа: терези');
    if (screenChanged) {
      stopAllExercises();
      const smooth = !isFirstRender;
      scalesTrainer.when((t, late) => {
        if (app.screen !== 'scales') return;
        t.ask();
        revealWork('scales', { smooth, now: late });
      });
    }
  } else if (route.screen === 'bonds') {
    app.screen = 'bonds';
    document.title = pageTitle('bonds', 'Склад числа');
    if (screenChanged) {
      stopAllExercises();
      const smooth = !isFirstRender;
      bondsTrainer.when((t, late) => {
        if (app.screen !== 'bonds') return;
        t.ask();
        revealWork('bonds', { smooth, now: late });
      });
    }
  } else if (route.screen === 'tongue') {
    // #/say opens the rhyme left last time (or the first one not done); #/say/м — a rhyme of М, #/say/м/3 — the third
    const key = route.letter ? `${route.letter}${route.n || ''}` : Settings.get('tongueLetter');
    const open = tongueTrainer.twister;
    const changed = screenChanged || !open
      || (route.letter ? (route.n ? open.id !== key : open.letter !== route.letter) : open.id !== twisterOf(key)?.id);
    app.screen = 'tongue';
    const twLesson = Boolean(route.lesson) && inLesson();
    if (twLesson !== app.tongueLesson) {
      app.tongueLesson = twLesson;
      setNextText(tongueTrainer, 'Далі');
    }
    if (changed) {
      stopAllExercises();
      Settings.set({ tongueLetter: tongueTrainer.open(key) });
      tongueTrainer.ask();
      revealWork('tongue', { smooth: !isFirstRender });
    }
    const { letter: twLetter, n: twN, count: twCount } = tongueTrainer.twister;
    document.title = pageTitle('tongue', `Чистомовка на ${twLetter}, ${twN} з ${twCount}`);
  } else if (route.screen === 'scriptfind') {
    app.screen = 'scriptfind';
    document.title = pageTitle('scriptfind', 'Писані літери');
    if (screenChanged) {
      stopAllExercises();
      const smooth = !isFirstRender;
      sfTrainer.when((t, late) => {
        if (app.screen !== 'scriptfind') return;
        t.ask();
        revealWork('scriptfind', { smooth, now: late });
      });
    }
  } else if (route.screen === 'similar') {
    app.screen = 'similar';
    document.title = pageTitle('similar', 'Схожі літери');
    const wanted = route.pair || null;
    if (screenChanged || (wanted && wanted !== similarTrainer.now?.pair.id)) {
      stopAllExercises();
      const smooth = !isFirstRender;
      similarTrainer.when((t, late) => {
        if (app.screen !== 'similar') return;
        t.loadOwn();
        if (wanted && t.setPair(wanted)) Settings.set({ similarPair: t.pair.id });
        t.ask();
        revealWork('similar', { smooth, now: late });
      });
    }
  } else if (route.screen === 'speechmirror') {
    app.screen = 'speechmirror';
    document.title = pageTitle('speechmirror', 'Туди й назад');
    const wanted = route.sound || null;
    const lesson = Boolean(route.lesson) && inLesson();
    const lessonChanged = lesson !== app.speechLesson;
    app.speechLesson = lesson;
    if (screenChanged || lessonChanged || (wanted && wanted !== mirrorTrainer.now?.sound)) {
      stopAllExercises();
      const smooth = !isFirstRender;
      mirrorTrainer.when((t, late) => {
        if (app.screen !== 'speechmirror') return;
        if (wanted) t.sound = wanted;
        t.start();
        revealWork('speechmirror', { smooth, now: late });
      });
    }
  } else if (route.screen === 'speechword') {
    app.screen = 'speechword';
    document.title = pageTitle('speechword', 'Слово з кінця');
    if (screenChanged) {
      stopAllExercises();
      const smooth = !isFirstRender;
      backchainTrainer.when((t, late) => {
        if (app.screen !== 'speechword') return;
        t.start();
        revealWork('speechword', { smooth, now: late });
      });
    }
  } else if (route.screen === 'speechcluster') {
    app.screen = 'speechcluster';
    document.title = pageTitle('speechcluster', 'Будуємо збіг');
    const wanted = route.cluster || null;
    if (screenChanged || (wanted && wanted !== clusterTrainer.now?.cluster)) {
      stopAllExercises();
      const smooth = !isFirstRender;
      clusterTrainer.when((t, late) => {
        if (app.screen !== 'speechcluster') return;
        if (wanted) t.cluster = wanted;
        t.start();
        revealWork('speechcluster', { smooth, now: late });
      });
    }
  } else if (route.screen === 'speechsound') {
    app.screen = 'speechsound';
    document.title = pageTitle('speechsound', 'Не губимо звук');
    const wanted = route.sound || null;
    if (screenChanged || (wanted && wanted !== soundTrainer.now?.sound)) {
      stopAllExercises();
      const smooth = !isFirstRender;
      soundTrainer.when((t, late) => {
        if (app.screen !== 'speechsound') return;
        if (wanted) t.sound = wanted;
        t.start();
        revealWork('speechsound', { smooth, now: late });
      });
    }
  } else if (route.screen === 'write') {
    app.screen = 'write';
    document.title = pageTitle('write', 'Письмо');
    // «Напиши» of the active lesson: its letters and words; out of it, the child's own choice again
    const lesson = Boolean(route.lesson && activeLesson());
    if (screenChanged || lesson !== app.writeLesson) {
      stopAllExercises();
      const wasLesson = app.writeLesson;
      app.writeLesson = lesson;
      const smooth = !isFirstRender;
      writeTrainer.when((t, late) => {
        if (app.screen !== 'write' || app.writeLesson !== lesson) return;
        if (lesson) t.startLesson(activeLesson());
        else if (wasLesson) { t.endLesson(); setNextText(t, '🔁 Ще раз'); }
        t.ask();
        revealWork('write', { smooth, now: late });
      });
    }
  } else if (route.screen === 'schulte') {
    app.screen = 'schulte';
    document.title = pageTitle('schulte', 'Таблиця Шульте');
    if (screenChanged) {
      stopAllExercises();
      const smooth = !isFirstRender;
      schulteTrainer.when((t, late) => {
        if (app.screen !== 'schulte') return;
        t.ask();
        revealWork('schulte', { smooth, now: late });
      });
    }
  } else if (['reading', 'ladder', 'sylwords', 'pictures', 'sentences', 'dictation'].includes(route.screen)) {
    const [trainer, title] = {
      // the exercise's own name: the section («Читання») follows it in the page title
      reading: [blendTrainer, 'Склади'],
      ladder: [ladderTrainer, 'Драбинка слів'],
      sylwords: [syllableWordTrainer, 'Слово по складах'],
      pictures: [pictureTrainer, 'Знайди картинку'],
      sentences: [sentenceTrainer, 'Речення'],
      dictation: [dictationTrainer, 'Диктант'],
    }[route.screen];
    app.screen = route.screen;
    const item = ['pictures', 'dictation'].includes(route.screen) ? undefined : route.item;
    // a step of the active lesson: its letters (without a lesson, the usual exercise)
    const lesson = Boolean(route.lesson) && inLesson();
    document.title = pageTitle(route.screen, route.letter ? `${title} з літерою ${route.letter}` : lesson ? `${title} — урок` : title);
    // the same screen with another item of a lesson or another letter to read: start again with it
    if (screenChanged || item !== app.readingItem || route.letter !== app.readingLetter || lesson !== app.readingLesson) {
      app.readingItem = item;
      app.readingLetter = route.letter;
      app.readingLesson = lesson;
      stopAllExercises();
      // «Що читаємо» opens when asked, not by itself on another exercise
      if (screenChanged) setSourceOpen(false);
      applyReadingLetters();
      trainer.lessonMode = lesson;
      setNextText(trainer, 'Далі');
      // a step opened again after its round: a new round
      if (lesson && trainer.done && trainer.index === trainer.round.length - 1) trainer.newRound();
      trainer.ask();
      revealWork(route.screen, { smooth: !isFirstRender });
    }
  } else if (route.screen === 'numline') {
    app.screen = 'numline';
    // opened from «Приклади» with that example: a way back to it
    $('btn-line-back-example').hidden = !app.lineFromExample;
    document.title = pageTitle('numline', 'Числовий промінь');
    if (screenChanged) {
      stopAllExercises();
      const smooth = !isFirstRender;
      lineTrainer.when((t, late) => {
        if (app.screen !== 'numline') return;
        if (!app.lineFromExample) t.setRange(Settings.get('mathMax'));
        t.restart();
        revealWork('numline', { smooth, now: late });
      });
    }
  } else if (route.screen === 'digit') {
    const digitChanged = route.digit !== app.digit;
    if (digitChanged || screenChanged) stopAllExercises();
    app.screen = 'digit';
    if (digitChanged || screenChanged) applyDigit(route.digit);
    document.title = pageTitle('digit', `Цифра ${app.digit}`);
    if (digitChanged || screenChanged) revealWork('digit', { smooth: !isFirstRender });
  } else {
    app.screen = route.screen;
    app.lineFromExample = false;
    stopAllExercises();
    if (route.screen === 'home') renderHome();
    if (route.screen === 'lessons') renderLessonList();
    if (route.screen === 'settings') syncSettingsUI();
    if (route.screen === 'own') syncOwnUI();
    if (route.screen === 'pick') syllablePicker.open();
    if (route.screen === 'pickwords') wordPicker.open();
    if (route.screen === 'picksentences') sentencePicker.open();
    if (route.screen === 'math' || route.screen === 'digits') renderMath();
    if (route.screen === 'voicecheck') renderVoiceCheck($('voicecheck-groups'), $('voicecheck-voice-name'));
    if (route.screen === 'stats') renderStats();
    if (route.screen === 'speech') renderSpeechHome();
    if (route.screen === 'sounds') renderSoundsPicker();
    document.title = pageTitle(route.screen, { home: 'Літери', digits: 'Цифри', parents: 'Батькам', own: 'Свої склади й слова', lessons: 'Уроки', settings: 'Налаштування', voicecheck: 'Перевірка голосу', speech: 'Вимова', stats: 'Успіхи дитини', sounds: 'Звуки для «Вимови»', pick: 'Свої склади', pickwords: 'Свої слова', picksentences: 'Свої речення' }[route.screen]);
    if (screenChanged) window.scrollTo({ top: 0 });
  }
  renderLessonSteps();
  placeToday(app.screen);
  daily.update(location.hash, app.screen);
  showSection(sectionOf(app.screen));
  // the counter in the header counts letters: it is shown only in «Літери»
  // the letters learned: on the home of «Літери» and on a letter's screens — elsewhere in the section («Письмо» has its
  // own «0 / 33» of the tasks, «Вимова» is about sounds) it was a second count that meant another thing
  $('progress-counter').hidden = !['home', 'letter'].includes(app.screen);
  updateBarLetterNav();
  // After switching screens move focus to the content start (keyboard and screen reader users)
  if (screenChanged && !isFirstRender) $('main').focus({ preventScroll: true });
}

/**
 * Scrolls the active task into view, so a child does not have to scroll by hand: from the mode buttons
 * (or the top of the card) down to the "Next" button. If the whole task fits on the screen with the
 * page scrolled to the top, the page stays at the top (letter bar and steps stay visible).
 * onlyIfHidden: leave the page as it is when the task is already fully visible (mode switches).
 */
const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
function revealWork(step = app.step, { smooth = true, onlyIfHidden = false, now = false } = {}) {
  // the maths screens have one task each: the digit or the number line
  const single = { digit: 'panel-stage-digit', numline: 'panel-numline', count: 'panel-count', neighbors: 'panel-neighbors', shapes: 'panel-shapes', examples: 'panel-examples', compare: 'panel-compare', bonds: 'panel-bonds', scales: 'panel-scales', schulte: 'panel-schulte', scriptfind: 'panel-scriptfind', similar: 'panel-similar', speechmirror: 'panel-speechmirror', speechword: 'panel-speechword', speechcluster: 'panel-speechcluster', speechsound: 'panel-speechsound', write: 'panel-write', tongue: 'panel-tongue', reading: 'panel-reading', ladder: 'panel-ladder', sylwords: 'panel-sylwords', pictures: 'panel-pictures', sentences: 'panel-sentences', dictation: 'panel-dictation' }[step];
  const panel = single ? $(single) : panelByStep[step];
  if (!panel) return;
  // after the layout of a screen just shown; `now`: it was laid out already (an exercise loaded later)
  const run = () => {
    if (single ? app.screen !== step : (app.screen !== 'letter' || app.step !== step)) return;
    // never scroll the page while a finger is writing on the canvas
    if (document.querySelector('.pen-down')) return;
    // a step of a lesson: from its steps, so the child sees where in the lesson they are
    const steps = $('lesson-steps');
    const work = panel.querySelector('[data-work-start]') || panel.querySelector('.trainer-card') || panel;
    const end = panel.querySelector('[data-work-end]') || panel;
    // the bar of «Заняття на 5 хвилин» sticks under the header: the task starts under both
    const dailyBar = $('daily-bar');
    const headerH = (document.querySelector('.app-bar')?.offsetHeight || 0) + (dailyBar.hidden ? 0 : dailyBar.offsetHeight + 6);
    const tabH = document.querySelector('.tab-bar')?.offsetHeight || 0;
    const viewTop = headerH;
    const viewBottom = window.innerHeight - tabH;
    // a reading exercise: from the switcher of the exercises when the task fits under it too (10 px above it, a few
    // below the task), so the child sees where they are and can go to another one; «Що читаємо» is a scroll up
    const modes = single && $(`screen-${step}`)?.querySelector('.reading-modes');
    const withModes = modes?.offsetParent
      && Math.round(end.getBoundingClientRect().bottom - modes.getBoundingClientRect().top) + 12 <= viewBottom - viewTop;
    // in the two-column layout (landscape) the canvas can end lower than the buttons
    const canvas = panel.querySelector('.canvas-wrapper');
    const endBottom = Math.max(end.getBoundingClientRect().bottom, canvas ? canvas.getBoundingClientRect().bottom : 0);
    // a step of a letter: from the highest of the letter's bar (which letter, ‹ ›), the lesson strip and the steps
    // («1 Велика … 5 Слова») with which the task still fits — so the child sees where they are; else from the task
    const fits = (el) => el && !el.hidden && el.offsetParent && Math.round(endBottom - el.getBoundingClientRect().top) + 12 <= viewBottom - viewTop;
    const letterTop = !single && [$('screen-letter').querySelector('.letter-bar'), $('lesson-banner'), $('stepper')].find(fits);
    const start = (single && !steps.hidden && steps) || (withModes && modes) || letterTop || work;
    const startRect = start.getBoundingClientRect();
    if (onlyIfHidden && startRect.top >= viewTop && endBottom <= viewBottom) return;
    const startY = startRect.top + window.scrollY;
    const endY = endBottom + window.scrollY;
    // fits from the top of the page → keep the page at the top; otherwise the task starts under the header
    const top = endY + 12 <= viewBottom ? 0 : Math.max(0, startY - headerH - 10);
    if (Math.abs(window.scrollY - top) < 2) return;
    window.scrollTo({ top, behavior: smooth && !reducedMotion?.matches ? 'smooth' : 'auto' });
  };
  if (now) run(); else requestAnimationFrame(run);
}

function stopAllExercises() {
  speechManager.stop();
  blendTrainer.stopSound();
  Object.values(animatedByStep).forEach((t) => t.stopLoop());
  digitTrainer.stopLoop();
  lineTrainer.now?.stopLoop();
  schulteTrainer.now?.stop();
  sfTrainer.now?.stop();
  writeTrainer.now?.stop();
  similarTrainer.now?.stop();
  mirrorTrainer.now?.stop();
  backchainTrainer.now?.stop();
  clusterTrainer.now?.stop();
  soundTrainer.now?.stop();
  tongueTrainer.stop();
}

function showStep(step, restart) {
  Object.entries(panelByStep).forEach(([key, panel]) => panel.classList.toggle('active', key === step));
  document.querySelectorAll('#stepper .step').forEach((el) => {
    el.href = letterHref(app.letter, el.dataset.step);
    if (el.dataset.step === step) el.setAttribute('aria-current', 'step'); else el.removeAttribute('aria-current');
  });
  updateBarLetterNav();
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
  $('btn-letter-info').setAttribute('aria-label', `${letterName(ch)}, ${typeEl.textContent}. Скільки разів практикувалась`);
  $('step-label-upper').textContent = ch === 'Ь' ? 'Великий' : 'Велика';
  $('step-label-lower').textContent = ch === 'Ь' ? 'Малий' : 'Маленька';
  const readBtn = $('btn-read-letter');
  readBtn.hidden = !canReadWith(ch, learnedLetters());
  readBtn.href = readWithHref(ch, readWithScreen(ch, learnedLetters()));
  readBtn.textContent = `📖 Читай з ${ch}`;
  $('letter-more-title').textContent = `Ще з літерою ${ch === 'Ь' ? 'ь' : ch}:`;
  const sayBtn = $('btn-say-letter');
  sayBtn.hidden = !twisterOf(ch);
  sayBtn.href = `#/say/${encodeURIComponent(ch.toLowerCase())}`;
  upperTrainer.setStageNextLabel(ch === 'Ь' ? 'Далі: малий ь' : `Далі: маленька ${lower}`);
  lowerTrainer.setStageNextLabel('Далі: порівняй');
  updateNextLabels();
}

/** After the game of the last letter: the lesson's words (as before), or its next step. */
const lessonHasWords = () => currentPlan().some((st) => st.id === 'words');
function afterLettersLabel() {
  if (lessonHasWords()) return 'Далі: слова уроку';
  const plan = currentPlan();
  return nextStepLabel(plan, plan.findIndex((st) => st.id === 'letters'));
}
/** After the last word: the next step, or the end of the lesson. */
function afterWordsLabel() {
  const plan = currentPlan();
  return nextStepLabel(plan, plan.findIndex((st) => st.id === 'words'));
}

function updateNextLabels() {
  const gameLbl = $('text-next-letter-game');
  const wordsLbl = $('text-next-letter-words');
  if (inLesson()) {
    gameLbl.textContent = isLastLessonLetter() ? afterLettersLabel() : `Далі: літера ${neighbourLetter(1)}`;
    // On the last word of the last lesson letter the button ends the lesson instead of starting over
    const ws = wordTrainer.words || [];
    const idx = ws.indexOf(wordTrainer.word);
    wordTrainer.setStageNextLabel(isLastLessonWord() ? afterWordsLabel() : `Наступне слово: ${ws[idx + 1]}`);
  } else {
    gameLbl.textContent = 'Далі: слова';
    // the letter's words one after another, as in a lesson; after the last one — the next letter
    const ws = wordTrainer.words || [];
    const idx = ws.indexOf(wordTrainer.word);
    wordTrainer.setStageNextLabel(isLastLessonWord() ? `Наступна літера: ${neighbourLetter(1)}` : `Наступне слово: ${ws[idx + 1]}`);
  }
}

// "Next" buttons on every step
upperTrainer.onNextStage = () => goStep('lower');
lowerTrainer.onNextStage = () => goStep('forms');
$('btn-next-forms').addEventListener('click', () => goStep('game'));
$('btn-next-letter-game').addEventListener('click', () => {
  if (inLesson() && !isLastLessonLetter()) goLetter(neighbourLetter(1), 'upper');
  else if (inLesson() && lessonHasWords()) {
    LessonRun.mark('letters');
    goStep('words');
  } else if (inLesson()) goNextLessonStep('letters');
  else goStep('words');
});
// "Next" on the words step: watch → trace (see WordTrainer.goNext), then the next word or letter
$('btn-next-letter-words').addEventListener('click', () => wordTrainer.goNext());
wordTrainer.onNextStage = () => {
  if (inLesson()) {
    if (isLastLessonWord()) goNextLessonStep('words');
    else wordTrainer.stepWord(1);
    return;
  }
  if (!isLastLessonWord()) wordTrainer.stepWord(1);
  else goLetter(neighbourLetter(1), 'upper');
};
wordTrainer.onWordChange = () => {
  $('btn-next-letter-words').classList.remove('ready');
  updateNextLabels();
  // another word (picked, or "Next word" in a lesson): show where it is written
  if (app.screen === 'letter' && app.step === 'words') revealWork('words');
};
// a watched or traced word makes the "next" button pulse, as on the letter steps
wordTrainer.onWatched = () => $('btn-next-letter-words').classList.add('ready');
wordTrainer.onModeChange = () => {
  $('btn-next-letter-words').classList.remove('ready');
  revealWork('words', { onlyIfHidden: true });
};
// switching to «Штрихи» or «Обведи» keeps the canvas and "Next" on the screen
upperTrainer.onModeChange = () => revealWork('upper', { onlyIfHidden: true });
lowerTrainer.onModeChange = () => revealWork('lower', { onlyIfHidden: true });
wordTrainer.onFinished = () => $('btn-next-letter-words').classList.add('ready');
$('btn-prev-letter').addEventListener('click', () => goLetter(neighbourLetter(-1), app.step, { replace: true }));
$('btn-next-letter').addEventListener('click', () => goLetter(neighbourLetter(1), app.step, { replace: true }));

/* The letter's nav in the header: when a letter's screen is scrolled to its task, the letter's bar (‹ Мм ›) is
   above the screen or under the header, often with the steps («1 Велика … 5 Слова») — the child would not see which
   letter and step they are on, nor how to go to the next letter. Then the header shows them in short: ‹ Мм ① Велика ›;
   a tap on it scrolls back up. The bar under the header is hidden then (its buttons are in the header now: one set of
   them, and none a finger or a screen reader finds under the header). */
let barAbove = false;
function updateBarLetterNav() {
  const on = app.screen === 'letter' && barAbove;
  $('bar-letter-nav').hidden = !on;
  $('app-header').classList.toggle('letter-nav-on', on);
  $('screen-letter').querySelector('.letter-bar').classList.toggle('under-header', on);
  if (!on) return;
  const current = document.querySelector('#stepper .step[aria-current="step"]');
  const glyph = $('active-letter-badge').textContent;
  const dot = current?.querySelector('.step-dot').textContent ?? '';
  const label = current?.querySelector('.step-label').textContent ?? '';
  $('bar-letter-glyph').textContent = glyph;
  $('bar-letter-dot').textContent = dot;
  $('bar-letter-step').textContent = label;
  $('bar-letter').setAttribute('aria-label', `${glyph} ${dot} ${label} — до кроків літери`);
}
new IntersectionObserver(([entry]) => {
  // above: scrolled up under the header, even a part of it; below the screen does not count
  barAbove = entry.intersectionRatio < 1 && entry.boundingClientRect.top < entry.rootBounds.top;
  updateBarLetterNav();
}, { rootMargin: `-${$('app-header').offsetHeight}px 0px 0px 0px`, threshold: [0, 1] }).observe($('screen-letter').querySelector('.letter-bar'));
$('bar-prev-letter').addEventListener('click', () => $('btn-prev-letter').click());
$('bar-next-letter').addEventListener('click', () => $('btn-next-letter').click());
$('bar-letter').addEventListener('click', () => window.scrollTo({ top: 0, behavior: reducedMotion?.matches ? 'auto' : 'smooth' }));

// Mode toggles inside an exercise
document.querySelectorAll('.mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const stage = btn.dataset.stage;
    const letterTrainer = { 1: upperTrainer, 2: lowerTrainer, digit: digitTrainer }[stage];
    // letter steps keep the guided order (morph → strokes → trace) and update the buttons themselves
    if (letterTrainer) { letterTrainer.requestMode(btn.dataset.mode); return; }
    // the words step: «Обведи» opens after watching the word (WordTrainer.requestMode)
    wordTrainer.requestMode(btn.dataset.mode);
  });
});

// ---------- Progress ----------
[upperTrainer, lowerTrainer, formsAndGame].forEach((t) => { t.onProgress = () => refreshProgress(); });

function stepDone(step, ch = app.letter) {
  const p = ProgressStore.get(ch);
  if (step === 'upper') return p.upper > 0;
  if (step === 'lower') return p.lower > 0;
  if (step === 'game') return (p.game || []).length >= 4;
  return false;
}

function refreshProgress() {
  renderProgressCounter();
  document.querySelectorAll('#stepper .step').forEach((el) => {
    const done = stepDone(el.dataset.step);
    el.classList.toggle('done', done);
    el.setAttribute('aria-label', `Крок ${STEPS.indexOf(el.dataset.step) + 1}: ${el.querySelector('.step-label').textContent}${done ? ' — пройдено' : ''}`);
  });
  if (app.screen === 'home') renderHome();
  if (inLesson()) renderLessonStrip();
}

const timesLabel = (n) => `${numberUk(n)} ${pluralUk(n, ['раз', 'рази', 'разів'])}`;

/**
 * A letter button with its progress mark (a dot: started, ✓: done). count: also how many times it was written —
 * for the grown-up in «Поступ»; the child's screens show only the mark.
 */
function letterChip(ch, { href = letterHref(ch, 'upper'), small = false, active = false, count = false } = {}) {
  const a = document.createElement('a');
  const st = ProgressStore.status(ch);
  a.href = href;
  a.className = `letter-chip-btn type-${letterType(ch)}` + (small ? ' small' : '') + (active ? ' active' : '') + (st !== 'none' ? ` progress-${st}` : '');
  a.textContent = ch;
  // A small counter in the corner: how many times the letter was written in both forms
  const times = count ? ProgressStore.times(ch) : 0;
  if (times >= 1) {
    const badge = document.createElement('span');
    badge.className = 'chip-count';
    badge.setAttribute('aria-hidden', 'true');
    // at most two digits in the badge; the exact number is in the hint and in the letter's info sheet
    badge.textContent = times > 99 ? '99+' : String(times);
    a.appendChild(badge);
    a.title = `Написано ${timesLabel(times)}`;
  }
  const status = st === 'done' ? ', пройдено' : st === 'partial' ? ', почато' : '';
  const timesText = times >= 1 ? `, написано ${timesLabel(times)}` : '';
  a.setAttribute('aria-label', `${ch === 'Ь' ? 'Ь — знак м’якшення' : `Літера ${ch}`}${status}${timesText}`);
  if (active) a.setAttribute('aria-current', 'true');
  return a;
}

// ---------- Home ----------
// ---------- Reading ----------
/** Letters the child has started (written a form or played the game) — the reading uses them. */
const learnedLetters = () => UKRAINIAN_ALPHABET_ORDER.filter((ch) => ProgressStore.status(ch) !== 'none');

/**
 * The reading tabs: with one letter («Читай з літерою») they keep it, and an exercise with nothing of the letter
 * is not offered; otherwise they lead to the usual exercises.
 */
/** What each reading exercise takes from the material of one letter. */
const letterLists = (src) => ({ reading: src.open, ladder: src.ladder, sylwords: src.sylwords, pictures: src.pictures, sentences: src.sentences, dictation: src.dictation });

function updateReadingTabs(letterSrc, lesson = false) {
  const lists = letterSrc && letterLists(letterSrc);
  document.querySelectorAll('.reading-modes a').forEach((a) => {
    if (!a.dataset.href) a.dataset.href = a.getAttribute('href');
    const screen = parseHash(a.dataset.href).screen;
    // in a lesson the tabs stay in it: #/reading/pictures/lesson
    const href = lesson ? `${a.dataset.href}/lesson` : lists ? readWithHref(app.readingLetter, screen) : a.dataset.href;
    a.setAttribute('href', href);
    a.hidden = Boolean(lists) && !lists[screen].length;
  });
  // «Що читаємо» is about the usual exercises; with one letter «Склади» keeps it for the kind of syllables
  const keep = (screen) => screen === 'reading' && !lesson;
  document.querySelectorAll('.reading-source').forEach((el) => { el.hidden = Boolean(lists) && !keep(el.closest('.screen').dataset.screen); });
  document.querySelectorAll('.reading-source-title, .reading-source-panel .reading-letters').forEach((el) => { el.hidden = Boolean(lists); });
  if (lists && !keep(app.screen)) setSourceOpen(false);
  if (lists && !lesson) $('btn-source-reading').querySelector('.reading-source-value').textContent = `літера ${app.readingLetter}`;
}

/**
 * «Що читаємо: вивчені літери ▾» on each reading exercise: one place to choose what is read (the learned, all or
 * picked letters, or the own lists), pick the letters and the kind of syllables, and add one's own.
 */
let sourceOpen = false;
function setSourceOpen(open) {
  sourceOpen = open;
  document.querySelectorAll('.reading-source-btn').forEach((b) => b.setAttribute('aria-expanded', String(open)));
  document.querySelectorAll('.reading-source-panel').forEach((p) => { p.hidden = !open; });
}
/** What the button says is read now: «вивчені літери», «мої слова»… */
function renderSourceValue(mode) {
  document.querySelectorAll('.reading-source').forEach((box) => {
    const own = box.nextElementSibling.querySelector('[data-reading-letters="own"]').textContent.toLowerCase();
    box.querySelector('.reading-source-value').textContent = { learned: 'вивчені літери', all: 'усі літери', chosen: 'вибрані літери', own }[mode];
  });
}
document.querySelectorAll('.reading-source-btn').forEach((btn) => btn.addEventListener('click', () => setSourceOpen(!sourceOpen)));
document.querySelectorAll('.reading-source-done').forEach((btn) => btn.addEventListener('click', () => {
  setSourceOpen(false);
  btn.closest('.letter-bar').querySelector('.reading-source-btn').focus();
}));
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !sourceOpen) return;
  const panel = e.target.closest?.('.reading-source-panel');
  setSourceOpen(false);
  panel?.closest('.letter-bar').querySelector('.reading-source-btn').focus();
});

/** The letters the «Склади» slide reads, in alphabet order: those that can be picked for it. */
const SLIDE_LETTERS = UKRAINIAN_ALPHABET_ORDER.filter((ch) => [...BLEND_VOWELS, ...IOTATED_VOWELS, ...LONG_CONSONANTS, ...SHORT_CONSONANTS].includes(ch.toLowerCase()));
const isVowelLetter = (ch) => [...BLEND_VOWELS, ...IOTATED_VOWELS].includes(ch.toLowerCase());
/** The letters picked by a tap («Вибрані»), in alphabet order. */
const chosenLetters = () => {
  const saved = Settings.get('readingChosen');
  const set = new Set(Array.isArray(saved) ? saved : []);
  return SLIDE_LETTERS.filter((ch) => set.has(ch));
};
const blendKind = () => (BLEND_KINDS.includes(Settings.get('blendKind')) ? Settings.get('blendKind') : 'mix');

/**
 * «Склади»: where the syllables come from (the letters, or the own syllables, or one letter), the panel to change
 * them (letters by a tap, the kind of syllables) and what it says when the kind is not made of these letters.
 * letters — the letters read with now (null: not letters).
 */
function renderBlendSource({ mode, letters, letterSrc, own, source, fallback = false }) {
  const box = $('blend-source');
  box.hidden = Boolean(app.readingItem || app.readingLesson);
  if (box.hidden) return;
  const label = $('blend-from-label');
  const chips = $('blend-from-letters');
  chips.innerHTML = '';
  if (letterSrc) label.textContent = `Склади з літерою ${app.readingLetter}`;
  else if (own) label.textContent = `Мої склади: ${own}`;
  else {
    label.textContent = fallback ? 'Склади з літер:' : { learned: 'Склади з вивчених літер:', all: 'Склади з усіх літер:', chosen: 'Склади з вибраних літер:' }[mode] || 'Склади з літер:';
    const shown = SLIDE_LETTERS.filter((ch) => letters.some((l) => l.toUpperCase() === ch));
    for (const ch of shown) {
      const chip = document.createElement('span');
      chip.className = `blend-from-chip ${isVowelLetter(ch) ? 'is-vowel' : 'is-consonant'}`;
      chip.textContent = ch;
      chips.append(chip);
    }
    chips.setAttribute('aria-label', shown.join(', '));
  }
  // the letters can be picked when the syllables are made of letters
  $('blend-letters-part').hidden = Boolean(letterSrc || own);
  const grid = $('blend-letter-grid');
  if (!grid.children.length) {
    for (const ch of SLIDE_LETTERS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `blend-pick-letter ${isVowelLetter(ch) ? 'is-vowel' : 'is-consonant'}`;
      btn.textContent = ch;
      btn.dataset.letter = ch;
      btn.addEventListener('click', () => toggleBlendLetter(ch));
      grid.append(btn);
    }
  }
  const using = new Set((letters || []).map((l) => l.toUpperCase()));
  const picked = mode === 'chosen' ? new Set(chosenLetters()) : using;
  grid.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(picked.has(b.dataset.letter))));
  const kind = blendKind();
  setPressed(document.querySelectorAll('[data-blend-kind]'), (b) => b.dataset.blendKind === kind);
  // with the own syllables a kind none of them is cannot be picked
  document.querySelectorAll('[data-blend-kind]').forEach((b) => { b.disabled = Boolean(own) && !hasBlendKind(source, b.dataset.blendKind); });
  $('blend-kind-name').textContent = BLEND_KIND_NAME[kind];
  return kind === 'mix' ? Infinity : blendKindCount(source, kind);
}

/** A tap on a letter in «Що читаємо»: the syllables are read from the picked letters («Вибрані») from now on. */
function toggleBlendLetter(ch) {
  const mode = Settings.get('readingLetters');
  const from = mode === 'chosen' ? chosenLetters() : blendTrainer.letters.map((l) => l.toUpperCase());
  const next = from.includes(ch) ? from.filter((l) => l !== ch) : [...from, ch];
  Settings.set({ readingLetters: 'chosen', readingChosen: next });
  applyReadingLetters();
}

function applyReadingLetters() {
  const mode = ['all', 'own', 'chosen'].includes(Settings.get('readingLetters')) ? Settings.get('readingLetters') : 'learned';
  setPressed(document.querySelectorAll('[data-reading-letters]'), (b) => b.dataset.readingLetters === mode);
  renderSourceValue(mode);
  const all = { letters: UKRAINIAN_ALPHABET_ORDER, fallback: false };
  const learned = learnedLetters();
  const own = ownPools(OwnReading.get());
  const letterSrc = app.readingLetter ? letterSource(app.readingLetter, learned) : null;
  const lessonSrc = app.readingLesson && !letterSrc ? lessonSource(activeLesson().letters, learned) : null;
  updateReadingTabs(letterSrc || lessonSrc, Boolean(lessonSrc));
  // a lesson reads its own letters: own words are added out of it
  $('btn-dict-own').hidden = Boolean(lessonSrc);
  if (lessonSrc && !$('dict-own-form').hidden) dictationTrainer.toggleOwnForm(false);
  // «✏️ Додати своє» adds to the own lists: not while reading a lesson, a letter or one item
  ownAdds.forEach((a) => a.setAvailable(!lessonSrc && !letterSrc && !app.readingItem));
  // each exercise falls back to its own starter letters; only the open one makes its round (the reading «bag»
  // counts a word as shown when its round is made). own — what it takes from the parent's lists, and what it is
  const pairs = {
    reading: [blendTrainer, 'blend-note', readingLetters, own.syllables, 'складів'],
    ladder: [ladderTrainer, 'ladder-note', ladderLetters, own.ladder, 'слів'],
    sylwords: [syllableWordTrainer, 'sw-note', syllableWordLetters, own.sylwords, 'слів із двох складів і більше'],
    pictures: [pictureTrainer, 'pic-note', pictureLetters, own.pictures, 'слів із картинкою'],
    sentences: [sentenceTrainer, 'sent-note', sentenceLettersFor, own.sentences, 'речень'],
    dictation: [dictationTrainer, 'dict-note', dictationLetters, own.dictation, 'коротких слів (3–5 літер)'],
  };
  [pairs[app.screen]].filter(Boolean).forEach(([trainer, noteId, lettersOf, ownList, ownWhat]) => {
    const note = $(noteId);
    const why = $(`screen-${app.screen}`).querySelector('.reading-source-why');
    why.hidden = true;
    why.textContent = '';
    if (lessonSrc) {
      // a step of the lesson: the syllables, words and sentences of its letters
      const list = letterLists(lessonSrc)[app.screen];
      const lesson = activeLesson();
      note.textContent = list.length
        ? `Урок «${lesson.name}»: читаємо з ${lesson.letters.length > 1 ? 'літерами' : 'літерою'} ${lesson.letters.join(', ')}.`
        : `Для цієї вправи слів з літерами уроку ще немає — читаємо з вивчених літер.`;
      note.hidden = false;
      const src = list.length ? lessonSrc : lettersOf(learned).letters;
      if (trainer === blendTrainer) renderBlendSource({ mode });
      if (trainer === dictationTrainer) trainer.setLetters(src, list.length >= 3 ? null : [...learned, ...lesson.letters]);
      else trainer.setLetters(src, blendKind());
      return;
    }
    if (letterSrc) {
      // reading with one letter: its syllables and words, and the way back to it
      const back = document.createElement('a');
      // back to the step it was opened from — if that is this letter (the way back of a lesson word may be another)
      const from = app.readingReturn && parseHash(app.readingReturn, isKnownLetter);
      back.href = from && from.letter === app.readingLetter ? app.readingReturn : letterHref(app.readingLetter);
      back.className = 'reading-back';
      back.textContent = `↩ До літери ${app.readingLetter}`;
      const list = letterLists(letterSrc)[app.screen];
      note.textContent = list.length
        ? `Читаємо з літерою ${app.readingLetter}. `
        : `Для цієї вправи слів з літерою ${app.readingLetter} ще немає — читаємо з вивчених літер. `;
      note.append(back);
      note.hidden = false;
      const src = list.length ? letterSrc : lettersOf(learned).letters;
      if (trainer === blendTrainer) blendNote(note, renderBlendSource({ mode, letters: list.length ? null : src, letterSrc: list.length ? letterSrc : null, source: src }));
      // the dictation keeps to the letter (no top-up), unless there is nothing of it
      trainer.setLetters(src, trainer === dictationTrainer ? (list.length ? null : src) : blendKind());
      return;
    }
    if (app.readingItem) {
      // one word or syllable from the «Слова» step («📖 Прочитай»): just it, and the way back to it
      const back = document.createElement('a');
      back.href = app.readingReturn || '#/';
      back.className = 'reading-back';
      back.textContent = '↩ Назад до слова';
      note.textContent = `Читаємо «${app.readingItem}». `;
      note.append(back);
      note.hidden = false;
      if (trainer === blendTrainer) renderBlendSource({ mode });
      trainer.setLetters(singleSource(app.readingItem));
      return;
    }
    if (mode === 'own' && ownList.length) {
      note.hidden = true;
      note.textContent = '';
      const source = { own: true, ...own };
      if (trainer === blendTrainer) blendNote(note, renderBlendSource({ mode, own: `${ownList.length}`, source }), true);
      if (trainer === dictationTrainer) {
        // fewer own words than a round: all of them, and the rest of the round from the learned letters
        const fill = dictationLetters(learned).letters;
        const short = DICTATION_ROUND_SIZE - ownList.length;
        if (short > 0) {
          note.textContent = `Твоїх слів для диктанту: ${ownList.length}, ще ${short} — з вивчених літер.`;
          note.hidden = false;
        }
        trainer.setLetters(source, fill);
        return;
      }
      trainer.setLetters(source, blendKind());
      return;
    }
    const { letters, fallback } = mode === 'all' ? all : lettersOf(mode === 'chosen' ? chosenLetters() : learned);
    note.hidden = mode !== 'own';
    const whose = mode === 'chosen' ? 'Вибраних' : 'Вивчених';
    note.textContent = '';
    if (fallback && mode !== 'own') {
      // too few letters: «Що читаємо» says what is read indeed, and why inside — not a line over the task
      $(`screen-${app.screen}`).querySelector('.reading-source-value').textContent = 'перші літери';
      why.textContent = `${whose} літер поки замало, тому читаємо з ${letters.join(', ')}.`;
      why.hidden = false;
    }
    if (mode === 'own') {
      // nothing of the parent's for this exercise yet: read from the learned letters, and say where to add them
      const link = document.createElement('a');
      link.href = '#/own';
      link.textContent = 'Свої склади й слова';
      note.textContent = `Своїх ${ownWhat} для цієї вправи ще немає — додайте їх у розділі «Батькам» → `;
      note.append(link, `. Поки читаємо з ${fallback ? letters.join(', ') : 'вивчених літер'}.`);
      // the dictation adds its words right here
      if (trainer === dictationTrainer) note.textContent = `Своїх ${ownWhat} ще немає — додай їх у «Що читаємо» → «✏️ Додати своє слово». Поки пишемо з ${fallback ? letters.join(', ') : 'вивчених літер'}.`;
    }
    if (trainer === blendTrainer) blendNote(note, renderBlendSource({ mode, letters, source: letters, fallback }));
    // the dictation tops a short round up from these letters and the starter ones
    trainer.setLetters(letters, trainer === dictationTrainer ? letters : blendKind());
  });
}

/**
 * When the letters (or the own syllables) make no syllables of the chosen kind, the round is a mix; when they make
 * only one or two, those take turns with others — and the note says so. count — how many of the kind there are.
 */
function blendNote(note, count, own = false) {
  if (count > FEW_OF_KIND) return;
  const kind = blendKind();
  const example = BLEND_KIND_NAME[kind].match(/\(([^),]+)/u)?.[1] || '';
  const where = own ? 'серед моїх складів' : 'з цих літер';
  const text = count
    ? `Складів на зразок «${example}» ${where} лише ${count} — чергуємо їх з іншими.`
    : `Складів на зразок «${example}» ${own ? 'серед моїх складів немає' : 'з цих літер не виходить'} — читаємо мікс.`;
  note.append(`${note.textContent ? ' ' : ''}${text}`);
  note.hidden = false;
}

document.querySelectorAll('[data-reading-letters]').forEach((btn) => btn.addEventListener('click', () => {
  const mode = btn.dataset.readingLetters;
  if (mode === 'chosen' && !chosenLetters().length) {
    // nothing picked yet: start from the letters read with now, and show where to pick them
    Settings.set({ readingChosen: readingLetters(learnedLetters()).letters.map((l) => l.toUpperCase()) });
  }
  Settings.set({ readingLetters: mode });
  applyReadingLetters();
  ({ ladder: ladderTrainer, sylwords: syllableWordTrainer, pictures: pictureTrainer, sentences: sentenceTrainer, dictation: dictationTrainer }[app.screen] || blendTrainer).ask();
}));
// «Свої склади»: the picked syllables are the own syllables (the same list as in the settings)
const syllablePicker = new SyllablePicker({
  load: () => OwnReading.get().syllables,
  save: (syllables) => OwnReading.set({ ...OwnReading.get(), syllables }),
  onRead: () => {
    Settings.set({ readingLetters: 'own' });
    navigate('#/reading');
  },
});
// «Свої слова»: the picked words are the own words (the same list as in the settings)
const wordPictures = { get: () => Settings.get('wordPictures') !== false, set: (on) => Settings.set({ wordPictures: on }) };
const wordPicker = new WordPicker({
  load: () => OwnReading.get().words,
  save: (words) => OwnReading.set({ ...OwnReading.get(), words }),
  onRead: (words) => {
    Settings.set({ readingLetters: 'own' });
    navigate(ownWordsRoute(words));
  },
  pictures: wordPictures,
});
// «Свої речення»: the picked sentences are the own sentences (the same list as in the settings)
const sentencePicker = new SentencePicker({
  load: () => OwnReading.get().sentences,
  save: (sentences) => OwnReading.set({ ...OwnReading.get(), sentences }),
  onRead: () => {
    Settings.set({ readingLetters: 'own' });
    navigate('#/reading/sentences');
  },
});
ladderTrainer.withPictures = wordPictures.get;
syllableWordTrainer.withPictures = wordPictures.get;
document.querySelectorAll('[data-blend-kind]').forEach((btn) => btn.addEventListener('click', () => {
  Settings.set({ blendKind: btn.dataset.blendKind });
  applyReadingLetters();
}));
dictationTrainer.setScript(Settings.get('dictationScript'));
dictationTrainer.onScript = (on) => Settings.set({ dictationScript: on });
/**
 * «✏️ Своє слово» in the dictation: the word joins the own words (the same list as in the settings and «Свої
 * слова»), the dictation reads from «Мої», and the round starts with it. → { word } or { error } to show.
 */
dictationTrainer.onAddWord = (text) => {
  const { words, errors } = parseOwnWords(text);
  if (errors.length) return { error: `«${errors[0].entry}»: ${errors[0].reason}.` };
  const fit = words.filter((w) => fitsDictation(w.word));
  if (!fit.length) return { error: `Для диктанту — слова з ${DICTATION_MIN_LETTERS}–${DICTATION_MAX_LETTERS} літер.` };
  const own = OwnReading.get();
  const kept = own.words.filter((w) => !fit.some((f) => f.word === w.word));
  if (kept.length + fit.length > OWN_MAX) return { error: `Своїх слів може бути не більше ${OWN_MAX}.` };
  OwnReading.set({ ...own, words: [...kept, ...fit] });
  Settings.set({ readingLetters: 'own' });
  applyReadingLetters();
  return { word: fit[0].word };
};
/**
 * «✏️ Додати своє» on the reading exercises: a syllable, word or sentence typed right there goes to the own lists (as in the
 * settings), the exercise switches to «Мої» and reads it first. check — what the exercise needs of a word.
 */
const ownAdds = [
  [blendTrainer, { id: 'blend', kind: 'syllables', label: 'Свій склад: 2–4 літери, одна голосна', placeholder: 'ма, сом', pickHref: '#/reading/pick' }],
  [ladderTrainer, { id: 'ladder', kind: 'words', label: 'Своє слово, можна з картинкою', placeholder: 'лампа 💡', pickHref: '#/reading/pick/words' }],
  [syllableWordTrainer, {
    id: 'sw', kind: 'words', label: 'Слово з двох складів і більше, можна з картинкою', placeholder: 'мама 👩', pickHref: '#/reading/pick/words',
    check: (w) => (wordSyllables(w.word).length >= 2 ? null : 'для «По складах» — слово з двох складів і більше'),
  }],
  [pictureTrainer, {
    id: 'pic', kind: 'words', label: 'Слово з картинкою-емодзі', placeholder: 'кіт 🐱', pickHref: '#/reading/pick/words',
    check: (w) => (w.picture ? null : 'для «Картинок» — слово з картинкою-емодзі, як «кіт 🐱»'),
  }],
  [sentenceTrainer, { id: 'sent', kind: 'sentences', label: 'Своє речення, можна з картинкою', placeholder: 'Кіт спить. 😺', pickHref: '#/reading/pick/sentences' }],
].map(([trainer, o]) => createOwnAdd({
  ...o,
  onAdd: (text) => {
    const { own, item, added, error } = addOwnEntry(OwnReading.get(), o.kind, text, o.check);
    if (error) return { error };
    OwnReading.set(own);
    Settings.set({ readingLetters: 'own' });
    applyReadingLetters();
    trainer.startWith(item);
    trainer.ask();
    return { item, added };
  },
}));
/**
 * «Що далі?» at the end of a round of each reading exercise (out of a lesson): more, the own ones, or the end —
 * home, or back to the letter read with. list — what of an own source the round is made of.
 */
const roundEnds = new Map([
  [blendTrainer, { id: 'blend', list: 'syllables', more: '🔁 Ще склади', pick: '✏️ Вибрати свої склади', pickHref: '#/reading/pick' }],
  [ladderTrainer, { id: 'ladder', list: 'ladder', more: '🔁 Ще слова', pick: '✏️ Вибрати свої слова', pickHref: '#/reading/pick/words' }],
  [syllableWordTrainer, { id: 'sw', list: 'sylwords', more: '🔁 Ще слова', pick: '✏️ Вибрати свої слова', pickHref: '#/reading/pick/words' }],
  [pictureTrainer, { id: 'pic', list: 'pictures', more: '🔁 Ще слова', pick: '✏️ Вибрати свої слова', pickHref: '#/reading/pick/words' }],
  [sentenceTrainer, { id: 'sent', list: 'sentences', more: '🔁 Ще речення', pick: '✏️ Вибрати інші речення', pickHref: '#/reading/pick/sentences' }],
  // the dictation adds its words right on the card
  [dictationTrainer, { id: 'dict', list: 'dictation', more: '🔁 Ще слова', pick: '✏️ Додати своє слово', onPick: () => {
    setSourceOpen(true);
    dictationTrainer.toggleOwnForm(true);
  } }],
].map(([trainer, o]) => [trainer, {
  ...o,
  end: createRoundEnd({
    ...o,
    nextBtn: trainer.nextBtn,
    onRate: (answer, previous) => {
      SelfCheck.rate(o.id, answer, previous);
      speechManager.speak(answer === 'easy' ? 'Молодець!' : 'Добре! Потренуємося ще.', null, true);
    },
    onAgain: () => {
      trainer.newRound();
      trainer.ask();
      if (trainer.focusStart) trainer.focusStart();
      else trainer.nextBtn.focus({ preventScroll: true });
    },
  }),
}]));
/** Whether the round had all there are to read (a parent's three sentences): «again» reads the same ones. */
function allInRound(trainer, list) {
  const src = trainer.letters;
  if (!isOwnSource(src) || src.letter || src.single) return false;
  const n = (src[list] || []).length;
  // a dictation round topped up from the letters has more than the own words
  return trainer.fill ? n === trainer.round.length : n <= trainer.round.length;
}
function showRoundEnd(trainer) {
  const o = roundEnds.get(trainer);
  // one syllable or word to read (from a lesson word): just «Далі», as before
  if (!o || app.readingItem) return;
  o.end.show({
    allInRound: allInRound(trainer, o.list),
    exitHref: app.readingLetter ? app.readingReturn || letterHref(app.readingLetter) : '#/',
  });
}

/** The text of an exercise's «Далі» button. */
function setNextText(trainer, text) {
  const span = trainer.nextBtn.querySelector('span');
  if (span) span.textContent = text;
}
/**
 * A lesson step that is one round of an exercise: when the round is over its «Далі» names the next step («Далі в
 * уроці: Диктант», or «Завершити урок»), and leads there instead of a new round.
 */
const lessonPartOf = (trainer) => (trainer === tongueTrainer ? (app.tongueLesson && app.screen === 'tongue' ? 'tongue' : null)
  : app.readingLesson && READING_PARTS.includes(app.screen) && trainerOf(app.screen) === trainer ? app.screen : null);
const trainerOf = (screen) => ({ reading: blendTrainer, ladder: ladderTrainer, sylwords: syllableWordTrainer, pictures: pictureTrainer, sentences: sentenceTrainer, dictation: dictationTrainer }[screen]);
[blendTrainer, ladderTrainer, syllableWordTrainer, pictureTrainer, sentenceTrainer, dictationTrainer, tongueTrainer].forEach((trainer) => {
  trainer.onRoundStart = () => roundEnds.get(trainer)?.end.hide();
  trainer.onRoundDone = () => {
    const part = lessonPartOf(trainer);
    if (!part) {
      showRoundEnd(trainer);
      return;
    }
    LessonRun.mark(part);
    renderLessonSteps();
    const plan = currentPlan();
    setNextText(trainer, nextStepLabel(plan, plan.findIndex((st) => st.id === part)));
  };
  trainer.onRoundEnd = () => {
    const part = lessonPartOf(trainer);
    if (!part) return false;
    setNextText(trainer, 'Далі');
    goNextLessonStep(part);
    return true;
  };
});


/** The ⭐ count on a tile of a section home: hidden while there is nothing to count. */
function setTileCount(id, n, of = null) {
  const el = $(id);
  el.hidden = !n;
  el.textContent = `⭐ ${numberUk(n)}${of ? ` з ${of}` : ''}`;
}

/** Folded, the А–Я card shows this many letters from the last one. */
const HOME_FOLDED_LETTERS = 8;

function renderHome() {
  const grouping = Settings.get('grouping');
  setPressed(document.querySelectorAll('[data-grouping]'), (b) => b.dataset.grouping === grouping);

  const groups = grouping === 'nush'
    ? NUSH_LETTER_GROUPS.map((g, i) => ({ ...g, title: `Етап ${i + 1}`, subtitle: g.title.replace(/^Етап \d+:\s*/, '').replace(/\s*\(.*\)$/, '') }))
    : [{ id: 'alpha', title: 'Усі 33 літери', subtitle: 'від А до Я', accentColor: '#007aff', letters: UKRAINIAN_ALPHABET_ORDER }];
  // folded, the card shows where the child is: the stage of the last letter (by NUSH), or 8 letters from it (А–Я)
  const last = Settings.get('lastLetter');
  const known = isKnownLetter(last);
  const open = Settings.get('homeLettersOpen');
  const current = Math.max(0, groups.findIndex((g) => known && g.letters.includes(last)));
  const near = grouping === 'nush' ? null : (() => {
    const at = known ? UKRAINIAN_ALPHABET_ORDER.indexOf(last) : 0;
    const from = Math.min(Math.max(0, at - 1), UKRAINIAN_ALPHABET_ORDER.length - HOME_FOLDED_LETTERS);
    return new Set(UKRAINIAN_ALPHABET_ORDER.slice(from, from + HOME_FOLDED_LETTERS));
  })();
  $('home-letters').classList.toggle('open', open);
  $('btn-letters-toggle').setAttribute('aria-expanded', String(open));
  $('text-letters-toggle').textContent = open ? 'Згорнути' : `Усі літери (${UKRAINIAN_ALPHABET_ORDER.length})`;

  const container = $('letter-groups-container');
  const next = document.createElement('div');
  groups.forEach((group, gi) => {
    const box = document.createElement('div');
    box.className = `letter-group-box${gi === current ? ' is-current' : ''}`;
    box.style.setProperty('--group-accent', group.accentColor);
    const label = document.createElement('div');
    label.className = 'letter-group-label';
    label.innerHTML = `${group.title} · <small></small>`;
    label.querySelector('small').textContent = group.subtitle;
    const row = document.createElement('div');
    row.className = 'letter-chips-row';
    group.letters.forEach((ch) => {
      const chip = letterChip(ch);
      if (near && !near.has(ch)) chip.classList.add('chip-far');
      row.appendChild(chip);
    });
    box.append(label, row);
    next.appendChild(box);
  });
  // the same letters as on the page (index.html has them for a new pupil): kept, not drawn again — what the page
  // showed before the scripts loaded stays its largest content, and nothing is laid out anew
  if (next.innerHTML !== container.innerHTML.replace(/>\s+</g, '><').trim()) container.replaceChildren(...next.childNodes);

  // «Продовжити» where the child stopped, or «Почати з літери А»; a lesson has its own «▶ Продовжити урок»
  const cont = $('btn-continue');
  cont.href = known ? letterHref(last, Settings.get('lastStep')) : letterHref('А', 'upper');
  $('text-continue').textContent = known ? `Продовжити: ${letterName(last)}` : 'Почати з літери А';

  // script letters found at the first try (the ones mixed up are told to the grown-up in «Успіхи дитини»)
  setTileCount('sf-count-home', ScriptProgress.found());
  setTileCount('write-count-home', WriteProgress.written());
  setTileCount('sim-count-home', SimilarProgress.total());
  setTileCount('tw-count-home', TongueProgress.count(), TWISTERS.length);

  // a lesson has its own «▶ Продовжити урок»: the letters' one is hidden then
  cont.hidden = Boolean(renderLessonCard());
}

/** The card of the current lesson (on the homes of «Літери» and «Математика»); the lesson, if any. */
function renderLessonCard() {
  const lesson = activeLesson();
  $('home-lesson').hidden = !lesson;
  if (lesson) {
    $('home-lesson-title').textContent = `📚 Урок «${lesson.name}»`;
    const row = $('home-lesson-letters');
    row.innerHTML = '';
    lesson.letters.forEach((ch) => row.appendChild(letterChip(ch)));
  }
  return lesson;
}

/**
 * «Заняття на 5 хвилин» and the current lesson are for the day, not for one section. Their cards (one of each, kept in
 * the page) go to the home shown, «Літери» or «Математика», under its «Продовжити»; «Читання», whose tab opens an
 * exercise and not a home, has two small buttons for them next to «Що читаємо».
 */
const READING_SCREENS = ['reading', 'ladder', 'sylwords', 'pictures', 'sentences', 'dictation'];
function placeToday(screen) {
  const home = { home: 'screen-home', math: 'screen-math' }[screen];
  if (home) {
    $(home).querySelector('.continue-btn').after($('home-daily'), $('home-lesson'));
    if (screen === 'math') renderLessonCard();
  }
  // in the box of «Що читаємо», so the two go to the next line together when the row is full
  if (READING_SCREENS.includes(screen)) $(`screen-${screen}`).querySelector('.reading-source').prepend($('reading-today'));
  const lesson = activeLesson();
  const pill = $('btn-lesson-pill');
  pill.hidden = !lesson;
  if (lesson) pill.textContent = `📚 Урок «${lesson.name}»`;
}
// «Усі літери (33)»: the whole alphabet unfolds in place; the choice is kept
$('btn-letters-toggle').addEventListener('click', () => {
  Settings.set({ homeLettersOpen: !Settings.get('homeLettersOpen') });
  renderHome();
});
document.querySelectorAll('[data-grouping]').forEach((btn) => {
  btn.addEventListener('click', () => {
    Settings.set({ grouping: btn.dataset.grouping });
    renderHome();
    syncSettingsUI();
    updateNextLabels();
  });
});

// ---------- Maths: digits ----------
function neighbourDigit(step) {
  const idx = DIGIT_ORDER.indexOf(app.digit);
  return DIGIT_ORDER[(idx + step + DIGIT_ORDER.length) % DIGIT_ORDER.length];
}
const goDigit = (d, { replace = false } = {}) => navigate(digitHref(d), { replace });

function digitChip(d) {
  const a = document.createElement('a');
  const times = MathProgress.times(d);
  a.href = digitHref(d);
  a.className = 'letter-chip-btn digit-chip' + (times ? ' progress-done' : '');
  a.textContent = d;
  if (times >= 1) {
    const count = document.createElement('span');
    count.className = 'chip-count';
    count.setAttribute('aria-hidden', 'true');
    count.textContent = times > 99 ? '99+' : String(times);
    a.appendChild(count);
    a.title = `Написано ${timesLabel(times)}`;
  }
  a.setAttribute('aria-label', `Цифра ${d}, ${DIGIT_DATA[d].word}${times ? `, написано ${timesLabel(times)}` : ''}`);
  return a;
}

// The reading exercises and their addresses. Reading has no home screen of its own — its exercises are the tiles on
// top of each of them — so the «Читання» tab itself continues: it opens the exercise the child read last.
const READING_EXERCISES = {
  reading: '#/reading', ladder: '#/reading/ladder', sylwords: '#/reading/words',
  pictures: '#/reading/pictures', sentences: '#/reading/sentences', dictation: '#/reading/dictation',
};
function rememberReading(route) {
  if (READING_EXERCISES[route.screen]) Settings.set({ lastReading: route.screen });
  const href = READING_EXERCISES[Settings.get('lastReading')] || READING_EXERCISES.reading;
  document.querySelectorAll('[data-nav="reading"]').forEach((a) => { a.href = href; });
}

// The maths exercises: the screen, its address and its name on «Продовжити».
const MATH_EXERCISES = {
  count: ['#/math/count', 'Лічба'], neighbors: ['#/math/neighbors', 'Сусіди числа'], shapes: ['#/math/shapes', 'Фігури'],
  numline: ['#/math/line', 'Числовий промінь'], examples: ['#/math/examples', 'Приклади'], compare: ['#/math/compare', 'Порівняння'],
  bonds: ['#/math/bonds', 'Склад числа'], scales: ['#/math/scales', 'Склад числа: терези'], schulte: ['#/math/schulte', 'Таблиця Шульте'],
};

/** Remembers the maths exercise (or digit) the child is in, for «Продовжити» on the maths home. */
function rememberMath(route) {
  if (route.screen === 'digit') Settings.set({ lastMath: `digit:${route.digit}` });
  else if (MATH_EXERCISES[route.screen]) Settings.set({ lastMath: route.screen });
}

/** «Продовжити: Лічба» / «Продовжити: цифра 3», or «Почати з цифри 1» for a new pupil. */
function mathContinue() {
  const last = Settings.get('lastMath') || '';
  const digit = /^digit:(\d)$/.exec(last);
  if (digit) return [digitHref(digit[1]), `Продовжити: цифра ${digit[1]}`];
  if (MATH_EXERCISES[last]) return [MATH_EXERCISES[last][0], `Продовжити: ${MATH_EXERCISES[last][1]}`];
  return [digitHref(DIGIT_ORDER[0]), `Почати з цифри ${DIGIT_ORDER[0]}`];
}

function renderMath() {
  const row = $('digit-chips');
  row.innerHTML = '';
  DIGIT_ORDER.forEach((d) => row.appendChild(digitChip(d)));
  const [href, label] = mathContinue();
  $('btn-math-continue').href = href;
  $('text-math-continue').textContent = label;
  // the ⭐ on the tiles; the records and the streaks are for the grown-up, in «Успіхи дитини»
  setTileCount('digits-count', DIGIT_ORDER.filter((d) => MathProgress.times(d)).length, DIGIT_ORDER.length);
  setTileCount('count-solved-count', MathProgress.task('count').solved);
  setTileCount('neighbors-solved-count', MathProgress.task('neighbors').solved);
  setTileCount('shapes-solved-count', MathProgress.task('shapes').solved);
  setTileCount('line-solved-count', MathProgress.lineSolved());
  setTileCount('examples-solved-count', MathProgress.examples().solved);
  setTileCount('compare-solved-count', MathProgress.task('compare').solved);
  setTileCount('bonds-solved-count', MathProgress.task('bonds').solved + MathProgress.task('scales').solved);
  setTileCount('schulte-done-count', SCHULTE_KEYS.reduce((sum, key) => sum + MathProgress.schulte(key).done, 0));
}


/** As many dots as the digit means (five, then the rest), so the digit is tied to a quantity. */
function renderDigitCount(d) {
  const box = $('digit-count');
  box.innerHTML = '';
  const n = Number(d);
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', n === 0 ? 'Нуль: жодного кружечка' : `${DIGIT_DATA[d].word}: ${n} ${pluralUk(n, ['кружечок', 'кружечки', 'кружечків'])}`);
  if (n === 0) {
    const empty = document.createElement('span');
    empty.className = 'count-empty';
    empty.textContent = 'жодного';
    box.appendChild(empty);
    return;
  }
  for (let i = 0; i < n; i++) {
    const dot = document.createElement('span');
    dot.className = 'count-dot' + (i === 5 ? ' gap' : '');
    box.appendChild(dot);
  }
}

function applyDigit(d) {
  app.digit = d;
  speechManager.stop();
  digitTrainer.setLetter(d);
  $('heading-stage-digit').textContent = `Цифра ${d}`;
  $('active-digit-badge').textContent = d;
  $('digit-word-pill').textContent = DIGIT_DATA[d].word;
  renderDigitCount(d);
  digitTrainer.setStageNextLabel(`Далі: цифра ${neighbourDigit(1)}`);
  digitTrainer.restart();
}

digitTrainer.onNextStage = () => goDigit(neighbourDigit(1));
digitTrainer.onModeChange = () => revealWork('digit', { onlyIfHidden: true });
digitTrainer.onProgress = () => { if (app.screen === 'math') renderMath(); };
$('btn-prev-digit').addEventListener('click', () => goDigit(neighbourDigit(-1), { replace: true }));
$('btn-next-digit').addEventListener('click', () => goDigit(neighbourDigit(1), { replace: true }));

// ---------- Lessons ----------
/**
 * The steps of the lesson above the exercise: «📚 Урок: 2 з 5» and a chip for each step — done ones ticked, the
 * open one marked; a tap opens any of them. Shown on the screens that are a step of the active lesson.
 */
function renderLessonSteps() {
  const box = $('lesson-steps');
  const plan = currentPlan();
  const index = plan.length ? currentStepIndex() : -1;
  box.hidden = index < 0;
  // a reading step shows the lesson's steps in place of the reading tabs (see styles.css)
  document.body.classList.toggle('lesson-step-open', !box.hidden && app.screen !== 'letter');
  if (box.hidden) return;
  $('lesson-steps-title').textContent = `📚 ${lessonProgressText(plan, index)}`;
  $('lesson-steps-name').textContent = activeLesson().name;
  const done = LessonRun.done();
  const list = $('lesson-steps-list');
  list.innerHTML = '';
  plan.forEach((st, i) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.className = 'lesson-step';
    a.href = st.href;
    const isDone = done.includes(st.id);
    a.classList.toggle('is-done', isDone);
    if (i === index) a.setAttribute('aria-current', 'step');
    a.textContent = `${isDone ? '✔' : st.icon} ${st.name}`;
    a.setAttribute('aria-label', `${i + 1}. ${st.name}${isDone ? ', пройдено' : ''}`);
    li.append(a);
    list.append(li);
  });
  // the exit is on the letter screen's lesson strip already
  $('btn-lesson-steps-exit').hidden = app.screen === 'letter';
}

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
  $('lesson-legend').hidden = !lessons.length;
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
  renderLessonSteps();
  updateNextLabels();
  if (app.screen === 'home') renderHome();
  if (app.screen === 'lessons') renderLessonList();
}

function startLesson(id) {
  const lesson = LessonStore.get(id);
  if (!lesson) return;
  LessonStore.setActive(id);
  reshuffleLessonWords(lesson);
  LessonRun.reset();
  onLessonChanged();
  // its first step: the letters, or what the lesson starts with
  navigate(currentPlan()[0]?.href || letterHref(lesson.letters[0], 'upper'));
}

function exitLesson() {
  LessonStore.setActive(null);
  onLessonChanged();
  // a lesson step of reading or a чистомовка: the same exercise, out of the lesson
  if (/\/lesson$/.test(location.hash)) navigate(location.hash.replace(/\/lesson$/, ''), { replace: true });
}

// ---------- Progress counter and sheet ----------
const TOTAL_LETTERS = UKRAINIAN_ALPHABET_ORDER.length;
const learnedLabel = (n) => `${n} з ${TOTAL_LETTERS} літер`;
const setRing = (el, n) => el.setAttribute('stroke-dasharray', `${Math.round((n / TOTAL_LETTERS) * 100)} 100`);

function renderProgressCounter() {
  const done = ProgressStore.doneCount();
  $('progress-counter-text').textContent = `${done}/${TOTAL_LETTERS}`;
  setRing($('progress-ring-fill'), done);
  // starts with what is seen («5/33»): Label in Name
  $('progress-counter').setAttribute('aria-label', `${done}/${TOTAL_LETTERS} літер вивчено. Показати успіхи`);
  $('progress-counter').classList.toggle('all-done', done === TOTAL_LETTERS);
}

const progressModal = $('progress-modal');
let progressReturnFocus = null;
function showProgress() {
  const order = Settings.get('grouping') === 'nush' ? NUSH_LETTER_GROUPS.flatMap((g) => g.letters) : UKRAINIAN_ALPHABET_ORDER;
  const done = ProgressStore.doneCount();
  const started = order.filter((c) => ProgressStore.status(c) === 'partial').length;
  $('progress-big-done').textContent = String(done);
  setRing($('progress-big-fill'), done);
  $('progress-text').textContent = done === TOTAL_LETTERS
    ? 'Ти вивчив усі літери абетки! Чудова робота!'
    : `Вивчено ${learnedLabel(done)}.` + (started ? ` Почато ще ${started}.` : '');
  // the first letter in the chosen order that is not learned yet: a started one first, then a new one
  const next = order.find((c) => ProgressStore.status(c) === 'partial') || order.find((c) => ProgressStore.status(c) === 'none');
  const nextBtn = $('btn-progress-next');
  nextBtn.hidden = !next;
  if (next) {
    nextBtn.href = letterHref(next, 'upper');
    const what = next === 'Ь' ? 'знак «Ь»' : `літеру «${next}»`;
    $('text-progress-next').textContent = `${ProgressStore.status(next) === 'partial' ? 'Доучити' : 'Почати'} ${what}`;
  }
  progressReturnFocus = document.activeElement;
  progressModal.hidden = false;
  setTimeout(() => $('btn-progress-close').focus(), 50);
}
function closeProgress({ restoreFocus = true } = {}) {
  if (progressModal.hidden) return;
  progressModal.hidden = true;
  if (restoreFocus && progressReturnFocus && document.contains(progressReturnFocus)) progressReturnFocus.focus();
}
$('progress-counter').addEventListener('click', showProgress);
$('btn-progress-close').addEventListener('click', () => closeProgress());
$('btn-progress-next').addEventListener('click', () => closeProgress({ restoreFocus: false }));
$('btn-progress-stats').addEventListener('click', () => closeProgress({ restoreFocus: false }));

// ---------- «Вимова»: the child's sounds (#/speech) ----------
/** «Вимова»: which sounds are the child's (the grown-up picks them in «Батькам», #/sounds). */
function renderSpeechHome() {
  const chosen = speechSounds();
  $('speech-sounds-now').textContent = chosen.length ? chosen.map((x) => x.toUpperCase()).join(', ') : 'ще не обрано';
}

/** «Батькам» → «Звуки для «Вимови»»: the groups of sounds, the ones chosen pressed. */
function renderSoundsPicker() {
  const chosen = speechSounds();
  const box = $('speech-groups');
  box.replaceChildren(...SPEECH_GROUPS.map((g) => {
    const group = document.createElement('div');
    group.className = 'speech-group';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', g.name);
    const name = document.createElement('span');
    name.className = 'speech-group-name';
    name.textContent = g.name;
    const row = document.createElement('div');
    row.className = 'speech-sound-row';
    for (const sound of g.sounds) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'magnet speech-sound-btn';
      b.dataset.sound = sound;
      b.textContent = sound.toUpperCase();
      b.setAttribute('aria-label', `Звук ${sound.toUpperCase()}`);
      b.setAttribute('aria-pressed', String(chosen.includes(sound)));
      row.append(b);
    }
    group.append(name, row);
    return group;
  }));
  $('speech-sounds-note').textContent = chosen.length
    ? `Обрано: ${chosen.map((x) => x.toUpperCase()).join(', ')}`
    : 'Оберіть хоча б один звук.';
  $('speech-in-reading').checked = Settings.get('speechInReading') !== false;
}
$('speech-in-reading').addEventListener('change', (e) => {
  Settings.set({ speechInReading: e.target.checked });
  ReadingBag.favor(readingFavor());
});
$('speech-groups').addEventListener('click', (e) => {
  const b = e.target.closest('[data-sound]');
  if (!b) return;
  const chosen = speechSounds();
  const on = chosen.includes(b.dataset.sound);
  if (!on && chosen.length >= MAX_SPEECH_SOUNDS) { showToast(`Не більше ${MAX_SPEECH_SOUNDS} звуків за раз`); return; }
  Settings.set({ speechSounds: on ? chosen.filter((x) => x !== b.dataset.sound) : [...chosen, b.dataset.sound] });
  ReadingBag.favor(readingFavor());
  renderSoundsPicker();
});

/** «Вимова» for the daily session and the stats: in use once the grown-up picked the sounds or the child practised. */
function speechSnapshot() {
  return { on: speechInUse(), sounds: speechSounds(), picked: Array.isArray(Settings.get('speechSounds')), exercises: SpeechProgress.stats() };
}

// ---------- «Заняття на 5 хвилин» ----------
const SESSION_MATH_KEYS = ['count', 'examples', 'compare', 'neighbors', 'bonds', 'shapes'];
const daily = createDailySession({
  snapshot: () => ({
    order: Settings.get('grouping') === 'nush' ? NUSH_LETTER_GROUPS.flatMap((g) => g.letters) : UKRAINIAN_ALPHABET_ORDER,
    letters: Object.fromEntries(UKRAINIAN_ALPHABET_ORDER.map((ch) => [ch, {
      status: ProgressStore.status(ch),
      traces: ProgressStore.formTimes(ch, 'uppercase') + ProgressStore.formTimes(ch, 'lowercase'),
    }])),
    reading: { syllables: ReadingProgress.syllablesRead(), words: ReadingProgress.wordsRead(), sentences: ReadingProgress.sentencesRead() },
    similar: { pairs: SimilarProgress.stats(), noticed: Confusions.often() },
    math: Object.fromEntries(SESSION_MATH_KEYS.map((k) => [k, MathProgress.task(k)])),
    speech: speechSnapshot(),
  }),
  navigate,
});

// ---------- For parents: the child's progress (#/stats) ----------
/** «Успіхи дитини»: its numbers and drawing are loaded the first time it opens. */
const statsView = lazyTrainer(() => Promise.all([import('./features/parent-stats.js'), import('./data/parent-stats.js')]),
  ([{ renderParentStats }, { parentStats }]) => ({ renderParentStats, parentStats }));
function renderStats() {
  const snapshot = {
    letters: Object.fromEntries(UKRAINIAN_ALPHABET_ORDER.map((ch) => [ch, { status: ProgressStore.status(ch), times: ProgressStore.times(ch) }])),
    reading: { syllables: ReadingProgress.syllablesRead(), words: ReadingProgress.wordsRead(), sentences: ReadingProgress.sentencesRead() },
    script: { letters: ScriptProgress.stats(), rounds: ScriptProgress.rounds() },
    write: { letters: WriteProgress.stats(), rounds: WriteProgress.rounds(), items: WriteProgress.items() },
    similar: { pairs: SimilarProgress.stats(), noticed: Confusions.often() },
    tongue: { done: TongueProgress.count(), total: TWISTERS.length },
    speech: speechSnapshot(),
    selfCheck: SelfCheck.all(),
    math: {
      digits: Object.fromEntries([...'0123456789'].map((d) => [d, MathProgress.times(d)])),
      line: MathProgress.lineSolved(),
      examples: MathProgress.task('examples'),
      compare: MathProgress.task('compare'),
      count: MathProgress.task('count'),
      neighbors: MathProgress.task('neighbors'),
      shapes: MathProgress.task('shapes'),
      bonds: MathProgress.task('bonds'),
      scales: MathProgress.task('scales'),
      schulte: Object.fromEntries(SCHULTE_KEYS.map((k) => [k, MathProgress.schulte(k)])),
    },
  };
  statsView.when(({ renderParentStats, parentStats }) => {
    if (app.screen !== 'stats') return;
    renderParentStats($('stats-body'), parentStats(snapshot), { letterChip: (ch) => letterChip(ch, { small: true, count: true }) });
  });
}
progressModal.addEventListener('click', (e) => { if (e.target === progressModal) closeProgress(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeProgress(); });

// ---------- Letter info: how many times it was practised ----------
const letterInfoModal = $('letter-info-modal');
let letterInfoReturnFocus = null;
const formatTimes = (n) => (n ? `${numberUk(n)} ${pluralUk(n, ['раз', 'рази', 'разів'])}` : 'ще не писали');
function showLetterInfo() {
  const ch = app.letter;
  const lower = ch.toLowerCase();
  const sign = ch === 'Ь';
  const e = ProgressStore.get(ch);
  const found = Math.min(4, (e.game || []).length);
  const status = ProgressStore.status(ch);
  $('letter-info-big').textContent = sign ? 'ь' : `${ch}${lower}`;
  $('letter-info-big').className = `big-letter letter-info-big type-${letterType(ch)}`;
  $('letter-info-title').textContent = sign ? 'Знак «Ь»' : `Літера «${ch}»`;
  $('letter-info-status').textContent = status === 'done' ? '✅ Вивчено' : status === 'partial' ? 'Почато — пройдено ще не всі кроки' : 'Ще не почато';
  $('letter-info-upper-name').textContent = sign ? 'Великий «Ь»' : `Велика «${ch}»`;
  $('letter-info-lower-name').textContent = sign ? 'Малий «ь»' : `Маленька «${lower}»`;
  $('letter-info-upper').textContent = formatTimes(ProgressStore.formTimes(ch, 'uppercase'));
  $('letter-info-lower').textContent = formatTimes(ProgressStore.formTimes(ch, 'lowercase'));
  $('letter-info-game').textContent = `${found} з 4 пар`;
  letterInfoReturnFocus = document.activeElement;
  letterInfoModal.hidden = false;
  setTimeout(() => $('btn-letter-info-close').focus(), 50);
}
function closeLetterInfo() {
  if (letterInfoModal.hidden) return;
  letterInfoModal.hidden = true;
  if (letterInfoReturnFocus && document.contains(letterInfoReturnFocus)) letterInfoReturnFocus.focus();
}
$('btn-letter-info').addEventListener('click', showLetterInfo);
$('btn-letter-info-close').addEventListener('click', closeLetterInfo);
letterInfoModal.addEventListener('click', (e) => { if (e.target === letterInfoModal) closeLetterInfo(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeLetterInfo(); });

// ---------- End of a lesson ----------
const doneModal = $('lesson-done-modal');
let doneReturnFocus = null;
function showLessonDone() {
  const lesson = activeLesson();
  if (!lesson) return;
  const nLetters = lesson.letters.length;
  const nWords = (wordTrainer.words || []).length;
  const plan = currentPlan();
  $('lesson-done-title').textContent = `Урок «${lesson.name}» пройдено!`;
  // a lesson of letters and words says how many; one with reading — its steps
  const old = plan.every((st) => ['letters', 'words'].includes(st.id));
  $('lesson-done-text').textContent = old
    ? `${nLetters} ${pluralUk(nLetters, ['літера', 'літери', 'літер'])} і ${nWords} ${pluralUk(nWords, ['слово', 'слова', 'слів'])}. Молодець! Що робимо далі?`
    : `${plan.length} ${pluralUk(plan.length, ['крок', 'кроки', 'кроків'])}: ${plan.map((st) => st.name).join(', ')}. Молодець! Що робимо далі?`;
  $('btn-lesson-done-words').hidden = !plan.some((st) => st.id === 'words');
  doneReturnFocus = document.activeElement;
  doneModal.hidden = false;
  setTimeout(() => $('btn-lesson-done-finish').focus(), 50);
  speechManager.speak('Урок пройдено! Молодець!', null, true);
}
function closeLessonDone({ restoreFocus = true } = {}) {
  if (doneModal.hidden) return;
  doneModal.hidden = true;
  if (restoreFocus && doneReturnFocus && document.contains(doneReturnFocus)) doneReturnFocus.focus();
}
$('btn-lesson-done-finish').addEventListener('click', () => {
  closeLessonDone({ restoreFocus: false });
  exitLesson();
  navigate(screenHref('home'));
});
$('btn-lesson-done-words').addEventListener('click', () => {
  closeLessonDone();
  // the same words once more, in a new order
  reshuffleLessonWords(activeLesson());
  wordTrainer.refreshWords(null, true);
  updateNextLabels();
  // the lesson ended on another step: to its words
  const words = currentPlan().find((st) => st.id === 'words');
  if (words && !(app.screen === 'letter' && app.step === 'words')) navigate(words.href);
});
$('btn-lesson-done-restart').addEventListener('click', () => {
  closeLessonDone({ restoreFocus: false });
  const lesson = activeLesson();
  if (!lesson) return;
  reshuffleLessonWords(lesson);
  wordTrainer.refreshWords(null, false);
  LessonRun.reset();
  renderLessonSteps();
  navigate(currentPlan()[0]?.href || letterHref(lesson.letters[0], 'upper'));
});
doneModal.addEventListener('click', (e) => { if (e.target === doneModal) closeLessonDone(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeLessonDone(); });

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
$('btn-lesson-steps-exit').addEventListener('click', exitLesson);
$('btn-home-lesson-exit').addEventListener('click', exitLesson);
// on «Читання»: the lesson goes on where it stopped, as from its card
$('btn-lesson-pill').addEventListener('click', () => $('btn-home-lesson-continue').click());
$('btn-home-lesson-continue').addEventListener('click', () => {
  const lesson = activeLesson();
  if (!lesson) return;
  // the first step not done yet: the letters (where the child stopped), or another one
  const plan = currentPlan();
  const done = LessonRun.done();
  const next = plan.find((st) => !done.includes(st.id)) || plan[0];
  if (next && next.id !== 'letters') {
    navigate(next.href);
    return;
  }
  const ch = lesson.letters.includes(app.letter) ? app.letter : lesson.letters[0];
  goLetter(ch, lesson.letters.includes(app.letter) ? app.step : 'upper');
});

// 🔁 "Review" lesson: the letters with the fewest stars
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

// ---------- Settings ----------
function syncSettingsUI() {
  setPressed(document.querySelectorAll('[data-sound]'), (b) => (b.dataset.sound === 'on') === speechManager.isEnabled);
  setPressed(document.querySelectorAll('[data-grouping]'), (b) => b.dataset.grouping === Settings.get('grouping'));
  setPressed(document.querySelectorAll('[data-speed]'), (b) => (b.dataset.speed === 'slow') === Boolean(Settings.get('slow')));
  setPressed(document.querySelectorAll('[data-theme-choice]'), (b) => b.dataset.themeChoice === (Settings.get('theme') || 'auto'));
  setPressed(document.querySelectorAll('[data-wr-strict]'), (b) => (b.dataset.wrStrict === 'on') === (Settings.get('writeStrict') === true));
  setPressed(document.querySelectorAll('[data-wr-samples]'), (b) => (b.dataset.wrSamples === 'on') === (Settings.get('writeSamples') === true));
  const n = WriteSamples.count();
  $('wr-samples-count').textContent = `Зразків: ${n}`;
  $('btn-wr-samples-download').disabled = n === 0;
  $('btn-wr-samples-reset').disabled = n === 0;
}

// «Перевірка письма»: ordinary or strict
document.querySelectorAll('[data-wr-strict]').forEach((b) => b.addEventListener('click', () => {
  Settings.set({ writeStrict: b.dataset.wrStrict === 'on' });
  syncSettingsUI();
}));

// «Зразки письма»: on or off; the file to download; wiped
document.querySelectorAll('[data-wr-samples]').forEach((b) => b.addEventListener('click', () => {
  Settings.set({ writeSamples: b.dataset.wrSamples === 'on' });
  syncSettingsUI();
}));
$('btn-wr-samples-download').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([WriteSamples.file()], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `pershachok-pysmo-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
$('btn-wr-samples-reset').addEventListener('click', () => {
  if (!window.confirm('Стерти всі зразки письма й запам’ятований почерк дитини?')) return;
  WriteSamples.reset();
  // the child's own letters go from the recognizer too (loaded only once «Письмо» has been open)
  if (writeTrainer.now) import('./recognize/printed.js').then(({ setOwnTemplates }) => setOwnTemplates({}));
  syncSettingsUI();
  showToast('Зразки стерто');
});

// ---------- «Свої склади й слова» (#/own, under «Батькам») ----------
function syncOwnUI() {
  const text = ownText(OwnReading.get());
  $('own-syllables').value = text.syllables;
  $('own-words').value = text.words;
  $('own-sentences').value = text.sentences;
  $('own-status').hidden = true;
}

// «📖 Прочитай» on the «Слова» step: the reading screen links back to this word
$('btn-read-word').addEventListener('click', () => { app.readingReturn = location.hash; });
// «📖 Читай з Г»: the reading screens lead back to this step of the letter
$('btn-read-letter').addEventListener('click', () => { app.readingReturn = location.hash; });

// the parent's own syllables and words: saved what is right, and told what was not taken and why
$('btn-own-save').addEventListener('click', () => {
  const { syllables, errors: e1 } = parseOwnSyllables($('own-syllables').value);
  const { words, errors: e2 } = parseOwnWords($('own-words').value);
  const { sentences, errors: e3 } = parseOwnSentences($('own-sentences').value);
  OwnReading.set({ syllables, words, sentences });
  const status = $('own-status');
  status.innerHTML = '';
  const ok = document.createElement('p');
  ok.className = 'own-ok';
  ok.textContent = `Збережено: ${syllables.length} ${pluralUk(syllables.length, ['склад', 'склади', 'складів'])}, ${words.length} ${pluralUk(words.length, ['слово', 'слова', 'слів'])}, ${sentences.length} ${pluralUk(sentences.length, ['речення', 'речення', 'речень'])}. У вправах читання оберіть «Мої».`;
  status.append(ok);
  const errors = [...e1, ...e2, ...e3];
  if (errors.length) {
    const list = document.createElement('ul');
    list.setAttribute('aria-label', 'Не додано');
    errors.forEach(({ entry, reason }) => {
      const li = document.createElement('li');
      li.textContent = `«${entry}» — ${reason}`;
      list.append(li);
    });
    status.append(list);
  }
  status.hidden = false;
});
document.querySelectorAll('[data-sound]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const on = btn.dataset.sound === 'on';
    if (on !== speechManager.isEnabled) speechManager.setEnabled(on, { announce: on });
  });
});
document.querySelectorAll('[data-speed]').forEach((btn) => {
  btn.addEventListener('click', () => applySpeed(btn.dataset.speed === 'slow'));
});
document.querySelectorAll('[data-theme-choice]').forEach((btn) => {
  btn.addEventListener('click', () => {
    Settings.set({ theme: btn.dataset.themeChoice });
    applyTheme(btn.dataset.themeChoice);
    setPressed(document.querySelectorAll('[data-theme-choice]'), (b) => b === btn);
  });
});
$('btn-reset-progress').addEventListener('click', () => {
  if (!window.confirm('Скинути всі зірочки й прогрес?')) return;
  ProgressStore.reset();
  MathProgress.reset();
  ReadingProgress.reset();
  ScriptProgress.reset();
  WriteProgress.reset();
  SimilarProgress.reset();
  Confusions.reset();
  SpeechProgress.reset();
  daily.reset();
  TongueProgress.reset();
  SelfCheck.reset();
  refreshProgress();
  showToast('Прогрес скинуто');
});

// ---------- Toast ----------
const toastEl = $('swipe-toast');
let toastTimer = null;
function showToast(text) {
  toastEl.textContent = text;
  toastEl.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('visible'), 1400);
}

// ---------- Swipe and ← → keys on the letter screen ----------
function animatePanel(step) {
  const panel = panelByStep[app.step];
  panel.classList.remove('swipe-left', 'swipe-right');
  void panel.offsetWidth;
  panel.classList.add(step > 0 ? 'swipe-left' : 'swipe-right');
}
// The tip about swipes and ← → stands on the letter screen until it is understood:
// «Зрозуміло» or the first swipe (or arrow key) to a neighbour letter hides it for good.
function syncSwipeTip() { $('swipe-tip').hidden = Boolean(Settings.get('swipeTipSeen')); }
function swipeTipLearned() {
  if (!Settings.get('swipeTipSeen')) Settings.set({ swipeTipSeen: true });
  syncSwipeTip();
}
$('btn-swipe-tip-ok').addEventListener('click', swipeTipLearned);

function swipeStep(step) {
  if (app.screen === 'digit') {
    const next = neighbourDigit(step);
    goDigit(next, { replace: true });
    showToast(`Цифра ${next}`);
    const panel = $('panel-stage-digit');
    panel.classList.remove('swipe-left', 'swipe-right');
    void panel.offsetWidth;
    panel.classList.add(step > 0 ? 'swipe-left' : 'swipe-right');
    return;
  }
  if (app.screen !== 'letter') return;
  swipeTipLearned();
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
[$('screen-letter'), $('screen-digit')].forEach((screenEl) => screenEl.addEventListener('touchstart', (e) => {
  const t = e.target;
  if (e.touches.length !== 1 || !t.closest('.stage-panel') || t.closest('.is-tracing, input, textarea, .word-picker, .options-grid')) { swipeStart = null; return; }
  swipeStart = { x: e.touches[0].clientX, y: e.touches[0].clientY, time: Date.now() };
}, { passive: true }));
[$('screen-letter'), $('screen-digit')].forEach((screenEl) => screenEl.addEventListener('touchend', (e) => {
  if (!swipeStart) return;
  const t = e.changedTouches[0];
  const dx = t.clientX - swipeStart.x;
  const dy = t.clientY - swipeStart.y;
  const dt = Date.now() - swipeStart.time;
  swipeStart = null;
  if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.8 && dt < 700) swipeStep(dx < 0 ? 1 : -1);
}, { passive: true }));
document.addEventListener('keydown', (e) => {
  if (lessonEditor.isOpen() || e.target.closest('input, select, textarea') || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'ArrowRight') swipeStep(1);
  if (e.key === 'ArrowLeft') swipeStep(-1);
});

// ---------- Start ----------
// Set step links right away so they work before the letter screen is first shown
document.querySelectorAll('#stepper .step').forEach((el) => { el.href = letterHref(app.letter, el.dataset.step); });
document.querySelectorAll('a.brand, [data-nav]').forEach((a) => { a.href = screenHref(a.dataset.nav || 'home'); });
updateLetterTitles();
renderLessonStrip();
refreshProgress();
syncSettingsUI();
// the header's height for what sticks under it («Знайди: Аа» in «Писані літери»)
const appBar = document.querySelector('.app-bar');
const setAppBarHeight = () => document.documentElement.style.setProperty('--app-bar-h', `${appBar.offsetHeight}px`);
if (appBar && typeof ResizeObserver === 'function') new ResizeObserver(setAppBarHeight).observe(appBar);

window.addEventListener('hashchange', render);
render();
