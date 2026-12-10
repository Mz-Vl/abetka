import { DIGIT_CELL, DIGIT_DATA, renderCellGrid } from '../data/digits.js';
import { MathProgress } from '../state/math-progress.js';
import { starsText } from './tracing.js';

/** Digits for LetterTrainerController: shapes from DIGIT_DATA, a squared-notebook grid, maths progress. */
export const DIGIT_SOURCE = {
  has: (key) => Boolean(DIGIT_DATA[key]),
  data: (key) => DIGIT_DATA[key],
  renderGrid: (svg, x0, width, y0, height) => renderCellGrid(svg, x0, width, y0, height),
  // the trace zoom keeps the whole cell of the digit on the screen
  traceRows: [DIGIT_CELL.top, DIGIT_CELL.bottom],
  traceHint: 'Обведи писану цифру пальцем або стилусом. Почни від червоної крапки і веди за стрілкою!',
  onTraced(key, caseKey, stars) {
    MathProgress.traceDigit(key, stars);
    return {
      text: `Чудово! Ти написав цифру ${key} ${starsText(stars)}`,
      speech: `Чудово! Ти написав цифру ${DIGIT_DATA[key].word}!`,
    };
  },
};
