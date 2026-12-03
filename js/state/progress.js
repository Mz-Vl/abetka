import { UKRAINIAN_ALPHABET_ORDER } from '../data/alphabet.js';

/**
 * 7a. ПРОГРЕС ДИТИНИ (зберігається в цьому браузері)
 */
export const ProgressStore = (() => {
  const KEY = 'abetka-progress-v1';
  let data = {};
  try { data = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { data = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* приватний режим */ } };
  const entry = (ch) => (data[ch] = data[ch] || { upper: 0, lower: 0, game: [] });
  const api = {
    get: (ch) => data[ch] || { upper: 0, lower: 0, game: [] },
    setStars(ch, caseKey, stars) {
      const e = entry(ch);
      const k = caseKey === 'uppercase' ? 'upper' : 'lower';
      e[k] = Math.max(e[k] || 0, stars);
      save();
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

