/**
 * «Схожі літери» progress (stored in this browser): { pairs: { "ин": { right: 5, wrong: 2, rounds: 1 } }, seen: [] } —
 * for each pair: tasks right at the first try, tasks with a mistake (once a task), whole rounds; `seen`: the pairs
 * whose «Чим відрізняються» was shown open once.
 */
export const SimilarProgress = (() => {
  const KEY = 'abetka-similar-v1';
  const sane = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0);
  const isId = (id) => typeof id === 'string' && [...id].length === 2;
  const empty = () => ({ pairs: {}, seen: [] });
  let data = empty();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (saved && typeof saved === 'object') {
      for (const [id, e] of Object.entries(saved.pairs || {})) {
        if (isId(id) && e && typeof e === 'object') data.pairs[id] = { right: sane(e.right), wrong: sane(e.wrong), rounds: sane(e.rounds) };
      }
      if (Array.isArray(saved.seen)) data.seen = saved.seen.filter(isId);
    }
  } catch (e) { /* ignore */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* private mode */ } };
  const entry = (id) => (data.pairs[id] ||= { right: 0, wrong: 0, rounds: 0 });
  return {
    right(id) { entry(id).right += 1; save(); },
    missed(id) { entry(id).wrong += 1; save(); },
    roundDone(id) { entry(id).rounds += 1; save(); },
    pair: (id) => ({ right: 0, wrong: 0, rounds: 0, ...data.pairs[id] }),
    /** A pair still mixed up: at least 3 mistakes, and more than one for every three right. */
    hard(id) { const e = data.pairs[id]; return Boolean(e) && e.wrong >= 3 && e.wrong * 3 > e.right; },
    seen: (id) => data.seen.includes(id),
    markSeen(id) { if (!data.seen.includes(id)) { data.seen.push(id); save(); } },
    total: () => Object.values(data.pairs).reduce((sum, e) => sum + e.right, 0),
    stats: () => JSON.parse(JSON.stringify(data.pairs)),
    reset() { data = empty(); save(); },
  };
})();
