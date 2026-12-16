import { NUMBER_WORDS } from './numbers.js';

/**
 * The Schulte table («Таблиця Шульте»): the numbers 1…n² scattered over an n×n grid; the child taps them in order
 * as fast as they can. 3×3 (1–9) to start with, 4×4 (1–16) as in the primer; forwards or backwards; ones, tens
 * (10…160) or hundreds (100…1600). The table is made of ranks 1…n², a cell shows rank × step.
 * Pure helpers — easy to unit test.
 */

export const SCHULTE_SIZES = [3, 4];
export const SCHULTE_DEFAULT_SIZE = 4;
/** Wrong taps while looking for one number before its cell is shown (a gentle pulse). */
export const SCHULTE_NUDGE_AFTER = 3;

export const schulteSize = (size) => (SCHULTE_SIZES.includes(Number(size)) ? Number(size) : SCHULTE_DEFAULT_SIZE);

/**
 * A shuffled table of 1…size² (row by row). Not in order and not the same as the previous one
 * (Fisher–Yates with rnd; tried again in the rare case it is).
 */
export function makeSchulte(size = SCHULTE_DEFAULT_SIZE, rnd = Math.random, prev = null) {
  const n = schulteSize(size) ** 2;
  const same = (a, b) => Boolean(b) && a.length === b.length && a.every((v, i) => v === b[i]);
  let cells;
  for (let tries = 0; tries < 20; tries++) {
    cells = Array.from({ length: n }, (_, i) => i + 1);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [cells[i], cells[j]] = [cells[j], cells[i]];
    }
    const inOrder = cells.every((v, i) => v === i + 1) || cells.every((v, i) => v === n - i);
    if (!inOrder && !same(cells, prev)) return cells;
  }
  // a broken rnd: one swap makes it differ from both
  [cells[0], cells[1]] = [cells[1], cells[0]];
  return cells;
}

/** The way to go: forwards (1, 2, 3…) or backwards (16, 15, 14…). */
export const SCHULTE_ORDERS = ['up', 'down'];
/** What is counted: ones (1…16), tens (10…160) or hundreds (100…1600). */
export const SCHULTE_STEPS = [1, 10, 100];
export const schulteOrder = (order) => (SCHULTE_ORDERS.includes(order) ? order : 'up');
export const schulteStep = (step) => (SCHULTE_STEPS.includes(Number(step)) ? Number(step) : 1);

/** A table's kind: size, order and step, all checked. */
export function schulteMode({ size, order, step } = {}) {
  return { size: schulteSize(size), order: schulteOrder(order), step: schulteStep(step) };
}

/** The numbers to find, in the order to find them: 1…16, 16…1, 10…160, 160…10… */
export function schulteSequence(mode) {
  const { size, order, step } = schulteMode(mode);
  const ranks = Array.from({ length: size * size }, (_, i) => i + 1);
  if (order === 'down') ranks.reverse();
  return ranks.map((r) => r * step);
}

/** Where the record is kept: "4" for 1–16 (as before), "4-down", "3-x10", "4-down-x100"… */
export function schulteKey(mode) {
  const { size, order, step } = schulteMode(mode);
  return `${size}${order === 'down' ? '-down' : ''}${step > 1 ? `-x${step}` : ''}`;
}

/** «1–16», «16–1», «10–90», «1600–100»: the first and the last number to find. */
export function schulteLabel(mode) {
  const seq = schulteSequence(mode);
  return `${seq[0]}–${seq[seq.length - 1]}`;
}

/** Every kind of table, in the order the records are listed: ones, tens, hundreds; forwards, backwards; 3×3, 4×4. */
export const SCHULTE_KEYS = SCHULTE_STEPS.flatMap((step) => SCHULTE_ORDERS.flatMap(
  (order) => SCHULTE_SIZES.map((size) => schulteKey({ size, order, step })),
));

/** The record keys back to their labels («4-down» → «16–1»); unknown keys give null. */
export function schulteKeyLabel(key) {
  const m = /^([34])(-down)?(?:-x(10|100))?$/.exec(String(key));
  return m ? schulteLabel({ size: Number(m[1]), order: m[2] ? 'down' : 'up', step: Number(m[3] || 1) }) : null;
}

// after «від», «до» and «з»: «від шістнадцяти до одного», «почни з десяти»
const GENITIVE = {
  1: 'одного', 9: 'дев’яти', 16: 'шістнадцяти', 10: 'десяти', 90: 'дев’яноста', 160: 'ста шістдесяти',
  100: 'ста', 900: 'дев’ятисот', 1600: 'тисячі шестисот',
};
const WHAT = { 1: 'числа', 10: 'десятки', 100: 'сотні' };
// «з одного», but «зі ста» (easier to say before «ст»)
const from = (word) => `${/^ст/.test(word) ? 'зі' : 'з'} ${word}`;

/** The task: on the screen with digits, aloud with words. */
export function schulteQuestion(modeOrSize) {
  const mode = schulteMode(typeof modeOrSize === 'object' ? modeOrSize : { size: modeOrSize });
  const seq = schulteSequence(mode);
  const [first, last] = [seq[0], seq[seq.length - 1]];
  const how = mode.order === 'down' ? 'у зворотному порядку' : 'по порядку';
  const what = WHAT[mode.step];
  return {
    text: `Знайди ${what} від ${first} до ${last} ${how}. Почни з ${first}.`,
    speech: `Знайди ${what} від ${GENITIVE[first]} до ${GENITIVE[last]} ${how}. Почни ${from(GENITIVE[first])}.`,
  };
}

/** A number said aloud: words up to 20, digits after (the voice reads them). */
export const sayNumber = (n) => NUMBER_WORDS[n] ?? String(n);

// секунда / секунди / секунд
const SECOND_FORMS = ['секунда', 'секунди', 'секунд'];
export function secondsWord(n) {
  const mod10 = n % 10, mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return SECOND_FORMS[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return SECOND_FORMS[1];
  return SECOND_FORMS[2];
}

/** Whole seconds of a time in ms (at least 1 once anything was done). */
export const schulteSeconds = (ms) => Math.max(1, Math.round(Math.max(0, ms) / 1000));

/** On the screen: «25 с», «1 хв 05 с». */
export function timeText(ms) {
  const s = schulteSeconds(ms);
  if (s < 60) return `${s} с`;
  return `${Math.floor(s / 60)} хв ${String(s % 60).padStart(2, '0')} с`;
}

/** The running clock: whole seconds gone, from «0 с». */
export function clockText(ms) {
  const s = Math.floor(Math.max(0, ms) / 1000);
  return s < 60 ? `${s} с` : `${Math.floor(s / 60)} хв ${String(s % 60).padStart(2, '0')} с`;
}

/** Said aloud: «25 секунд», «1 хвилина 5 секунд». */
export function timeSpeech(ms) {
  const s = schulteSeconds(ms);
  const sec = s % 60, min = Math.floor(s / 60);
  const secPart = `${sec} ${secondsWord(sec)}`;
  if (!min) return secPart;
  const minWord = secondsWord(min).replace('секунд', 'хвилин');
  return sec ? `${min} ${minWord} ${secPart}` : `${min} ${minWord}`;
}

/** The result line: the time, a new record or the record to beat. */
export function schulteResult(ms, prevBest) {
  const t = timeText(ms);
  if (!prevBest) return { text: `Готово! Твій час: ${t} ⭐`, speech: `Готово! Твій час: ${timeSpeech(ms)}.`, record: true };
  if (schulteSeconds(ms) < schulteSeconds(prevBest)) {
    return { text: `Новий рекорд: ${t}! 🏆`, speech: `Новий рекорд! ${timeSpeech(ms)}.`, record: true };
  }
  return {
    text: `Готово! Твій час: ${t}. Рекорд: ${timeText(prevBest)} ⭐`,
    speech: `Готово! Твій час: ${timeSpeech(ms)}.`,
    record: false,
  };
}
