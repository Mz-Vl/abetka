import { UKRAINIAN_ALPHABET_ORDER } from '../data/alphabet.js';

/**
 * Child's progress (stored in this browser)
 */
export const ProgressStore = (() => {
  const KEY = 'abetka-progress-v1';
  let data = {};
  try { data = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { data = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* private mode */ } };
  const entry = (ch) => (data[ch] = data[ch] || { upper: 0, lower: 0, game: [] });
  // progress saved before the counter existed has stars but no count: that is one attempt
  const timesOf = (e, k) => (Number.isFinite(e[`${k}Times`]) ? e[`${k}Times`] : (e[k] > 0 ? 1 : 0));
  const api = {
    get: (ch) => data[ch] || { upper: 0, lower: 0, game: [] },
    // Called every time a letter form is traced to the end: keeps the best stars and counts the attempts
    setStars(ch, caseKey, stars) {
      const e = entry(ch);
      const k = caseKey === 'uppercase' ? 'upper' : 'lower';
      e[`${k}Times`] = timesOf(e, k) + 1;
      e[k] = Math.max(e[k] || 0, stars);
      save();
    },
    /** How many times the letter was written in both forms (capital and small). */
    times(ch) {
      const e = api.get(ch);
      return Math.min(timesOf(e, 'upper'), timesOf(e, 'lower'));
    },
    markGameTask(ch, idx) {
      const e = entry(ch);
      if (!e.game.includes(idx)) e.game.push(idx);
      save();
    },
    status(ch) {
      const e = api.get(ch);
      const n = [e.upper > 0, e.lower > 0, (e.game || []).length >= 4].filter(Boolean).length;
      return n === 3 ? 'done' : (n > 0 ? 'partial' : 'none');
    },
    doneCount: () => UKRAINIAN_ALPHABET_ORDER.filter(c => api.status(c) === 'done').length,
    reset() { data = {}; save(); }
  };
  return api;
})();

