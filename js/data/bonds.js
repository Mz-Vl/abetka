import { NUMBER_WORDS } from './numbers.js';

/**
 * Number bonds within 10 («Склад числа»): a whole 2–10 is made of two parts, one of them is hidden.
 * Shown as a «house»: the whole on the roof, the parts in two windows. Pure helpers: the task, what is said, the hints.
 */
export const BOND_MIN = 2;
export const BOND_MAX = 10;

/** The answers to pick from: 0–10 (the same pad for every whole, so it gives nothing away). */
export const BOND_ANSWERS = Array.from({ length: BOND_MAX + 1 }, (_, i) => i);

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** The hidden part and the known one. */
export const missingOf = ({ a, b, hide }) => (hide === 'a' ? a : b);
export const knownOf = ({ a, b, hide }) => (hide === 'a' ? b : a);

/**
 * A random bond: whole n (BOND_MIN–BOND_MAX, or the given one), parts 1…n−1, the left or the right part hidden.
 * Never the same task twice in a row.
 */
export function makeBond(rnd = Math.random, prev = null, whole = null) {
  const pick = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
  let task;
  for (let tries = 0; tries < 20; tries++) {
    const n = whole ?? pick(BOND_MIN, BOND_MAX);
    const a = pick(1, n - 1);
    task = { n, a, b: n - a, hide: rnd() < 0.5 ? 'b' : 'a' };
    if (!prev || prev.n !== task.n || prev.a !== task.a || prev.hide !== task.hide) return task;
  }
  // tiny chance left: the other part hidden
  return { ...task, hide: task.hide === 'a' ? 'b' : 'a' };
}

/** "7 — це 5 і ?" / "7 — це ? і 2"; solved: "7 — це 5 і 2". */
export function bondText({ n, a, b, hide }, solved = false) {
  const show = (part, v) => (solved || hide !== part ? String(v) : '?');
  return `${n} — це ${show('a', a)} і ${show('b', b)}`;
}

/** "Сім — це п’ять і скільки?" / "Сім — це скільки і два?" */
export function bondQuestion({ n, a, b, hide }) {
  const w = NUMBER_WORDS;
  return hide === 'b' ? `${cap(w[n])} — це ${w[a]} і скільки?` : `${cap(w[n])} — це скільки і ${w[b]}?`;
}

/** "Сім — це п’ять і два." */
export const bondSentence = ({ n, a, b }) => `${cap(NUMBER_WORDS[n])} — це ${NUMBER_WORDS[a]} і ${NUMBER_WORDS[b]}.`;

/** "7 — це 5 і 2." in digits, for the screen. */
export const bondSentenceDigits = (t) => `${bondText(t, true)}.`;

/**
 * The hint after a wrong answer (mistakes: wrong answers so far, this one included): what the picked number
 * would make together with the known part; from the second mistake on — count the empty circles.
 */
/** What is said after a wrong answer: too many or too few; from the second mistake — count the empty circles. */
export function bondHintSpeech(t, picked, mistakes = 1) {
  const said = knownOf(t) + picked > t.n ? 'Ні, забагато.' : 'Ні, замало.';
  return mistakes >= 2 ? `${said} Порахуй порожні кружечки.` : said;
}

export function bondHint(t, picked, mistakes = 1) {
  const k = knownOf(t);
  const sum = k + picked;
  let text = sum > t.n
    ? `Ні, ${k} і ${picked} — це вже ${sum}, більше, ніж ${t.n}.`
    : `Ні, ${k} і ${picked} — це лише ${sum}, а треба ${t.n}.`;
  if (mistakes >= 2) text += ' Порахуй порожні кружечки.';
  return text;
}
