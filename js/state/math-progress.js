/**
 * Maths progress (stored in this browser, apart from the letters):
 * { digits: { "3": { stars: 3, times: 2 } }, line: 5 } — best stars and how many times each digit was traced,
 * how many number-line examples the child solved («Спробуй»), and the tasks with an answer to pick —
 * counting («Лічба»), neighbours of a number («Сусіди числа»), shapes («Фігури»), examples («Приклади»), comparisons («Порівняння») and number bonds («Склад числа»: the house and the scales): { solved, firstTry, best } — solved,
 * solved without a mistake, the longest run without mistakes; the Schulte tables («Таблиця Шульте»):
 * { "4": { done, best }, "3-down": …, "4-x10": … } — tables done of each kind (see schulteKey) and the best time
 * in ms (0 — none yet).
 */
const TASKS = ['examples', 'compare', 'bonds', 'scales', 'count', 'neighbors', 'shapes'];
const freshTask = () => ({ solved: 0, firstTry: 0, best: 0 });
export const MathProgress = (() => {
  const KEY = 'abetka-math-v1';
  const fresh = () => ({ digits: {}, line: 0, schulte: {}, ...Object.fromEntries(TASKS.map((t) => [t, freshTask()])) });
  let data = fresh();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (saved && typeof saved.digits === 'object' && saved.digits) data.digits = saved.digits;
    if (saved && Number.isSafeInteger(saved.line) && saved.line >= 0) data.line = saved.line;
    if (saved && saved.schulte && typeof saved.schulte === 'object') data.schulte = saved.schulte;
    for (const t of TASKS) {
      if (!saved || !saved[t] || typeof saved[t] !== 'object') continue;
      for (const k of Object.keys(freshTask())) {
        if (Number.isSafeInteger(saved[t][k]) && saved[t][k] >= 0) data[t][k] = saved[t][k];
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
    /**
     * A task solved ('count', 'neighbors', 'shapes', 'examples', 'compare', 'bonds' or 'scales'); firstTry — without a wrong answer;
     * run — how many in a row without mistakes now.
     */
    solveTask(task, firstTry, run = 0) {
      const e = data[task];
      e.solved += 1;
      if (firstTry) e.firstTry += 1;
      e.best = Math.max(e.best, run);
      save();
    },
    task: (task) => ({ ...data[task] }),
    solveExample: (firstTry, run) => api.solveTask('examples', firstTry, run),
    examples: () => api.task('examples'),
    /** A Schulte table of this kind (schulteKey: "4", "3-down", "4-x10"…) done in ms: counted, the best time kept. */
    finishSchulte(key, ms) {
      const e = api.schulte(key);
      const t = Math.max(1, Math.round(ms));
      data.schulte[key] = { done: e.done + 1, best: e.best ? Math.min(e.best, t) : t };
      save();
    },
    schulte: (key) => {
      const e = data.schulte[key] || {};
      return { done: sane(e.done), best: sane(e.best) };
    },
    reset() { data = fresh(); save(); },
  };
  return api;
})();
