/**
 * Чистомовки progress (stored in this browser, apart from the rest): { done: { "М": 2 } } — how many times each rhyme
 * was said to the end (the lines one by one, then the whole of it).
 */
export const TongueProgress = (() => {
  const KEY = 'abetka-tongue-v1';
  const sane = (n) => (Number.isSafeInteger(n) && n > 0 ? n : 0);
  let done = {};
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (saved && saved.done && typeof saved.done === 'object') {
      for (const [l, n] of Object.entries(saved.done)) if (sane(n)) done[l] = n;
    }
  } catch (e) { /* ignore */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ done })); } catch (e) { /* private mode */ } };
  return {
    finish(letter) { done[letter] = (done[letter] || 0) + 1; save(); },
    times: (letter) => done[letter] || 0,
    isDone: (letter) => Boolean(done[letter]),
    /** How many different rhymes were said to the end. */
    count: () => Object.keys(done).length,
    reset() { done = {}; save(); },
  };
})();
