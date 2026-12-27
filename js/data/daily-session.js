/**
 * «Заняття на 5 хвилин»: a short session for each day, made of what the child mixes up and what was not practised for
 * a while. Pure: a snapshot of the stores in, the plan out; nothing here touches the page or the storage.
 *
 * How it knows what was practised, without a hook in every exercise: each store already counts what was done (letters
 * traced, syllables read, answers in «Схожі літери», maths tasks solved). practiceCounters() makes one number per thing
 * from a snapshot; trackPractice() compares it with the numbers kept from the last time and notes the day a number
 * grew. A step of the session is done when its number grew by `more` since the session began.
 *
 * snapshot = {
 *   order: ['А', 'Б', …],                                   // the letters in the order the child learns them
 *   letters: { "А": { status: 'done' | 'partial' | 'none', traces } },  // traces: both forms, every time
 *   reading: { syllables, words, sentences },
 *   similar: { pairs: { "ин": { right, wrong, rounds } }, noticed: [{ id: "ин", count }] },
 *   math: { count: { solved, firstTry }, examples: …, … },
 *   speech: { on, exercises: { mirror: { "ш": { clean, again, rounds } }, … } },  // on: «Вимова» is in use
 * }
 */
import { SIMILAR_PAIRS } from './similar.js';

/** How many steps a session has at most: about a minute or two each. */
export const SESSION_STEPS = 4;
/** A thing is «not practised for a while» after this many days. */
export const STALE_DAYS = 3;
/** «Схожі літери»: a pair is still mixed up after this many mistakes, when they are a third of the answers or more. */
export const PAIR_HARD_WRONG = 3;
/** Maths: a task is hard after this many solved, when fewer than this share were right at the first try. */
export const MATH_MIN_SOLVED = 5;
export const MATH_LOW_FIRST_TRY = 0.6;

/** The maths tasks a session can take: [key, name, route]. */
export const SESSION_MATH = [
  ['count', 'Лічба', '#/math/count'],
  ['examples', 'Приклади', '#/math/examples'],
  ['compare', 'Порівняння', '#/math/compare'],
  ['neighbors', 'Сусіди числа', '#/math/neighbors'],
  ['bonds', 'Склад числа', '#/math/bonds'],
  ['shapes', 'Фігури', '#/math/shapes'],
];

/** «Вимова» exercises a session can take, in the order it goes round them: [key, name, route]. */
export const SESSION_SPEECH = [
  ['mirror', 'Туди й назад', '#/speech/mirror'],
  ['sound', 'Не губимо звук', '#/speech/sound'],
  ['cluster', 'Будуємо збіг', '#/speech/cluster'],
  ['backchain', 'Слово з кінця', '#/speech/word'],
];

const num = (x) => (Number.isFinite(x) && x > 0 ? Math.floor(x) : 0);

/** The day as «2026-12-22», in the child's own time zone. */
export function dayKey(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

/** Whole days from one day key to another (0 — the same day). */
export function daysBetween(from, to) {
  const t = (k) => Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10));
  return Math.round((t(to) - t(from)) / 86400000);
}

/** One number per thing the child can practise: it only grows. */
export function practiceCounters(snapshot) {
  const c = {};
  for (const [ch, e] of Object.entries(snapshot.letters || {})) c[`letter:${ch}`] = num(e?.traces);
  const r = snapshot.reading || {};
  c['read:syllables'] = num(r.syllables);
  c['read:words'] = num(r.words);
  c['read:sentences'] = num(r.sentences);
  for (const [id, e] of Object.entries(snapshot.similar?.pairs || {})) c[`pair:${id}`] = num(e?.right) + num(e?.wrong);
  for (const [key] of SESSION_MATH) c[`math:${key}`] = num(snapshot.math?.[key]?.solved);
  // «Вимова»: every mark of the grown-up (clean or once more) is a thing said
  for (const [key] of SESSION_SPEECH) {
    c[`speech:${key}`] = Object.values(snapshot.speech?.exercises?.[key] || {}).reduce((sum, e) => sum + num(e?.clean) + num(e?.again), 0);
  }
  return c;
}

/**
 * The day each thing was last practised: a number that grew since `prev` was kept is practised today.
 * prev = { counters, last } (or nothing the first time: then nothing is dated, all is «a while ago»).
 */
export function trackPractice(prev, counters, today) {
  const last = { ...(prev?.last || {}) };
  if (prev?.counters) {
    for (const [key, n] of Object.entries(counters)) if (n > num(prev.counters[key])) last[key] = today;
  }
  return { counters, last };
}

/** How long ago a thing was practised, in days (Infinity — never seen practised). */
const ago = (last, key, today) => (last?.[key] ? daysBetween(last[key], today) : Infinity);

/**
 * The steps of today's session: { id, icon, title, why, href, key, more }. At most SESSION_STEPS:
 * a pair of letters the child mixes up, a letter to finish or repeat, reading at the child's level, a maths task.
 * With «Вимова» in use (the grown-up picked the child's sounds or the child practised there), one more step: the
 * «Вимова» exercise not practised for the longest, right after the pair.
 */
export function dailyPlan(snapshot, last = {}, today = dayKey()) {
  const steps = [];
  const letters = snapshot.letters || {};
  const order = snapshot.order?.length ? snapshot.order : Object.keys(letters);
  const done = order.filter((ch) => letters[ch]?.status === 'done');

  // 1. two letters the child mixes up: noticed elsewhere first, then a pair still mixed up in «Схожі літери»
  const known = new Set(SIMILAR_PAIRS.map((p) => p.id));
  const pairs = snapshot.similar?.pairs || {};
  const hard = Object.entries(pairs)
    .filter(([id, e]) => known.has(id) && num(e.wrong) >= PAIR_HARD_WRONG && num(e.wrong) * 3 >= num(e.right) + num(e.wrong))
    .sort((a, b) => num(b[1].wrong) - num(a[1].wrong));
  const noticed = (snapshot.similar?.noticed || []).find((n) => known.has(n.id) && ago(last, `pair:${n.id}`, today) >= 1);
  const pair = noticed ? { id: noticed.id, why: 'Плутає їх в інших вправах' } : hard[0] && { id: hard[0][0], why: 'Ця пара ще плутається' };
  if (pair) {
    const [a, b] = SIMILAR_PAIRS.find((p) => p.id === pair.id).letters;
    steps.push({ id: 'pair', icon: '👀', title: `Схожі літери: ${a} і ${b}`, why: pair.why, href: `#/similar/${pair.id}`, key: `pair:${pair.id}`, more: 5 });
  }

  // «Вимова»: the exercise not practised for the longest (never — the first of them in their order)
  const speech = Boolean(snapshot.speech?.on);
  if (speech) {
    const counters = practiceCounters(snapshot);
    const ex = SESSION_SPEECH.map(([key, name, href], i) => ({ key, name, href, i, days: ago(last, `speech:${key}`, today), said: counters[`speech:${key}`] }))
      .sort((a, b) => b.days - a.days || a.said - b.said || a.i - b.i)[0];
    const why = !ex.said && ex.days === Infinity ? 'Ще не пробували' : ex.days >= STALE_DAYS ? 'Давно не займалися' : 'Щодня потроху';
    steps.push({ id: 'speech', icon: '🗣', title: `Вимова: ${ex.name}`, why, href: ex.href, key: `speech:${ex.key}`, more: 4 });
  }

  // 2. a letter: one started and not finished; else the learned one not practised for the longest; else the first new one
  const partial = order.find((ch) => letters[ch]?.status === 'partial');
  let letter = partial && { ch: partial, title: `Доучимо літеру ${partial}`, why: 'Її почали, але не пройшли до кінця' };
  if (!letter) {
    const stale = done
      .map((ch) => ({ ch, days: ago(last, `letter:${ch}`, today) }))
      .filter((e) => e.days >= STALE_DAYS)
      .sort((a, b) => b.days - a.days)[0];
    if (stale) letter = { ch: stale.ch, title: `Повторимо літеру ${stale.ch}`, why: 'Давно не писали' };
  }
  if (!letter) {
    const next = order.find((ch) => letters[ch]?.status !== 'done');
    if (next) letter = { ch: next, title: `Нова літера ${next}`, why: done.length ? 'Наступна за порядком' : 'Почнімо з неї' };
  }
  if (letter) {
    steps.push({ id: 'letter', icon: '✍️', title: letter.title, why: letter.why, href: `#/letter/${encodeURIComponent(letter.ch)}/upper`, key: `letter:${letter.ch}`, more: 2 });
  }

  // 3. reading, once two letters are learned: the next level up (syllables, then words, then sentences)
  if (done.length >= 2) {
    const r = snapshot.reading || {};
    if (num(r.syllables) < 50) steps.push({ id: 'read', icon: '🧲', title: 'Читаємо склади', why: 'З літер, які вже вивчили', href: '#/reading', key: 'read:syllables', more: 5 });
    else if (num(r.words) < 30) steps.push({ id: 'read', icon: '🪜', title: 'Драбинка: читаємо слова', why: 'Склади вже йдуть добре', href: '#/reading/ladder', key: 'read:words', more: 3 });
    else steps.push({ id: 'read', icon: '💬', title: 'Читаємо речення', why: 'Слова вже читаються', href: '#/reading/sentences', key: 'read:sentences', more: 2 });
  }

  // 4. maths: a task that is hard; else the one not practised for the longest; a child new to maths starts with counting
  const tasks = SESSION_MATH.map(([key, name, href]) => {
    const t = snapshot.math?.[key] || {};
    return { key, name, href, solved: num(t.solved), firstTry: num(t.firstTry), days: ago(last, `math:${key}`, today) };
  });
  const tried = tasks.filter((t) => t.solved);
  const weak = tried.filter((t) => t.solved >= MATH_MIN_SOLVED && t.firstTry / t.solved < MATH_LOW_FIRST_TRY)
    .sort((a, b) => a.firstTry / a.solved - b.firstTry / b.solved)[0];
  const oldest = tried.slice().sort((a, b) => b.days - a.days || a.solved - b.solved)[0];
  const task = weak ? { ...weak, why: 'Поки дається важко' }
    : oldest ? { ...oldest, why: oldest.days >= STALE_DAYS ? 'Давно не повторювали' : 'Повторимо' }
      : { ...tasks[0], why: 'Почнімо рахувати' };
  steps.push({ id: 'math', icon: '🔢', title: task.name, why: task.why, href: task.href, key: `math:${task.key}`, more: 5 });

  return steps.slice(0, SESSION_STEPS + (speech ? 1 : 0));
}

/** Is the step done: its number grew by `more` since the session began (baseline — the numbers then)? */
export const stepDone = (step, baseline, counters) => num(counters[step.key]) - num(baseline?.[step.key]) >= step.more;

/** «2 з 4» */
export const sessionProgressText = (doneCount, total) => `${doneCount} з ${total}`;
