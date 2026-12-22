import { UKRAINIAN_ALPHABET_ORDER } from '../data/alphabet.js';

/**
 * Letters the child took one for the other in other exercises (stored in this browser, apart from the rest):
 * «Писані літери» — asked for И, tapped Н; «Письмо» — asked for И, wrote what looks like Н. Counted once a task:
 * { pairs: { "ин": { script: 2, write: 1 } } } — the pair's letters in the order of the alphabet, small.
 * «Схожі літери» offers the pairs met often (🔎), «Успіхи дитини» tells them to the grown-up.
 */
export const CONFUSION_SOURCES = ['script', 'write'];
/** A pair is offered after this many mix-ups. */
export const MIN_CONFUSIONS = 2;

/** The pair's id: both letters, small, in the order of the alphabet (null when they are not two letters). */
export function confusionId(a, b) {
  const [x, y] = [a, b].map((l) => String(l || '').toUpperCase());
  if (x === y || !UKRAINIAN_ALPHABET_ORDER.includes(x) || !UKRAINIAN_ALPHABET_ORDER.includes(y)) return null;
  const order = (l) => UKRAINIAN_ALPHABET_ORDER.indexOf(l);
  return (order(x) < order(y) ? x + y : y + x).toLowerCase();
}

export const Confusions = (() => {
  const KEY = 'abetka-confusions-v1';
  const sane = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0);
  const empty = () => ({ pairs: {} });
  let data = empty();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    for (const [id, e] of Object.entries(saved?.pairs || {})) {
      if (confusionId(id[0], id[1]) !== id || [...id].length !== 2 || !e || typeof e !== 'object') continue;
      data.pairs[id] = Object.fromEntries(CONFUSION_SOURCES.map((s) => [s, sane(e[s])]));
    }
  } catch (e) { /* ignore */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* private mode */ } };
  const total = (e) => CONFUSION_SOURCES.reduce((sum, s) => sum + e[s], 0);
  return {
    /** `asked` was wanted, `taken` was tapped or written instead, in `source`. */
    add(asked, taken, source) {
      const id = confusionId(asked, taken);
      if (!id || !CONFUSION_SOURCES.includes(source)) return;
      const e = (data.pairs[id] ||= Object.fromEntries(CONFUSION_SOURCES.map((s) => [s, 0])));
      e[source] += 1;
      save();
    },
    /** The pairs mixed up at least `min` times, most first: [{ id, count, script, write }]. */
    often(min = MIN_CONFUSIONS) {
      return Object.entries(data.pairs)
        .map(([id, e]) => ({ id, count: total(e), ...e }))
        .filter((e) => e.count >= min)
        .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id, 'uk'));
    },
    stats: () => JSON.parse(JSON.stringify(data.pairs)),
    reset() { data = empty(); save(); },
  };
})();
