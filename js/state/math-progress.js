/**
 * Maths progress (stored in this browser, apart from the letters):
 * { digits: { "3": { stars: 3, times: 2 } }, line: 5 } — best stars and how many times each digit was traced,
 * how many number-line examples the child solved («Спробуй»), and the examples («Приклади»):
 * { solved, firstTry, best } — solved, solved without a mistake, the longest run without mistakes.
 */
export const MathProgress = (() => {
  const KEY = 'abetka-math-v1';
  const fresh = () => ({ digits: {}, line: 0, examples: { solved: 0, firstTry: 0, best: 0 } });
  let data = fresh();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (saved && typeof saved.digits === 'object' && saved.digits) data.digits = saved.digits;
    if (saved && Number.isSafeInteger(saved.line) && saved.line >= 0) data.line = saved.line;
    if (saved && saved.examples && typeof saved.examples === 'object') {
      for (const k of ['solved', 'firstTry', 'best']) {
        if (Number.isSafeInteger(saved.examples[k]) && saved.examples[k] >= 0) data.examples[k] = saved.examples[k];
      }
    }
  } catch (e) { /* ignore */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* private mode */ } };
  const sane = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0);
  const api = {
    digit: (d) => {
      const e = data.digits[d] || {};
      return { stars: sane(e.stars), times: sane(e.times) };
    },
    /** Called every time a digit is traced to the end: keeps the best stars and counts the attempts. */
    traceDigit(d, stars) {
      const e = api.digit(d);
      data.digits[d] = { stars: Math.max(e.stars, stars), times: e.times + 1 };
      save();
    },
    times: (d) => api.digit(d).times,
    isTraced: (d) => api.digit(d).times > 0,
    solveLine() { data.line += 1; save(); },
    lineSolved: () => data.line,
    /** An example solved; firstTry — without a wrong answer; run — how many in a row without mistakes now. */
    solveExample(firstTry, run = 0) {
      const e = data.examples;
      e.solved += 1;
      if (firstTry) e.firstTry += 1;
      e.best = Math.max(e.best, run);
      save();
    },
    examples: () => ({ ...data.examples }),
    reset() { data = fresh(); save(); },
  };
  return api;
})();
