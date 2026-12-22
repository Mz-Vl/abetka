import { LETTER_PHONETICS, UKRAINIAN_ALPHABET_ORDER, spokenCase } from './alphabet.js';
import { shuffled } from './script-find.js';

/**
 * «Схожі літери»: two letters a child mixes up (И and Н, Б and Д…), told apart in a short round. Pure helpers.
 *
 * The built-in pairs are the ones nearest to each other among the app's own letter forms (the $P distance of the
 * recognizer between the printed forms: і/ї, є/с, л/п, п/я, и/н, е/є, н/п… are the closest) and the ones children
 * are known to confuse in script (б/д, ш/щ, у/ч, р/ь). Each has a tip for each letter — what to look at, never
 * which one is on the screen — and words with those letters for the «встав літеру» tasks.
 *
 * `morph`: the pairs where one letter is the other with a part changed (И → Н: the bar lies down; Ш → Щ: a tail
 * grows) show it as «перетворення», in the forms where it reads clearly (`forms`: form-case); `near` — how close the
 * shared ink of the two is (wider letters: Ж is broader than Х). The other pairs differ in the whole shape.
 */

export const SIMILAR_PAIRS = [
  {
    id: 'ин', letters: ['И', 'Н'],
    tips: { И: 'риска йде навскіс угору, як гірка', Н: 'риска рівна посередині, як сходинка' },
    words: ['кит', 'сир', 'липа', 'риба', 'мило', 'гриб', 'ніс', 'сон', 'ніч', 'нора', 'вона', 'зима', 'син', 'вино', 'коні'],
    morph: { forms: ['print-upper', 'print-lower', 'script-upper', 'script-lower'] },
  },
  {
    id: 'ий', letters: ['И', 'Й'],
    tips: { И: 'над нею нічого немає', Й: 'як И, тільки над нею дужка-дашок' },
    words: ['кит', 'сир', 'липа', 'риба', 'мило', 'гриб', 'чай', 'край', 'гай', 'мій', 'зайчик', 'майка', 'лійка'],
    morph: { forms: ['print-upper', 'print-lower', 'script-upper', 'script-lower'] },
  },
  {
    id: 'нп', letters: ['Н', 'П'],
    tips: { Н: 'риска посередині, як у драбинки', П: 'риска вгорі, як дах у воріт' },
    words: ['ніс', 'сон', 'нора', 'ніч', 'коні', 'вона', 'пес', 'лапа', 'липа', 'суп', 'поле', 'сопілка'],
    morph: { forms: ['print-upper', 'print-lower'] },
  },
  {
    id: 'бд', letters: ['Б', 'Д'],
    tips: { Б: 'вгорі прапорець, животик унизу', Д: 'опускається під рядок: друкована — ніжками, писана — петелькою' },
    words: ['баба', 'бобер', 'риба', 'хліб', 'булка', 'біла', 'дім', 'вода', 'дах', 'сад', 'дим', 'дуб'],
  },
  {
    id: 'рь', letters: ['Р', 'Ь'],
    tips: { Р: 'ніжка йде вниз під рядок', Ь: 'сидить на рядку, животик унизу' },
    words: ['рука', 'рак', 'сир', 'гора', 'риба', 'нора', 'кінь', 'сіль', 'день', 'пень', 'тінь', 'лось'],
  },
  {
    id: 'шщ', letters: ['Ш', 'Щ'],
    tips: { Ш: 'три палички — і все', Щ: 'три палички і хвостик унизу' },
    words: ['шапка', 'шия', 'миша', 'каша', 'кішка', 'шум', 'щука', 'щока', 'борщ', 'кущ', 'дощ', 'ящик'],
    morph: { forms: ['print-upper', 'print-lower', 'script-upper', 'script-lower'] },
  },
  {
    id: 'лп', letters: ['Л', 'П'],
    tips: { Л: 'ліва ніжка зігнута, як у лелеки', П: 'обидві ніжки прямі' },
    words: ['ліс', 'лис', 'сіль', 'біла', 'мило', 'стіл', 'пес', 'суп', 'пень', 'сопка', 'лампа', 'липа'],
  },
  {
    id: 'еє', letters: ['Е', 'Є'],
    tips: { Е: 'риска до кінця, кружечок закритий', Є: 'відкрита, як підкова, риска посередині' },
    words: ['день', 'пень', 'небо', 'село', 'мед', 'лев', 'єнот', 'моє', 'твоє', 'заєць', 'своє'],
  },
  {
    id: 'іі', letters: ['І', 'Ї'],
    tips: { І: 'одна крапка', Ї: 'дві крапки' },
    words: ['ліс', 'ніс', 'кіт', 'сіль', 'дім', 'ніч', 'їжак', 'їжа', 'мої', 'твої', 'їсти', 'гаї'],
    morph: { forms: ['print-upper', 'print-lower', 'script-upper', 'script-lower'] },
  },
  {
    id: 'гґ', letters: ['Г', 'Ґ'],
    tips: { Г: 'дах рівний, без вусика', Ґ: 'на даху вусик угору' },
    words: ['гора', 'гриб', 'гуси', 'нога', 'губа', 'ґава', 'ґанок', 'ґудзик', 'ґрунт'],
    morph: { forms: ['print-upper', 'print-lower', 'script-upper'] },
  },
  {
    id: 'жх', letters: ['Ж', 'Х'],
    tips: { Ж: 'як жучок: паличка посередині і лапки', Х: 'дві палички навхрест' },
    words: ['жук', 'жаба', 'ніж', 'жито', 'вужі', 'хата', 'хліб', 'муха', 'вухо', 'дах'],
    morph: { forms: ['print-upper', 'print-lower'], near: 12 },
  },
  {
    id: 'уч', letters: ['У', 'Ч'],
    tips: { У: 'хвостик іде вниз під рядок', Ч: 'стоїть на рядку, паличка справа' },
    words: ['рука', 'суп', 'дуб', 'муха', 'жук', 'чай', 'ніч', 'чашка', 'дочка', 'ключ'],
  },
];

/** A pair of the grown-up's own: two different Ukrainian letters. */
export const SIMILAR_OWN_MAX = 8;

const DEFAULT_TIP = 'подивись уважно на кожну рисочку';

/** The pair as letters for the screen: «и · н». */
export const pairLabel = (pair) => pair.letters.map((l) => l.toLowerCase()).join(' · ');

/** A pair of the grown-up: no tips of its own, the built-in words that have its letters. */
export function ownPair(a, b) {
  const letters = [a, b].map((l) => String(l).toUpperCase());
  const id = letters.join('').toLowerCase();
  const built = SIMILAR_PAIRS.find((p) => p.id === id || p.id === [...id].reverse().join(''));
  if (built) return { ...built, own: true };
  const words = [...new Set(SIMILAR_PAIRS.flatMap((p) => p.words))]
    .filter((w) => letters.some((l) => w.includes(l.toLowerCase())));
  return { id, letters, tips: { [letters[0]]: DEFAULT_TIP, [letters[1]]: DEFAULT_TIP }, words, own: true };
}

/**
 * The grown-up's text («ин, бд, р ь») as pairs of letters: every two letters that are different Ukrainian letters;
 * what is not a pair is told back.
 */
export function parseOwnPairs(text) {
  const pairs = [];
  const skipped = [];
  for (const raw of String(text || '').split(/[,;\n]+/)) {
    const entry = raw.trim();
    if (!entry) continue;
    const letters = [...entry.toUpperCase().replace(/[\s·/–-]+/g, '')];
    if (letters.length !== 2 || letters[0] === letters[1] || !letters.every((l) => UKRAINIAN_ALPHABET_ORDER.includes(l))) {
      skipped.push(entry);
      continue;
    }
    const id = letters.join('').toLowerCase();
    if (!pairs.includes(id) && pairs.length < SIMILAR_OWN_MAX) pairs.push(id);
  }
  return { pairs, skipped };
}

/** At most this many pairs noticed in other exercises are offered besides the built-in and the grown-up's. */
export const SIMILAR_NOTICED_MAX = 4;

/**
 * The pairs on the screen: the built-in ones, then the grown-up's, then the ones the child mixed up in other
 * exercises (`noticedIds`, most first; `noticed: true`). A pair is not shown twice; a noticed pair already on the
 * screen is marked, not added.
 */
export function allPairs(ownIds = [], noticedIds = []) {
  const list = [...SIMILAR_PAIRS];
  const same = (p) => (q) => q.id === p.id || q.id === [...p.id].reverse().join('');
  for (const id of ownIds) {
    const p = ownPair(id[0], id[1]);
    if (!list.some(same(p))) list.push(p);
  }
  let added = 0;
  for (const id of noticedIds) {
    const p = ownPair(id[0], id[1]);
    const at = list.findIndex(same(p));
    if (at >= 0) list[at] = { ...list[at], noticed: true };
    else if (added < SIMILAR_NOTICED_MAX) { list.push({ ...p, own: false, noticed: true }); added += 1; }
  }
  return list;
}

/** The kinds of task: the letter shown (printed or script), heard, missing in a word, and all of it in a table. */
export const SIMILAR_KINDS = ['print', 'script', 'hear', 'gap', 'find'];
export const SIMILAR_FIND_TILES = 12;

/** A word with one letter of the pair taken out: { word, at, letter } (null: no such letter in it). */
export function gapIn(word, pair, rnd = Math.random) {
  const small = pair.letters.map((l) => l.toLowerCase());
  const places = [...word].map((c, i) => (small.includes(c) ? i : -1)).filter((i) => i >= 0);
  if (!places.length) return null;
  const at = places[Math.floor(rnd() * places.length)];
  return { word, at, letter: [...word][at].toUpperCase() };
}

/** The word with its gap: «ки_». */
export const gapText = ({ word, at }) => [...word].map((c, i) => (i === at ? '_' : c)).join('');

/**
 * A round of a pair: 3 printed letters, 2 script ones, 2 heard, 2 words with a gap, and the table to finish.
 * Both letters come about as often; capitals and small ones mixed; never three of the same letter in a row.
 */
export function makeSimilarRound(pair, rnd = Math.random) {
  const [a, b] = pair.letters;
  const pick = (i) => (i % 2 === 0 ? a : b);
  const caseOf = () => (rnd() < 0.5 ? 'upper' : 'lower');
  const tasks = [];
  const kinds = ['print', 'print', 'print', 'script', 'script', 'hear', 'hear'];
  const letters = shuffled([...kinds.map((_, i) => pick(i))], rnd);
  kinds.forEach((kind, i) => tasks.push({ kind, letter: letters[i], caseKey: kind === 'hear' ? 'lower' : caseOf() }));
  const words = shuffled(pair.words, rnd);
  // one word for each letter when there are such words
  for (const l of [a, b]) {
    const w = words.find((x) => x.includes(l.toLowerCase()) && !tasks.some((t) => t.word === x));
    const gap = w && gapIn(w, { letters: [l] }, rnd);
    if (gap) tasks.push({ kind: 'gap', letter: gap.letter, caseKey: 'lower', word: gap.word, at: gap.at });
  }
  let mixed = shuffled(tasks, rnd);
  for (let tries = 0; tries < 20 && hasRun(mixed); tries++) mixed = shuffled(tasks, rnd);
  mixed.push({ kind: 'find', letter: rnd() < 0.5 ? a : b, caseKey: 'both', tiles: findTiles(pair, rnd) });
  return mixed;
}

const hasRun = (tasks) => tasks.some((t, i) => i >= 2 && t.letter === tasks[i - 1].letter && t.letter === tasks[i - 2].letter);

/** The table of the last task: the two letters, printed and script, capitals and small ones, mixed. */
export function findTiles(pair, rnd = Math.random) {
  const tiles = [];
  for (let i = 0; i < SIMILAR_FIND_TILES; i++) {
    tiles.push({ letter: pair.letters[i % 2], form: i % 4 < 2 ? 'print' : 'script', caseKey: Math.floor(i / 4) % 2 ? 'upper' : 'lower' });
  }
  return shuffled(tiles, rnd);
}

const acc = (letter) => spokenCase(LETTER_PHONETICS[letter], 'acc');
const name = (letter) => LETTER_PHONETICS[letter].spoken.replace(/^буква /, '');

/** The question of a task: on the screen and aloud. The letter on the screen is never named. */
export function similarQuestion(task) {
  switch (task.kind) {
    case 'print': return { text: 'Яка це буква?', speech: 'Яка це буква?' };
    case 'script': return { text: 'Яка це писана буква?', speech: 'Яка це писана буква?' };
    case 'hear': return { text: 'Яку букву ти чуєш?', speech: `Покажи ${acc(task.letter)}.` };
    case 'gap': return { text: 'Якої букви не вистачає?', speech: 'Якої букви не вистачає в слові?' };
    default: return { text: `Знайди всі ${name(task.letter)}`, speech: `Знайди всі букви ${name(task.letter)}: друковані й писані.` };
  }
}

/** Right: the letter is named, with what tells it. */
export function similarRight(task, pair) {
  const tip = pair.tips[task.letter] || DEFAULT_TIP;
  if (task.kind === 'gap') return { text: `Так! «${task.word}» ⭐`, speech: `Так! ${task.word}.` };
  return { text: `Так! Це «${shownLetter(task.letter, task.caseKey)}»: ${tip} ⭐`, speech: `Так! Це ${name(task.letter)}: ${tip}.` };
}

/**
 * Wrong: both letters told apart by their tips, the one on the screen not named — the child looks again.
 */
export function similarWrong(task, pair) {
  const [a, b] = pair.letters;
  const tell = (l) => `у «${shownLetter(l, task.caseKey === 'upper' ? 'upper' : 'lower')}» ${pair.tips[l] || DEFAULT_TIP}`;
  if (task.kind === 'hear') return { text: 'Ні. Послухай ще раз.', speech: `Ні. Послухай ще раз: ${acc(task.letter)}.` };
  const text = `Ні. Порівняй: ${tell(a)}, а ${tell(b)}.`;
  return { text, speech: text.replace(/[«»]/g, '') };
}

/** «Знайди всі»: a tile of the other letter. */
export const similarFindWrong = (pair) => similarWrong({ kind: 'print', caseKey: 'lower' }, pair);

export const shownLetter = (letter, caseKey) => (caseKey === 'lower' ? letter.toLowerCase() : letter);

/** The end of a round. */
export function similarRoundDone(firstTry, total, pair) {
  const label = pair.letters.map((l) => `«${l.toLowerCase()}»`).join(' і ');
  const all = firstTry === total;
  return {
    text: all ? `Усе правильно з першого разу! ${label} ти не сплутаєш 🏆` : `Готово! З першого разу — ${firstTry} з ${total} ⭐`,
    speech: all ? 'Молодець! Усе з першого разу!' : `Молодець! З першого разу ${firstTry} з ${total}.`,
  };
}
