import { parseOwnSentences, parseOwnSyllables, parseOwnWords } from '../data/own-reading.js';

/**
 * The parent's own syllables, words and sentences (stored in this browser):
 * { syllables: ['ла', …], words: [{ word, picture }], sentences: [{ text, picture }] }.
 * What is stored is checked again on load, so a hand-edited or old value cannot break the exercises.
 */
export const OwnReading = (() => {
  const KEY = 'abetka-reading-own-v1';
  let data = { syllables: [], words: [], sentences: [] };
  // only strings, { word, picture } and { text, picture } objects; each one checked as if typed in again
  const picOf = (x) => (typeof x.picture === 'string' ? x.picture : '');
  const check = (saved) => ({
    syllables: parseOwnSyllables((saved.syllables || []).filter((x) => typeof x === 'string').join(',')).syllables,
    words: parseOwnWords((saved.words || [])
      .filter((w) => w && typeof w.word === 'string')
      .map((w) => `${w.word} ${picOf(w)}`)
      .join('\n')).words,
    sentences: parseOwnSentences((Array.isArray(saved.sentences) ? saved.sentences : [])
      .filter((x) => x && typeof x.text === 'string' && !x.text.includes('\n'))
      .map((x) => `${x.text} ${picOf(x)}`)
      .join('\n')).sentences,
  });
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (saved && typeof saved === 'object' && Array.isArray(saved.syllables || []) && Array.isArray(saved.words || [])) {
      data = check(saved);
    }
  } catch (e) { /* ignore */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* private mode */ } };
  return {
    get: () => ({ syllables: data.syllables.slice(), words: data.words.map((w) => ({ ...w })), sentences: data.sentences.map((s) => ({ ...s })) }),
    set({ syllables = [], words = [], sentences = [] }) {
      data = { syllables: syllables.slice(), words: words.map((w) => ({ ...w })), sentences: sentences.map((s) => ({ ...s })) };
      save();
    },
  };
})();
