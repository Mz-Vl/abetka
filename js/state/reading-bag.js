import { drawFromBag } from '../data/bag.js';

/**
 * What each reading exercise has already shown in its current pass (stored in this browser), so the words and
 * syllables go round all of them before any comes back — also from one day to the next.
 * { blend: ['ма', …], ladder: ['мама', …], sylwords: […], pictures: […] }
 */
export const ReadingBag = (() => {
  const KEY = 'abetka-reading-seen-v1';
  const MAX = 400; // keys kept per exercise
  let data = {};
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (saved && typeof saved === 'object') {
      Object.entries(saved).forEach(([kind, list]) => {
        if (Array.isArray(list)) data[kind] = list.filter((k) => typeof k === 'string').slice(-MAX);
      });
    }
  } catch (e) { /* ignore */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* private mode */ } };
  return {
    /**
     * A picker for the rounds of one exercise: (items, n, avoidKey) → n items not shown in this pass.
     * keyOf — the key of an item (its word or syllable).
     */
    picker(kind, keyOf, rnd = Math.random) {
      return (items, n, avoid = null) => {
        const byKey = new Map(items.map((it) => [keyOf(it), it]));
        const { picked, seen } = drawFromBag([...byKey.keys()], data[kind] || [], n, rnd, avoid);
        data[kind] = seen.slice(-MAX);
        save();
        return picked.map((k) => byKey.get(k));
      };
    },
    seen: (kind) => (data[kind] || []).slice(),
    reset() { data = {}; save(); },
  };
})();
