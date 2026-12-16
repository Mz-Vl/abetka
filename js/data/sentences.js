import { NUSH_LETTER_GROUPS } from './alphabet.js';

/**
 * Reading, the next step after words: short sentences («Кіт на килимі.»). The child reads them word by word —
 * reads a word aloud, then taps it and hears it (a check) — and at the end the whole sentence is said and its
 * picture appears. Only sentences made of the letters the child knows are offered.
 */

/** The sentences, each with a picture: 2–5 words, a capital letter at the start, a full stop or «!» at the end. */
export const SENTENCES = [
  // NUSH stages 1–2: а о у и і м н, в л с к п р т е
  { text: 'Ми на морі.', picture: '🌊' },
  { text: 'Тато купив сир.', picture: '🧀' },
  { text: 'Кіт на килимі.', picture: '🐈' },
  { text: 'Лис у лісі.', picture: '🦊' },
  { text: 'Мама несе суп.', picture: '🍲' },
  { text: 'Сова на сосні.', picture: '🦉' },
  { text: 'Рак у ставку.', picture: '🦞' },
  { text: 'Ось слон.', picture: '🐘' },
  { text: 'Мак росте.', picture: '🌺' },
  { text: 'Ось торт.', picture: '🎂' },
  { text: 'Кит у морі.', picture: '🐋' },
  { text: 'Тато в місті.', picture: '🏙️' },
  { text: 'Ось ананас.', picture: '🍍' },
  { text: 'Тепле молоко.', picture: '🥛' },
  { text: 'Котик на столі.', picture: '🐱' },
  { text: 'Ворона на паркані.', picture: '🐦' },
  { text: 'Пес і кіт.', picture: '🐕' },
  { text: 'Мама купила кавун.', picture: '🍉' },
  { text: 'Петрик несе лимон.', picture: '🍋' },
  { text: 'Олена несе квіти.', picture: '💐' },
  { text: 'Котик Мурко.', picture: '😺' },
  { text: 'Там ріка.', picture: '🏞️' },
  { text: 'Ми в лісі.', picture: '🌲' },
  { text: 'Тато пише.', picture: '✏️' },
  { text: 'Ось ракета!', picture: '🚀' },
  // stage 3: + д з б г ґ ч х ж ш
  { text: 'Гуска на лузі.', picture: '🪿' },
  { text: 'Жук повзе по траві.', picture: '🪲' },
  { text: 'Баба пече пиріг.', picture: '🥧' },
  { text: 'Діти в садку.', picture: '🧒' },
  { text: 'Зебра в зоопарку.', picture: '🦓' },
  { text: 'Шапка на гачку.', picture: '🧢' },
  { text: 'Хмара над горою.', picture: '☁️' },
  { text: 'Машина в гаражі.', picture: '🚗' },
  { text: 'Чашка на столі.', picture: '☕' },
  { text: 'Ведмедик у барлозі.', picture: '🐻' },
  { text: 'Бджола над лугом.', picture: '🐝' },
  { text: 'Гриб під дубом.', picture: '🍄' },
  { text: 'Ми ходимо до школи.', picture: '🏫' },
  { text: 'Жаба в болоті.', picture: '🐸' },
  { text: 'Зірка в небі.', picture: '⭐' },
  { text: 'Хлопчик читав книгу.', picture: '📖' },
  { text: 'Дід копав город.', picture: '👴' },
  { text: 'Груша смачна.', picture: '🍐' },
  { text: 'У мавпи банан.', picture: '🐒' },
  { text: 'Іде сніг.', picture: '❄️' },
  { text: 'Вночі темно.', picture: '🌙' },
  { text: 'Хата з ґанком.', picture: '🏡' },
  { text: 'Ми на санках.', picture: '🛷' },
  { text: 'Риба в морі.', picture: '🐠' },
  { text: 'Сом у річці.', picture: '🐟' },
  { text: 'Дощик капає.', picture: '🌧️' },
  // stage 4: + ї й ц я ю є щ ф ь
  { text: 'Сонце світить.', picture: '☀️' },
  { text: 'Кіт спить на дивані.', picture: '🛋️' },
  { text: 'Ялинка в лісі.', picture: '🎄' },
  { text: 'Їжак несе яблуко.', picture: '🦔' },
  { text: 'Йде дощ.', picture: '☔' },
  { text: 'Юрко грає у футбол.', picture: '⚽' },
  { text: 'Цуцик гавкає.', picture: '🐶' },
  { text: 'Півень співає.', picture: '🐓' },
  { text: 'Мама варить суп.', picture: '🥣' },
  { text: 'Яблуко червоне.', picture: '🍎' },
  { text: 'Щука в річці.', picture: '🎣' },
  { text: 'Курчата їдять зерно.', picture: '🐥' },
  { text: 'Мишка гризе сир.', picture: '🐭' },
  { text: 'Метелик сів на квітку.', picture: '🦋' },
  { text: 'Зайчик любить моркву.', picture: '🐰' },
  { text: 'Літак летить високо.', picture: '✈️' },
  { text: 'Ми ліпимо сніговика.', picture: '⛄' },
  { text: 'Ведмідь спить узимку.', picture: '🐻' },
  { text: 'Фея має чарівну паличку.', picture: '🧚' },
  { text: 'Діти співають пісню.', picture: '🎵' },
  { text: 'Їжачок шукає гриби.', picture: '🍄' },
];

/** A round: this many sentences. */
export const SENTENCE_ROUND_SIZE = 3;
/** Fewer readable sentences than this from the learned letters: those of NUSH stages 1–2 are read. */
export const SENTENCE_MIN = 3;
/** The letters sentences are read with while too few letters are learned: NUSH stages 1 and 2. */
export const SENTENCE_STARTER_LETTERS = [...NUSH_LETTER_GROUPS[0].letters, ...NUSH_LETTER_GROUPS[1].letters];

const LETTER = /[\p{L}’]/u;

/**
 * The words of a sentence to tap: { text, say, tail } — text as written («Кіт»), say — to be said («кіт»),
 * tail — the punctuation after it («.»).
 */
export function sentenceWords(text) {
  return String(text).trim().split(/\s+/u).map((token) => {
    const chars = [...token];
    let end = chars.length;
    while (end > 0 && !LETTER.test(chars[end - 1])) end -= 1;
    const word = chars.slice(0, end).join('');
    return { text: word, say: word.toLowerCase(), tail: chars.slice(end).join('') };
  });
}

/** The letters of a sentence, small, without spaces and punctuation. */
export const sentenceLetters = (text) => [...String(text).toLowerCase()].filter((ch) => LETTER.test(ch));

/** Sentences made only of the given letters (any case), shorter first. */
export function readableSentences(letters, sentences = SENTENCES) {
  const set = new Set([...letters].map((ch) => ch.toLowerCase()));
  return sentences.filter((s) => sentenceLetters(s.text).every((ch) => set.has(ch)))
    .sort((a, b) => sentenceLetters(a.text).length - sentenceLetters(b.text).length);
}

/** Letters to read sentences with: the learned ones, or NUSH stages 1–2 while they make fewer than SENTENCE_MIN. */
export function sentenceLettersFor(learned) {
  const own = [...learned];
  if (readableSentences(own).length >= SENTENCE_MIN) return { letters: own, fallback: false };
  return { letters: SENTENCE_STARTER_LETTERS.slice(), fallback: true };
}

/**
 * One round: SENTENCE_ROUND_SIZE different sentences, shorter first; avoid — the last one of the round before.
 * letters — the letters to read with, or a source with its own sentences ({ sentences: [...] }, e.g. of one letter).
 */
export function makeSentenceRound(letters, rnd, avoid, pick) {
  const all = Array.isArray(letters) ? readableSentences(letters) : letters.sentences || [];
  const picked = pick(all, SENTENCE_ROUND_SIZE, avoid);
  return picked.sort((a, b) => sentenceLetters(a.text).length - sentenceLetters(b.text).length);
}
