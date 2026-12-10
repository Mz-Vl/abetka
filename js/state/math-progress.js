/**
 * Maths progress (stored in this browser, apart from the letters):
 * { digits: { "3": { stars: 3, times: 2 } }, line: 5 } — best stars and how many times each digit was traced,
 * and how many number-line examples the child solved («Спробуй»).
 */
export const MathProgress = (() => {
  const KEY = 'abetka-math-v1';
  let data = { digits: {}, line: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (saved && typeof saved.digits === 'object' && saved.digits) data.digits = saved.digits;
    if (saved && Number.isSafeInteger(saved.line) && saved.line >= 0) data.line = saved.line;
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
    reset() { data = { digits: {}, line: 0 }; save(); },
  };
  return api;
})();
