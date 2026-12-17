import { LINE_MAX, NUMBER_WORDS } from './numbers.js';

/**
 * Counting objects («Лічба»): a card of the same objects, 1–10 (or 11–20), the child counts them and picks the
 * number. Pure helpers: the task, the rows and what is shown and said.
 */

/** The objects, with how «скільки …?» names them (genitive plural). */
export const COUNT_OBJECTS = [
  { emoji: '🍎', many: 'яблук' },
  { emoji: '🍐', many: 'груш' },
  { emoji: '🐟', many: 'рибок' },
  { emoji: '⭐', many: 'зірочок' },
  { emoji: '🌸', many: 'квіточок' },
  { emoji: '🐞', many: 'сонечок' },
  { emoji: '🍓', many: 'полуниць' },
  { emoji: '🎈', many: 'кульок' },
  { emoji: '🐥', many: 'курчат' },
  { emoji: '🍄', many: 'грибів' },
];

/** Objects stand in rows of five, as in a school «рамка»: a full row is five at a glance. */
export const COUNT_ROW = 5;

/**
 * A random task: n within 1–10, or 11–20 when max is 20 (then it is past ten). Never the same number twice in a row,
 * nor the same object.
 */
export function makeCount(rnd = Math.random, prev = null, max = LINE_MAX) {
  const pick = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
  const lo = max > LINE_MAX ? LINE_MAX + 1 : 1;
  const hi = max > LINE_MAX ? max : LINE_MAX;
  let n = pick(lo, hi);
  if (prev && prev.n === n) n = n === hi ? lo : n + 1;
  let i = pick(0, COUNT_OBJECTS.length - 1);
  if (prev && COUNT_OBJECTS[i].emoji === prev.emoji) i = (i + 1) % COUNT_OBJECTS.length;
  return { n, ...COUNT_OBJECTS[i] };
}

/** How many stand in each row: 12 → [5, 5, 2]. */
export function countRows(n, row = COUNT_ROW) {
  const rows = [];
  for (let left = n; left > 0; left -= row) rows.push(Math.min(row, left));
  return rows;
}

/** "Скільки яблук? Порахуй." */
export const countQuestion = ({ many }) => `Скільки ${many}? Порахуй.`;

/** "Правильно! Сім." — the number alone: «сім яблук», «два яблука» would need the noun to agree. */
export const countRightSpeech = ({ n }) => `Правильно! ${NUMBER_WORDS[n].charAt(0).toUpperCase()}${NUMBER_WORDS[n].slice(1)}.`;

/**
 * The hint after a wrong number (mistakes: how many so far, this one included). It never tells the number, nor
 * whether there are more or fewer: first to count again touching each one, then how the rows help.
 */
export function countHint(task, mistakes = 1) {
  if (mistakes >= 2 && task.n > COUNT_ROW) {
    return { text: `Ні. У повному рядку — ${COUNT_ROW}. Рахуй рядками: п’ять, а далі — ще по одному.`, speech: 'Ні. Рахуй рядками.' };
  }
  return { text: 'Ні. Порахуй ще раз: торкайся кожного — порахований позначиться.', speech: 'Ні. Порахуй ще раз.' };
}
