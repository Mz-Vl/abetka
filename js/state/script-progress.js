import { UKRAINIAN_ALPHABET_ORDER } from '../data/alphabet.js';

/**
 * «Знайди писану літеру» progress (stored in this browser, apart from the rest):
 * { letters: { "Н": { right: 3, wrong: 1 } }, rounds: 2 } — for each letter asked: found at the first try, or not
 * (once a question); whole rounds (all 33 letters) done.
 */
export const ScriptProgress = (() => {
  const KEY = 'abetka-script-find-v1';
  const sane = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0);
  const empty = () => ({ letters: {}, rounds: 0 });
  let data = empty();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (saved && typeof saved === 'object') {
      data.rounds = sane(saved.rounds);
      for (const l of UKRAINIAN_ALPHABET_ORDER) {
        const e = saved.letters?.[l];
        if (e && typeof e === 'object') data.letters[l] = { right: sane(e.right), wrong: sane(e.wrong) };
      }
    }
  } catch (e) { /* ignore */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* private mode */ } };
  const entry = (l) => (data.letters[l] ||= { right: 0, wrong: 0 });
  return {
    /** The letter was found without a mistake. */
    right(l) { entry(l).right += 1; save(); },
    /** The letter was asked and a wrong one was tapped first (counted once a question). */
    missed(l) { entry(l).wrong += 1; save(); },
    roundDone() { data.rounds += 1; save(); },
    letter: (l) => ({ right: 0, wrong: 0, ...data.letters[l] }),
    stats: () => JSON.parse(JSON.stringify(data.letters)),
    found: () => Object.values(data.letters).reduce((sum, e) => sum + e.right, 0),
    rounds: () => data.rounds,
    reset() { data = empty(); save(); },
  };
})();
