/**
 * The Schulte table («Таблиця Шульте»): the numbers 1…n² scattered over an n×n grid; the child taps them in order
 * as fast as they can. 3×3 (1–9) to start with, 4×4 (1–16) as in the primer. Pure helpers — easy to unit test.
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
    if (!cells.every((v, i) => v === i + 1) && !same(cells, prev)) return cells;
  }
  // a broken rnd: one swap makes it differ from both
  [cells[0], cells[1]] = [cells[1], cells[0]];
  return cells;
}

// «до дев’яти», «до шістнадцяти»: the last number after «до»
const UP_TO = { 9: 'дев’яти', 16: 'шістнадцяти' };

/** The task: on the screen with digits, aloud with words. */
export function schulteQuestion(size) {
  const last = schulteSize(size) ** 2;
  return {
    text: `Знайди числа від 1 до ${last} по порядку. Почни з 1.`,
    speech: `Знайди числа від одного до ${UP_TO[last]} по порядку. Почни з одного.`,
  };
}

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
