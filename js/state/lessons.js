import { APOSTROPHE, addApostrophes } from '../data/apostrophe.js';
import { wordsForLetter } from '../data/words.js';

/** The name a lesson gets when nobody types one: «Літери А, Е, Т». */
export const autoLessonName = (letters) => (letters.length ? `Літери ${letters.join(', ')}` : '');

/**
 * The name field after the letters change: a name that was made from the letters (or left empty) follows them,
 * a name the teacher typed stays as it is.
 */
export function followLessonName(currentName, oldLetters, newLetters) {
  const name = currentName.trim();
  return !name || name === autoLessonName(oldLetters) ? autoLessonName(newLetters) : currentName;
}

/**
 * Lessons and custom words (stored in this browser)
 */
export const LessonStore = (() => {
  const KEY = 'abetka-lessons-v1';
  let data = { lessons: [], activeId: null, customWords: [] };
  try { data = Object.assign(data, JSON.parse(localStorage.getItem(KEY) || '{}') || {}); } catch (e) { /* ignore */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* ignore */ } };
  // words saved before an apostrophe rule existed (піря) get the apostrophe now (пір’я)
  const fixWords = (list) => Array.from(new Set((Array.isArray(list) ? list : []).map((w) => addApostrophes(w).word)));
  const before = JSON.stringify(data);
  data.customWords = fixWords(data.customWords);
  (data.lessons || []).forEach((l) => { l.words = fixWords(l.words); });
  if (JSON.stringify(data) !== before) save();
  return {
    all: () => data.lessons.slice(),
    get: (id) => data.lessons.find(l => l.id === id) || null,
    active: () => data.lessons.find(l => l.id === data.activeId) || null,
    setActive(id) { data.activeId = id || null; save(); },
    upsert(lesson) {
      const idx = data.lessons.findIndex(l => l.id === lesson.id);
      if (idx >= 0) data.lessons[idx] = lesson; else data.lessons.push(lesson);
      save();
    },
    remove(id) {
      data.lessons = data.lessons.filter(l => l.id !== id);
      if (data.activeId === id) data.activeId = null;
      save();
    },
    customWords: () => data.customWords.slice(),
    addCustomWord(w) { if (!data.customWords.includes(w)) { data.customWords.unshift(w); save(); } },
    removeCustomWord(w) { data.customWords = data.customWords.filter(x => x !== w); save(); }
  };
})();


const isSyllable = (w) => w.replaceAll(APOSTROPHE, '').length <= 2;

/**
 * A new practice order for lesson words, so a child does not learn the list by heart.
 * Syllables («ма», «ан») still come before words — easy first — but each group is shuffled.
 * avoidFirst: the item that opened the previous run; it does not open this one when there is a choice.
 */
export function mixWords(list, { rnd = Math.random, avoidFirst = null } = {}) {
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.floor(rnd() * (i + 1)));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const syllables = shuffle(list.filter(isSyllable));
  const words = shuffle(list.filter((w) => !isSyllable(w)));
  const first = syllables.length ? syllables : words;
  if (first.length > 1 && first[0] === avoidFirst) [first[0], first[1]] = [first[1], first[0]];
  return syllables.concat(words);
}

/**
 * The order of the active lesson's words for this run. It is kept for the browser tab
 * (sessionStorage), so a reload or going back to a letter does not reshuffle mid-lesson;
 * a new run (starting the lesson, "Words again", "Restart") calls reshuffleLessonWords.
 */
const ORDER_KEY = 'abetka-lesson-order-v1';
let memoryOrder = null;
const readOrder = () => {
  try { return JSON.parse(sessionStorage.getItem(ORDER_KEY) || 'null') || memoryOrder; } catch (e) { return memoryOrder; }
};
const writeOrder = (o) => {
  memoryOrder = o;
  try { sessionStorage.setItem(ORDER_KEY, JSON.stringify(o)); } catch (e) { /* ignore */ }
};
const sameWords = (a, b) => Array.isArray(a) && a.length === b.length && a.every((w) => b.includes(w));

export function lessonWordOrder(lesson, rnd = Math.random) {
  const words = lesson.words || [];
  const saved = readOrder();
  if (saved && saved.id === lesson.id && sameWords(saved.order, words)) return saved.order.slice();
  // first run, or the lesson's words were edited: a fresh order
  const order = mixWords(words, { rnd, avoidFirst: saved && saved.id === lesson.id ? saved.order[0] : null });
  writeOrder({ id: lesson.id, order });
  return order.slice();
}

export function reshuffleLessonWords(lesson, rnd = Math.random) {
  if (!lesson) return [];
  const saved = readOrder();
  const avoidFirst = saved && saved.id === lesson.id ? saved.order[0] : null;
  const order = mixWords(lesson.words || [], { rnd, avoidFirst });
  writeOrder({ id: lesson.id, order });
  return order.slice();
}

// Words for the exercise: lesson words (in this run's order) → custom words with this letter → built-in words
export function wordListFor(letterKey) {
  const lesson = LessonStore.active();
  if (lesson && lesson.words && lesson.words.length) return lessonWordOrder(lesson);
  const low = letterKey.toLowerCase();
  const own = LessonStore.customWords().filter(w => w.toLowerCase().includes(low));
  const ownLower = own.map(w => w.toLowerCase());
  const builtIn = wordsForLetter(letterKey).filter(w => !ownLower.includes(w.toLowerCase()));
  return own.concat(builtIn).slice(0, 10);
}

