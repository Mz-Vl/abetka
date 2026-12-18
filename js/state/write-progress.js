import { UKRAINIAN_ALPHABET_ORDER } from '../data/alphabet.js';

/**
 * «Письмо» progress (stored in this browser, apart from the rest), by the letter as written — «М» and «м» apart:
 * { letters: { "М": { right: 3, wrong: 1, mirror: 1 } }, rounds: 2 } — written well at the first try, or not
 * (once a task); written the other way round (once a task); whole rounds done.
 */
export const WriteProgress = (() => {
  const KEY = 'abetka-write-v1';
  const KEYS = UKRAINIAN_ALPHABET_ORDER.flatMap((l) => [l, l.toLowerCase()]);
  const sane = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0);
  const empty = () => ({ letters: {}, rounds: 0 });
  let data = empty();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (saved && typeof saved === 'object') {
      data.rounds = sane(saved.rounds);
      for (const k of KEYS) {
        const e = saved.letters?.[k];
        if (e && typeof e === 'object') data.letters[k] = { right: sane(e.right), wrong: sane(e.wrong), mirror: sane(e.mirror) };
      }
    }
  } catch (e) { /* ignore */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* private mode */ } };
  const entry = (k) => (data.letters[k] ||= { right: 0, wrong: 0, mirror: 0 });
  return {
    /** Written well at the first try. */
    right(k) { entry(k).right += 1; save(); },
    /** The first try of a task went wrong (counted once a task). */
    missed(k) { entry(k).wrong += 1; save(); },
    /** Written the other way round (counted once a task). */
    mirrored(k) { entry(k).mirror += 1; save(); },
    roundDone() { data.rounds += 1; save(); },
    letter: (k) => ({ right: 0, wrong: 0, mirror: 0, ...data.letters[k] }),
    stats: () => JSON.parse(JSON.stringify(data.letters)),
    written: () => Object.values(data.letters).reduce((sum, e) => sum + e.right, 0),
    rounds: () => data.rounds,
    reset() { data = empty(); save(); },
  };
})();
