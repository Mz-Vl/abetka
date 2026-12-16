import { LETTER_PHONETICS, UKRAINIAN_ALPHABET_ORDER, spokenCase } from './alphabet.js';

/**
 * «Знайди писану літеру»: all the script letters in a table, the voice asks for one («Знайди букву Ен»), the printed
 * letter is shown; the child finds its script form. Pure helpers — easy to unit test.
 */

/** What the table shows: pairs «Аа», only capitals, only small letters. */
export const SF_CASES = ['both', 'upper', 'lower'];
export const SF_ORDERS = ['alpha', 'mixed'];
export const sfCase = (c) => (SF_CASES.includes(c) ? c : 'both');
export const sfOrder = (o) => (SF_ORDERS.includes(o) ? o : 'alpha');
/** A letter missed comes back this many questions later (so it is practised again soon). */
export const SF_AGAIN_AFTER = 3;
/** Wrong taps before the right letter pulses. */
export const SF_NUDGE_AFTER = 2;

/** A copy of the list, shuffled (Fisher–Yates). */
export function shuffled(list, rnd = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * The letters in the table: in alphabet order, or shuffled — then never in alphabet order and never the same layout
 * as before (so the child does not learn where a letter stands).
 */
export function tableOrder(order, rnd = Math.random, prev = null) {
  const abc = UKRAINIAN_ALPHABET_ORDER;
  if (sfOrder(order) === 'alpha') return [...abc];
  const same = (a, b) => Boolean(b) && a.length === b.length && a.every((v, i) => v === b[i]);
  let list = abc;
  for (let tries = 0; tries < 20; tries++) {
    list = shuffled(abc, rnd);
    if (!same(list, abc) && !same(list, prev)) return list;
  }
  return [...list.slice(1), list[0]];
}

/** The questions of a round: every letter once, shuffled; the first is not the last one asked before. */
export function makeQueue(rnd = Math.random, avoidFirst = null) {
  const q = shuffled(UKRAINIAN_ALPHABET_ORDER, rnd);
  if (q[0] === avoidFirst && q.length > 1) [q[0], q[1]] = [q[1], q[0]];
  return q;
}

/** A missed letter is asked again SF_AGAIN_AFTER questions later (or at the end), once. */
export function askAgain(queue, letter, after = SF_AGAIN_AFTER) {
  if (queue.includes(letter)) return queue;
  const q = [...queue];
  q.splice(Math.min(after - 1, q.length), 0, letter);
  return q;
}

/** The printed letter shown for the question: «Нн», «Н» or «н». */
export function shownTarget(letter, caseMode) {
  const low = letter.toLowerCase();
  return { both: `${letter}${low}`, upper: letter, lower: low }[sfCase(caseMode)];
}

const isSign = (letter) => letter === 'Ь';

/** The question: «Знайди: Нн» on the screen, «Знайди букву Ен.» / «Знайди велику букву Ен.» aloud. */
export function sfQuestion(letter, caseMode) {
  const c = sfCase(caseMode);
  const acc = spokenCase(LETTER_PHONETICS[letter], 'acc');
  const which = isSign(letter) || c === 'both' ? '' : { upper: 'велику ', lower: 'маленьку ' }[c];
  const target = shownTarget(letter, c);
  return {
    text: `Знайди писану «${target}»`,
    speech: `Знайди ${which}${acc}.`,
  };
}

/** After a right tap. */
export function sfRight(letter, caseMode) {
  return {
    text: `Так! Це «${shownTarget(letter, caseMode)}» ⭐`,
    speech: `Так! Це ${LETTER_PHONETICS[letter].spoken}.`,
  };
}

/** After a wrong tap: what was tapped, and what to look for. */
export function sfWrong(picked, target, caseMode) {
  return {
    text: `Це «${shownTarget(picked, caseMode)}». Шукай «${shownTarget(target, caseMode)}».`,
    speech: `Це ${LETTER_PHONETICS[picked].spoken}. Шукай ${spokenCase(LETTER_PHONETICS[target], 'acc')}.`,
  };
}

/** The end of a round. */
export function sfRoundDone(firstTry, total) {
  const all = firstTry === total;
  return {
    text: all ? `Усі ${total} літери знайдено з першого разу! 🏆` : `Усі ${total} літери знайдено! З першого разу — ${firstTry} ⭐`,
    speech: all ? 'Молодець! Усі літери з першого разу!' : 'Молодець! Усі літери знайдено.',
  };
}

/**
 * The letters mixed up most often: { letter: { right, wrong } } → the letters with mistakes, most first
 * (then the fewest right answers, then alphabet order); at most `count`.
 */
export function trickyLetters(stats, count = 3) {
  const abc = UKRAINIAN_ALPHABET_ORDER;
  return Object.entries(stats || {})
    .filter(([l, s]) => abc.includes(l) && s && s.wrong > 0)
    .sort(([a, s], [b, t]) => t.wrong - s.wrong || s.right - t.right || abc.indexOf(a) - abc.indexOf(b))
    .slice(0, count)
    .map(([l]) => l);
}
