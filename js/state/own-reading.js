import { parseOwnSyllables, parseOwnWords } from '../data/own-reading.js';

/**
 * The parent's own syllables and words (stored in this browser): { syllables: ['ла', …], words: [{ word, picture }] }.
 * What is stored is checked again on load, so a hand-edited or old value cannot break the exercises.
 */
export const OwnReading = (() => {
  const KEY = 'abetka-reading-own-v1';
  let data = { syllables: [], words: [] };
  // only strings and { word, picture } objects; each one checked as if typed in again
  const check = (saved) => ({
    syllables: parseOwnSyllables((saved.syllables || []).filter((x) => typeof x === 'string').join(',')).syllables,
    words: parseOwnWords((saved.words || [])
      .filter((w) => w && typeof w.word === 'string')
      .map((w) => `${w.word} ${typeof w.picture === 'string' ? w.picture : ''}`)
      .join('\n')).words,
  });
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (saved && typeof saved === 'object' && Array.isArray(saved.syllables || []) && Array.isArray(saved.words || [])) {
      data = check(saved);
    }
  } catch (e) { /* ignore */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* private mode */ } };
  return {
    get: () => ({ syllables: data.syllables.slice(), words: data.words.map((w) => ({ ...w })) }),
    set({ syllables = [], words = [] }) { data = { syllables: syllables.slice(), words: words.map((w) => ({ ...w })) }; save(); },
  };
})();
