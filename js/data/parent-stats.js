import { UKRAINIAN_ALPHABET_ORDER } from './alphabet.js';
import { SCHULTE_KEYS, schulteKeyLabel } from './schulte.js';
import { SELF_CHECK_EXERCISES, cleanSelfCheck } from './self-check.js';

/**
 * «Для батьків»: what the child has done, from what the app already keeps in this browser. Pure: a snapshot of
 * the stores in, numbers, lists and tips (in Ukrainian) out — the screen only draws them.
 *
 * snapshot = {
 *   letters: { "А": { status: 'done' | 'partial' | 'none', times } },   // ProgressStore
 *   reading: { syllables, words, sentences },                           // ReadingProgress
 *   script: { letters: { "Д": { right, wrong } }, rounds },              // ScriptProgress
 *   write: { letters: { "Д": { right, wrong, mirror }, "д": … }, rounds,  // WriteProgress: «М» and «м» apart
 *            items: { syllables: { right, wrong }, words: { right, wrong } } },
 *   tongue: { done, total },                                            // TongueProgress: rhymes said / all rhymes
 *   similar: { pairs: { "ин": { right, wrong, rounds } },                // SimilarProgress («Схожі літери»)
 *              noticed: [{ id: "ин", count }] },                         // Confusions: mixed up elsewhere, most first
 *   selfCheck: { ladder: { easy, practice } },                           // SelfCheck: the child's own answers
 *   math: { digits: { "3": times }, line, examples, compare, bonds: { solved, firstTry, best }, schulte: { key: { done, best } } },
 * }
 */

/** The maths tasks with an answer to pick, as the parent knows them. */
export const MATH_TASKS = [
  { key: 'count', name: 'Лічба' },
  { key: 'neighbors', name: 'Сусіди числа' },
  { key: 'shapes', name: 'Фігури' },
  { key: 'examples', name: 'Приклади' },
  { key: 'compare', name: 'Порівняння' },
  { key: 'bonds', name: 'Склад числа' },
  { key: 'scales', name: 'Склад числа: терези' },
];

/** A task is «hard» when, after this many solved, fewer than LOW_FIRST_TRY of them were right at the first try. */
export const MIN_SOLVED_FOR_TIP = 5;
export const LOW_FIRST_TRY = 0.6;
/** An exercise is «hard to the child's own mind» after this many «💪 Ще тренуюся», when they are more than «😊 Легко». */
export const MIN_PRACTICE_FOR_TIP = 3;
/** A script letter is «mixed up» when it was missed this many times and more often than found. */
export const MIN_SCRIPT_MISSES = 2;
/** A letter is «hard to write» when its first try went wrong this many times and more often than right. */
export const MIN_WRITE_MISSES = 2;
/** A letter is «written the other way round» after this many mirrored tries. */
export const MIN_MIRRORS = 2;
/** A pair of «Схожі літери» is still mixed up after this many mistakes, when more than one for every three right. */
export const MIN_SIMILAR_WRONG = 3;

/** A pair's id as the grown-up reads it: «и · н». */
/** «Вимова»: its exercises and what each counts by (a sound, a word «ка-пі-тан», a cluster). */
export const SPEECH_STATS = [
  { key: 'mirror', name: 'Туди й назад' },
  { key: 'sound', name: 'Не губимо звук' },
  { key: 'cluster', name: 'Будуємо збіг' },
  { key: 'backchain', name: 'Слово з кінця' },
];
/** «Вимова»: a sound (word, cluster) is still hard after this many «✗ Ще раз», when they are more than the clean ones. */
export const MIN_SPEECH_AGAIN = 3;

const pairText = (id) => [...id].join(' · ');

const WRITE_KEYS = UKRAINIAN_ALPHABET_ORDER.flatMap((l) => [l, l.toLowerCase()]);

const sane = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0);
/** «45 %»: the part of a whole, rounded (0 when there is no whole). */
export const percent = (part, whole) => (whole > 0 ? Math.round((100 * part) / whole) : 0);

/** A list of letters in Ukrainian: «Б», «Б і В», «Б, В і Г». */
export function joinUk(items) {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} і ${items.at(-1)}`;
}

export function parentStats(snapshot = {}) {
  const lettersIn = snapshot.letters || {};
  const letters = UKRAINIAN_ALPHABET_ORDER.map((ch) => {
    const e = lettersIn[ch] || {};
    return { letter: ch, status: ['done', 'partial'].includes(e.status) ? e.status : 'none', times: sane(e.times) };
  });
  const done = letters.filter((l) => l.status === 'done').map((l) => l.letter);
  const partial = letters.filter((l) => l.status === 'partial').map((l) => l.letter);

  const r = snapshot.reading || {};
  const reading = { syllables: sane(r.syllables), words: sane(r.words), sentences: sane(r.sentences) };

  const s = snapshot.script || {};
  const scriptLetters = Object.entries(s.letters || {})
    .map(([letter, e]) => ({ letter, right: sane(e?.right), wrong: sane(e?.wrong) }))
    .filter((e) => UKRAINIAN_ALPHABET_ORDER.includes(e.letter));
  const script = {
    rounds: sane(s.rounds),
    found: scriptLetters.reduce((sum, e) => sum + e.right, 0),
    // the ones missed most, most missed first (at most 5)
    hard: scriptLetters
      .filter((e) => e.wrong >= MIN_SCRIPT_MISSES && e.wrong > e.right)
      .sort((a, b) => b.wrong - a.wrong || UKRAINIAN_ALPHABET_ORDER.indexOf(a.letter) - UKRAINIAN_ALPHABET_ORDER.indexOf(b.letter))
      .slice(0, 5)
      .map((e) => e.letter),
  };

  const w = snapshot.write || {};
  const writeLetters = Object.entries(w.letters || {})
    .filter(([key]) => WRITE_KEYS.includes(key))
    .map(([key, e]) => ({ key, right: sane(e?.right), wrong: sane(e?.wrong), mirror: sane(e?.mirror) }));
  const byOrder = (a, b) => WRITE_KEYS.indexOf(a.key) - WRITE_KEYS.indexOf(b.key);
  const item = (k) => ({ right: sane(w.items?.[k]?.right), wrong: sane(w.items?.[k]?.wrong) });
  const items = { syllables: item('syllables'), words: item('words') };
  const write = {
    tried: writeLetters.some((e) => e.right || e.wrong) || Object.values(items).some((e) => e.right || e.wrong),
    syllables: items.syllables.right,
    words: items.words.right,
    // what the child has tried at all (written at the first try or not): «0 слів з першої спроби» is not «not tried»
    triedLetters: writeLetters.some((e) => e.right || e.wrong),
    triedSyllables: Boolean(items.syllables.right || items.syllables.wrong),
    triedWords: Boolean(items.words.right || items.words.wrong),
    rounds: sane(w.rounds),
    written: writeLetters.reduce((sum, e) => sum + e.right, 0),
    hard: writeLetters
      .filter((e) => e.wrong >= MIN_WRITE_MISSES && e.wrong > e.right)
      .sort((a, b) => b.wrong - a.wrong || byOrder(a, b))
      .slice(0, 5)
      .map((e) => e.key),
    mirrored: writeLetters
      .filter((e) => e.mirror >= MIN_MIRRORS)
      .sort((a, b) => b.mirror - a.mirror || byOrder(a, b))
      .slice(0, 5)
      .map((e) => e.key),
  };

  const sim = snapshot.similar || {};
  const isPair = (id) => typeof id === 'string' && [...id].length === 2 && [...id].every((c) => UKRAINIAN_ALPHABET_ORDER.includes(c.toUpperCase()));
  const practiced = Object.entries(sim.pairs || {})
    .filter(([id]) => isPair(id))
    .map(([id, e]) => ({ id, label: pairText(id), right: sane(e?.right), wrong: sane(e?.wrong), rounds: sane(e?.rounds) }))
    .filter((e) => e.right || e.wrong)
    .map((e) => ({ ...e, hard: e.wrong >= MIN_SIMILAR_WRONG && e.wrong * 3 > e.right }));
  const similar = {
    pairs: practiced,
    hard: practiced.filter((e) => e.hard).map((e) => e.label),
    // mixed up in «Писані літери» or «Письмо», at most 5, most first
    noticed: (Array.isArray(sim.noticed) ? sim.noticed : [])
      .filter((e) => isPair(e?.id) && sane(e.count) > 0)
      .slice(0, 5)
      .map((e) => ({ id: e.id, label: pairText(e.id), count: sane(e.count), trained: practiced.some((q) => q.id === e.id || q.id === [...e.id].reverse().join('')) })),
  };

  const t = snapshot.tongue || {};
  const tongue = { done: sane(t.done), total: sane(t.total) };

  const own = cleanSelfCheck(snapshot.selfCheck);
  const selfCheck = SELF_CHECK_EXERCISES.filter(({ key }) => own[key]).map(({ key, name }) => ({ key, name, ...own[key] }));

  const m = snapshot.math || {};
  const digitsIn = m.digits || {};
  const math = {
    digits: Object.keys(digitsIn).filter((d) => /^\d$/.test(d) && sane(digitsIn[d]) > 0).length,
    line: sane(m.line),
    tasks: MATH_TASKS.map(({ key, name }) => {
      const e = m[key] || {};
      const solved = sane(e.solved);
      const firstTry = Math.min(sane(e.firstTry), solved);
      return { key, name, solved, firstTry, firstTryPct: percent(firstTry, solved), best: sane(e.best) };
    }),
    schulte: SCHULTE_KEYS
      .map((key) => ({ key, label: schulteKeyLabel(key), done: sane(m.schulte?.[key]?.done), best: sane(m.schulte?.[key]?.best) }))
      .filter((e) => e.done > 0),
  };

  // «Вимова»: the grown-up's marks by exercise; each sound (word, cluster) said, the most said first
  const sp = snapshot.speech || {};
  const speechItems = (key) => Object.entries(sp.exercises?.[key] || {})
    .filter(([k]) => typeof k === 'string' && /^[а-щьюяєіїґ’-]{1,40}$/.test(k))
    .map(([k, e]) => ({ key: k, label: k.split('-').join('').toUpperCase(), clean: sane(e?.clean), again: sane(e?.again), rounds: sane(e?.rounds) }))
    .filter((e) => e.clean || e.again)
    .sort((a, b) => b.clean + b.again - (a.clean + a.again))
    .map((e) => ({ ...e, hard: e.again >= MIN_SPEECH_AGAIN && e.again > e.clean }));
  const speechExercises = SPEECH_STATS.map(({ key, name }) => ({ key, name, items: speechItems(key) }));
  const speech = {
    on: Boolean(sp.on) || speechExercises.some((e) => e.items.length),
    sounds: sp.picked && Array.isArray(sp.sounds) ? sp.sounds.filter((s) => typeof s === 'string').map((s) => s.toUpperCase()) : [],
    exercises: speechExercises,
    hard: [...new Set(speechExercises.flatMap((e) => e.items.filter((i) => i.hard).map((i) => i.label)))].slice(0, 6),
  };

  const anything = done.length || partial.length || reading.syllables || reading.words || reading.sentences || script.found
    || script.hard.length || write.tried || similar.pairs.length || similar.noticed.length || tongue.done || selfCheck.length || math.digits || math.line || math.tasks.some((x) => x.solved) || math.schulte.length
    || speech.exercises.some((e) => e.items.length);

  return {
    empty: !anything,
    letters,
    done,
    partial,
    reading,
    script,
    write,
    similar,
    tongue,
    selfCheck,
    math,
    speech,
    tips: anything ? tipsFor({ done, partial, reading, script, write, similar, tongue, selfCheck, math, speech }) : [],
  };
}

/** What to do next, most useful first: unfinished letters, mixed-up script letters, a hard maths task, the next reading step. */
function tipsFor({ done, partial, reading, script, write, similar, tongue, selfCheck, math, speech }) {
  const tips = [];
  if (partial.length) {
    const shown = partial.slice(0, 6);
    tips.push(`Доучіть почате: ${joinUk(shown)}${partial.length > shown.length ? ' та інші' : ''} — ще не всі кроки пройдено (обвести велику й маленьку, гра).`);
  }
  if (script.hard.length) tips.push(`Писані літери, які дитина плутає: ${joinUk(script.hard)}. Повторіть їх у «Писаних літерах».`);
  if (write.mirrored.length) {
    tips.push(`Літери ${joinUk(write.mirrored)} дитина пише дзеркально. Напишіть їх разом великими на папері й порівняйте з книжкою.`);
  }
  // two letters taken one for the other: «Схожі літери» has the pair (🔎), not yet trained there
  const untrained = similar.noticed.filter((e) => !e.trained).map((e) => `«${e.label}»`);
  if (untrained.length) tips.push(`Дитина плутає літери ${joinUk(untrained)} у «Писаних літерах» чи «Письмі». Потренуйте їх у «Схожих літерах» — там ці пари позначено 🔎.`);
  if (similar.hard.length) tips.push(`У «Схожих літерах» ще плутаються ${joinUk(similar.hard.map((l) => `«${l}»`))}. Відкрийте «👀 Чим відрізняються» й покажіть «перетворення» разом.`);
  if (speech?.hard.length) {
    tips.push(`У «Вимові» поки важко: ${joinUk(speech.hard)}. Тренуйте потроху щодня і розкажіть про це логопеду — він підкаже, як ставити звук.`);
  }
  if (write.hard.length) tips.push(`Літери, які поки важко написати: ${joinUk(write.hard)}. Повторіть їх у «Письмі» — повільно, по рисочці.`);
  for (const task of math.tasks) {
    if (task.solved >= MIN_SOLVED_FOR_TIP && task.firstTry / task.solved < LOW_FIRST_TRY) {
      const help = { examples: ' Покажіть на числовому промені, як рахувати.', count: ' Рахуйте разом, торкаючись кожного предмета.', shapes: ' Пошукайте такі фігури вдома: тарілка — круг, книжка — прямокутник.' }[task.key]
        || ' Розв’язуйте разом і проговорюйте вголос.';
      tips.push(`Завдання «${task.name}» поки даються важко: з першої спроби — ${task.firstTryPct} %.${help}`);
    }
  }
  // what the child says is still hard: read it together
  const hard = selfCheck.filter((e) => e.practice >= MIN_PRACTICE_FOR_TIP && e.practice > e.easy).map((e) => `«${e.name}»`);
  if (hard.length) tips.push(`Дитина каже, що ${joinUk(hard)} поки ${hard.length > 1 ? 'даються' : 'дається'} важко («💪 Ще тренуюся»). Почитайте разом, не поспішаючи.`);
  if (done.length >= 5 && reading.syllables < 20) tips.push(`Вивчено ${done.length} літер — саме час читати склади («Склади»).`);
  else if (reading.syllables >= 50 && reading.words < 10) tips.push('Склади вже йдуть добре — переходьте до слів («Драбинка», «По складах»).');
  else if (reading.words >= 30 && reading.sentences === 0) tips.push('Слова читаються — спробуйте речення («Речення»).');
  if (done.length >= 10 && tongue.done === 0 && tongue.total > 0) tips.push('Спробуйте чистомовки — вони тренують вимову звуків.');
  if (!tips.length) tips.push('Усе йде добре! Продовжуйте в тому ж темпі — по кілька хвилин щодня.');
  return tips;
}
