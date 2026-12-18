import { LETTER_PHONETICS, UKRAINIAN_ALPHABET_ORDER, spokenCase } from './alphabet.js';
import { shuffled } from './script-find.js';

/**
 * «Письмо»: a printed letter is shown, the child writes it by hand on a clean lined sheet, the app checks it.
 * Pure helpers — easy to unit test.
 */

/** Which letters to write: capitals, small ones, or both by turns. */
export const WR_CASES = ['upper', 'lower', 'both'];
export const WR_ORDERS = ['alpha', 'mixed'];
export const wrCase = (c) => (WR_CASES.includes(c) ? c : 'upper');
export const wrOrder = (o) => (WR_ORDERS.includes(o) ? o : 'alpha');
/** The letter is shown («see»), or only said — the child recalls how it looks («ear»). */
export const WR_SHOWS = ['see', 'ear'];
export const wrShow = (v) => (WR_SHOWS.includes(v) ? v : 'see');
/** Mistakes before the model of the letter is shown on the sheet. */
export const WR_MODEL_AFTER = 2;

/**
 * The tasks of a round: { letter, caseKey } for every letter; in alphabet order or shuffled. «Both» writes the
 * capital and then the small letter of each one.
 */
export function makeTasks(caseMode, order, rnd = Math.random) {
  const letters = wrOrder(order) === 'mixed' ? shuffled(UKRAINIAN_ALPHABET_ORDER, rnd) : [...UKRAINIAN_ALPHABET_ORDER];
  const cases = { upper: ['upper'], lower: ['lower'], both: ['upper', 'lower'] }[wrCase(caseMode)];
  // the soft sign has no capital in words, but it has one in the alphabet: it is written too
  return letters.flatMap((letter) => cases.map((caseKey) => ({ letter, caseKey })));
}

/** The letter as it is shown: «М» or «м». */
export const shown = ({ letter, caseKey }) => (caseKey === 'lower' ? letter.toLowerCase() : letter);

const isSign = (letter) => letter === 'Ь';

/**
 * The task: «Напиши «М»» on the screen, «Напиши велику букву Ем.» aloud. Hidden (by ear): the screen does not tell
 * the letter.
 */
export function wrQuestion(task, { hidden = false } = {}) {
  const which = isSign(task.letter) ? '' : { upper: 'велику ', lower: 'маленьку ' }[task.caseKey];
  return {
    text: hidden ? `Послухай і напиши ${which || ''}літеру` : `Напиши «${shown(task)}»`,
    speech: `Напиши ${which}${spokenCase(LETTER_PHONETICS[task.letter], 'acc')}.`,
  };
}

/** Written well. */
export function wrRight(task) {
  return {
    text: `Так! Це «${shown(task)}» ⭐`,
    speech: `Молодець! Це ${LETTER_PHONETICS[task.letter].spoken}.`,
  };
}

/**
 * Not yet: what is wrong, never how to fix it by the letter's own parts (the child looks at the letter shown).
 * reason — from the recognizer; mistakes — how many tries so far went wrong (with this one); hidden — by ear, the
 * letter not shown yet: the words do not name it either.
 */
export function wrFeedback(reason, task, mistakes = 1, { hidden = false } = {}) {
  const t = hidden ? 'ту літеру' : `«${shown(task)}»`;
  const say = {
    empty: ['Напиши літеру на аркуші.', 'Напиши літеру на аркуші.'],
    small: ['Напиши більшою — від лінії до лінії.', 'Напиши більшою, від лінії до лінії.'],
    big: ['Напиши трохи меншою — між лініями.', 'Напиши трохи меншою, між лініями.'],
    mirror: ['Літера дивиться в інший бік. Спробуй ще раз.', 'Літера дивиться в інший бік. Спробуй ще раз.'],
    missing: hidden
      ? ['Чогось не вистачає. Пригадай, як вона виглядає.', 'Чогось не вистачає. Пригадай, як вона виглядає.']
      : [`Чогось не вистачає. Подивись на ${t} уважно.`, 'Чогось не вистачає. Подивись на літеру уважно.'],
    extra: ['Тут є щось зайве. Спробуй ще раз.', 'Тут є щось зайве. Спробуй ще раз.'],
  }[reason] || (hidden
    ? ['Це інша літера. Послухай ще раз і спробуй.', 'Це інша літера. Послухай ще раз.']
    : [`Не схоже на ${t}. Спробуй ще раз.`, 'Не схоже. Спробуй ще раз.']);
  if (reason === 'empty' || mistakes < WR_MODEL_AFTER) return { text: say[0], speech: say[1], model: false };
  return { text: `${say[0]} Подивись, як її пишуть.`, speech: `${say[1]} Подивись, як її пишуть.`, model: true };
}

/** The end of a round. */
export function wrRoundDone(firstTry, total) {
  const all = firstTry === total;
  return {
    text: all ? `Усі літери написано з першого разу! 🏆` : `Усі літери написано! З першого разу — ${firstTry} з ${total} ⭐`,
    speech: all ? 'Молодець! Усі літери з першого разу!' : 'Молодець! Усі літери написано.',
  };
}
