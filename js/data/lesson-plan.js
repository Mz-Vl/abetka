/**
 * What a lesson is made of: its parts in a fixed order — writing its letters, its words, writing them by hand on a
 * clean sheet («Напиши»), then reading (syllables,
 * the ladder, words by syllables, pictures, sentences), the dictation with magnets, a чистомовка and «Вимова» (one
 * round of «Туди й назад» with the child's hard sounds). Each part is one
 * step of the lesson (one round of the exercise); the steps go one after another and any of them can be opened from
 * the lesson strip («Урок: 2 з 5»). Pure: the lesson in, its steps out.
 */
import { letterHref } from '../ui/router.js';
import { pluralUk } from '../utils/plural.js';

/** Every part a lesson can have, in the order they go. screen — the route screen of a reading part. */
export const LESSON_PARTS = [
  { id: 'letters', name: 'Літери', icon: '✍️' },
  { id: 'words', name: 'Слова уроку', icon: '✏️' },
  { id: 'write', name: 'Напиши', icon: '📝', path: 'write' },
  { id: 'reading', name: 'Склади', icon: '🧲', path: 'reading' },
  { id: 'ladder', name: 'Драбинка', icon: '🪜', path: 'reading/ladder' },
  { id: 'sylwords', name: 'По складах', icon: '📖', path: 'reading/words' },
  { id: 'pictures', name: 'Картинки', icon: '🖼️', path: 'reading/pictures' },
  { id: 'sentences', name: 'Речення', icon: '💬', path: 'reading/sentences' },
  { id: 'dictation', name: 'Диктант', icon: '🔊', path: 'reading/dictation' },
  { id: 'tongue', name: 'Чистомовка', icon: '🗣' },
  { id: 'speech', name: 'Вимова', icon: '👄', href: '#/speech/mirror/lesson' },
];
export const LESSON_PART_IDS = LESSON_PARTS.map((p) => p.id);
/** The reading parts: those that open a reading screen. */
export const READING_PARTS = LESSON_PARTS.filter((p) => p.path?.startsWith('reading')).map((p) => p.id);

/** A new lesson: its letters and words, writing them by hand, then syllables, pictures and the dictation. */
export const DEFAULT_LESSON_PARTS = ['letters', 'words', 'write', 'reading', 'pictures', 'dictation'];
/** A lesson saved before it had parts: its letters and words, as it always was. */
export const OLD_LESSON_PARTS = ['letters', 'words'];

const partOf = (id) => LESSON_PARTS.find((p) => p.id === id);

/** The parts a lesson has, in their order; unknown ones are left out, none at all — the old letters and words. */
export function lessonParts(lesson) {
  const saved = Array.isArray(lesson?.parts) ? lesson.parts : null;
  if (!saved) return OLD_LESSON_PARTS.slice();
  return LESSON_PART_IDS.filter((id) => saved.includes(id));
}

/** The href of a reading part (or «Напиши») in a lesson: #/reading/pictures/lesson, #/write/lesson. */
export const lessonReadingHref = (id) => `#/${partOf(id).path}/lesson`;

/**
 * The steps of a lesson: { id, name, icon, href }. A part with nothing to do is not a step: the words without words,
 * the чистомовка when no letter of the lesson has one (twisterLetter — the first letter that has, or null).
 */
export function lessonPlan(lesson, { twisterLetter = null } = {}) {
  const letters = lesson?.letters || [];
  if (!letters.length) return [];
  const words = lesson.words || [];
  const steps = [];
  for (const id of lessonParts(lesson)) {
    const { name, icon } = partOf(id);
    let href = null;
    if (id === 'letters') href = letterHref(letters[0], 'upper');
    else if (id === 'words') href = words.length ? letterHref(letters[letters.length - 1], 'words') : null;
    else if (id === 'speech') href = partOf(id).href;
    else if (id === 'tongue') href = twisterLetter ? `#/say/${encodeURIComponent(twisterLetter.toLowerCase())}/lesson` : null;
    else href = lessonReadingHref(id);
    if (href) steps.push({ id, name, icon, href });
  }
  return steps;
}

/**
 * Which step of the plan a route is (-1: none): a letter of the lesson — «Літери» (its «Слова» step — «Слова
 * уроку» when the lesson has it), a reading screen, a чистомовка or «Туди й назад» opened as a lesson step — that part.
 */
export function stepOfRoute(plan, route, lessonLetters = []) {
  const at = (id) => plan.findIndex((s) => s.id === id);
  if (route.screen === 'letter') {
    if (!lessonLetters.includes(route.letter)) return -1;
    if (route.step === 'words' && at('words') >= 0) return at('words');
    return at('letters');
  }
  if (!route.lesson) return -1;
  if (route.screen === 'tongue') return at('tongue');
  if (route.screen === 'speechmirror') return at('speech');
  return at(route.screen);
}

/** The step after this one (null: it was the last). */
export const nextStep = (plan, index) => (index >= 0 && index < plan.length - 1 ? plan[index + 1] : null);

/** «Далі в уроці: Диктант» — or, after the last step, «Завершити урок». */
export const nextStepLabel = (plan, index) => {
  const next = nextStep(plan, index);
  return next ? `Далі в уроці: ${next.name}` : 'Завершити урок';
};

/** «Урок: 2 з 5». */
export const lessonProgressText = (plan, index) => (index >= 0 ? `Урок: ${index + 1} з ${plan.length}` : `Урок: ${plan.length} ${pluralUk(plan.length, ['крок', 'кроки', 'кроків'])}`);
