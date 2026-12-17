import { LINE_MAX, NUMBER_WORDS } from './numbers.js';

/**
 * Neighbours of a number («Сусіди числа»): «? 7 ?» — the number before it and the number after it, picked one after
 * the other on a pad. Pure helpers: the task and what is shown and said.
 */

/** The two slots, in the order they are asked. */
export const NEIGHBOR_SIDES = ['before', 'after'];

/** A number with both neighbours in the range: 1–9 within 10, 11–19 within 20 (past ten). Never twice in a row. */
export function makeNeighbors(rnd = Math.random, prev = null, max = LINE_MAX) {
  const lo = max > LINE_MAX ? LINE_MAX + 1 : 1;
  const hi = max - 1;
  let n = lo + Math.floor(rnd() * (hi - lo + 1));
  if (prev && prev.n === n) n = n === hi ? lo : n + 1;
  return { n };
}

/** The right number for a side. */
export const neighborOf = ({ n }, side) => (side === 'before' ? n - 1 : n + 1);

/** "Назви сусідів числа сім." */
export const neighborsQuestion = ({ n }) => `Назви сусідів числа ${NUMBER_WORDS[n]}.`;

/** "Яке число стоїть перед числом 7?" (on the screen, in digits) and the same said in words. */
export function sideQuestion({ n }, side) {
  const where = side === 'before' ? 'перед числом' : 'після числа';
  return { text: `Яке число стоїть ${where} ${n}?`, speech: `Яке число стоїть ${where} ${NUMBER_WORDS[n]}?` };
}

/**
 * The hint after a wrong number (mistakes on this side, this one included). It never tells the number: first to
 * count, then that the neighbour before is one less and the one after is one more.
 */
export function neighborHint({ n }, side, picked, mistakes = 1) {
  if (picked === n) return { text: `Ні, ${n} — це саме число. Шукаємо його сусіда.`, speech: 'Ні, це саме число.' };
  const where = side === 'before' ? 'перед' : 'після';
  if (mistakes >= 2) {
    const how = side === 'before' ? 'на 1 менше' : 'на 1 більше';
    return { text: `Ні. Число ${where} ${n} — ${how}.`, speech: `Ні. Воно ${how}.` };
  }
  return { text: `Ні. Порахуй: яке число стоїть ${where} ${n}, коли рахуємо по порядку?`, speech: 'Ні. Порахуй по порядку.' };
}

/** "Правильно! Сусіди числа сім — шість і вісім." */
export const neighborsRightSpeech = ({ n }) => `Правильно! Сусіди числа ${NUMBER_WORDS[n]} — ${NUMBER_WORDS[n - 1]} і ${NUMBER_WORDS[n + 1]}.`;
