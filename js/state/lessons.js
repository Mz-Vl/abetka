import { wordsForLetter } from '../data/words.js';

/**
 * 7a'. ЗАНЯТТЯ ТА ВЛАСНІ СЛОВА (зберігаються в цьому браузері)
 */
export const LessonStore = (() => {
  const KEY = 'abetka-lessons-v1';
  let data = { lessons: [], activeId: null, customWords: [] };
  try { data = Object.assign(data, JSON.parse(localStorage.getItem(KEY) || '{}') || {}); } catch (e) { /* ignore */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* ignore */ } };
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


// Слова для вправи: слова заняття → власні слова з цією літерою → вбудовані слова
export function wordListFor(letterKey) {
  const lesson = LessonStore.active();
  if (lesson && lesson.words && lesson.words.length) return lesson.words.slice();
  const low = letterKey.toLowerCase();
  const own = LessonStore.customWords().filter(w => w.includes(low));
  const builtIn = wordsForLetter(letterKey).filter(w => !own.includes(w));
  return own.concat(builtIn).slice(0, 10);
}

