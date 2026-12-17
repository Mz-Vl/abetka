import { cleanSelfCheck, rateSelfCheck } from '../data/self-check.js';

/** The child's own answers at the end of reading rounds (stored in this browser): { ladder: { easy, practice } }. */
export const SelfCheck = (() => {
  const KEY = 'abetka-self-check-v1';
  let counts = {};
  try {
    counts = cleanSelfCheck(JSON.parse(localStorage.getItem(KEY) || '{}'));
  } catch (e) { /* ignore */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(counts)); } catch (e) { /* private mode */ } };
  return {
    rate(key, answer, previous = null) {
      counts = rateSelfCheck(counts, key, answer, previous);
      save();
    },
    all: () => ({ ...counts }),
    reset() { counts = {}; save(); },
  };
})();
