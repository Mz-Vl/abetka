/**
 * Чистомовки progress (stored in this browser, apart from the rest): { done: { "М3": 2 } } — how many times each rhyme
 * was said to the end (the lines one by one, then the whole of it). A letter had one rhyme before: a key with the
 * letter alone («М») is that letter's first rhyme («М1»).
 */
export const TongueProgress = (() => {
  const KEY = 'abetka-tongue-v1';
  const sane = (n) => (Number.isSafeInteger(n) && n > 0 ? n : 0);
  const idOf = (key) => ([...key].length === 1 ? `${key}1` : key);
  let done = {};
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (saved && saved.done && typeof saved.done === 'object') {
      for (const [k, n] of Object.entries(saved.done)) if (sane(n)) done[idOf(k)] = (done[idOf(k)] || 0) + n;
    }
  } catch (e) { /* ignore */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ done })); } catch (e) { /* private mode */ } };
  return {
    finish(id) { done[id] = (done[id] || 0) + 1; save(); },
    times: (id) => done[id] || 0,
    isDone: (id) => Boolean(done[id]),
    /** How many different rhymes were said to the end. */
    count: () => Object.keys(done).length,
    reset() { done = {}; save(); },
  };
})();
