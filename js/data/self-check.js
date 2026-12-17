/**
 * The child's own answer at the end of a reading round: «😊 Легко» or «💪 Ще тренуюся». Pure: counts in, counts out.
 * counts = { ladder: { easy: 3, practice: 1 }, … } — one answer per round; a changed answer moves its count.
 */

/** The reading exercises that ask, as the parent knows them (key — the round end's id). */
export const SELF_CHECK_EXERCISES = [
  { key: 'blend', name: 'Склади' },
  { key: 'ladder', name: 'Драбинка' },
  { key: 'sw', name: 'По складах' },
  { key: 'pic', name: 'Картинки' },
  { key: 'sent', name: 'Речення' },
  { key: 'dict', name: 'Диктант' },
];
export const SELF_CHECK_ANSWERS = ['easy', 'practice'];

const sane = (n) => (Number.isSafeInteger(n) && n > 0 ? n : 0);
const known = (key) => SELF_CHECK_EXERCISES.some((e) => e.key === key);

/** Only known exercises and answers, with whole counts (what was saved may be anything). */
export function cleanSelfCheck(saved) {
  const out = {};
  if (!saved || typeof saved !== 'object') return out;
  for (const [key, e] of Object.entries(saved)) {
    if (!known(key) || !e || typeof e !== 'object') continue;
    const easy = sane(e.easy);
    const practice = sane(e.practice);
    if (easy || practice) out[key] = { easy, practice };
  }
  return out;
}

/** The counts after the answer `answer` to a round of `key`; `previous` — the answer it replaces in the same round. */
export function rateSelfCheck(counts, key, answer, previous = null) {
  if (!known(key) || !SELF_CHECK_ANSWERS.includes(answer) || answer === previous) return counts;
  const e = { easy: 0, practice: 0, ...counts[key] };
  e[answer] += 1;
  if (SELF_CHECK_ANSWERS.includes(previous) && e[previous] > 0) e[previous] -= 1;
  return { ...counts, [key]: e };
}
