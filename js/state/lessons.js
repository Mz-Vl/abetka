import { addApostrophes } from '../data/apostrophe.js';
import { wordsForLetter } from '../data/words.js';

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


// Words for the exercise: lesson words → custom words with this letter → built-in words
export function wordListFor(letterKey) {
  const lesson = LessonStore.active();
  if (lesson && lesson.words && lesson.words.length) return lesson.words.slice();
  const low = letterKey.toLowerCase();
  const own = LessonStore.customWords().filter(w => w.toLowerCase().includes(low));
  const ownLower = own.map(w => w.toLowerCase());
  const builtIn = wordsForLetter(letterKey).filter(w => !ownLower.includes(w.toLowerCase()));
  return own.concat(builtIn).slice(0, 10);
}

