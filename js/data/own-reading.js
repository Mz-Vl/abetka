import { NUSH_LETTER_GROUPS } from './alphabet.js';
import { SENTENCES, sentenceLetters } from './sentences.js';
import {
  BLEND_VOWELS, IOTATED_VOWELS, LADDER_WORDS, LONG_CONSONANTS, PLAIN_WORDS, SHORT_CONSONANTS, SOFT_CONSONANTS, SOFT_VOWELS,
  makeSyllable, wordSyllables,
} from './reading.js';
import { fitsDictation } from './dictation.js';

/**
 * A parent's own syllables, words and sentences for the reading exercises («Мої»): typed in the settings, checked here.
 * Pure: the text in, the items and what was not taken (with the reason, in Ukrainian) out.
 */

/** At most this many of each. */
export const OWN_MAX = 100;

const UA_LETTERS = /^[абвгґдеєжзиіїйклмнопрстуфхцчшщьюя’]+$/u;
const VOWELS = /[аеєиіїоуюя]/gu;
const SLIDE_LETTERS = new Set([...BLEND_VOWELS, ...IOTATED_VOWELS, ...LONG_CONSONANTS, ...SHORT_CONSONANTS]);
const isVowel = (ch) => BLEND_VOWELS.includes(ch) || IOTATED_VOWELS.includes(ch);
const PICTURE = /\p{Extended_Pictographic}/u;

/** Lowercase, the apostrophes made one (’), «ʼ'`» → «’». */
const tidy = (text) => text.toLowerCase().replace(/['ʼ`]/gu, '’').trim();

/** One vowel («ма», «сто», «стра»), or «vowel + consonant + vowel» («ама»). */
const isSlideSyllable = (t) => {
  const n = (t.match(VOWELS) || []).length;
  return n === 1 || (n === 2 && [...t].length === 3 && !t[1].match(VOWELS) && Boolean(t[0].match(VOWELS)));
};

/** Splits a text into entries: by commas, semicolons and new lines. */
export function ownEntries(text) {
  return String(text || '').split(/[,;\n]+/u).map((s) => s.trim()).filter(Boolean);
}

/**
 * Why я, ю, є, ї cannot stand where they are in a syllable (null — they can): after a consonant only я, ю, є, and only
 * after one of SOFT_CONSONANTS («ля», «тю»); ї never after a consonant.
 */
function iotatedReason(t) {
  const letters = [...t];
  for (let i = 1; i < letters.length; i++) {
    const ch = letters[i];
    const prev = letters[i - 1];
    if (!IOTATED_VOWELS.includes(ch) || isVowel(prev)) continue;
    if (ch === 'ї') return 'ї після приголосного не пишемо';
    if (!SOFT_CONSONANTS.includes(prev)) return `${SOFT_VOWELS.join(', ')} після приголосного — лише в складах на зразок «ля», «ню», «тє»`;
  }
  return null;
}

/**
 * Syllables for the «Склади» slide: two to four letters with one vowel — «ма», «ам», «мак», «сто», «ост», «стра»,
 * «ля», «ям» — or «vowel + consonant + vowel» («ама»).
 * Only the letters the slide can read: no й, ь or apostrophe yet. Each entry may hold several,
 * separated by spaces. Returns { syllables: [text], errors: [{ entry, reason }] }.
 */
export function parseOwnSyllables(text) {
  const syllables = [];
  const errors = [];
  const entries = ownEntries(text).flatMap((e) => e.split(/\s+/u));
  for (const raw of entries) {
    const entry = tidy(raw);
    let reason = null;
    if (!UA_LETTERS.test(entry)) reason = 'лише українські літери';
    else if (![...entry].every((ch) => SLIDE_LETTERS.has(ch))) reason = 'літер й, ь і апострофа в складах ще немає';
    else if ([...entry].length < 2 || [...entry].length > 4) reason = 'склад — це від 2 до 4 літер';
    else if (!isSlideSyllable(entry)) reason = 'у складі має бути одна голосна (або так, як «ама»)';
    else if (iotatedReason(entry)) reason = iotatedReason(entry);
    if (reason) errors.push({ entry: raw, reason });
    else if (!syllables.includes(entry)) syllables.push(entry);
  }
  if (syllables.length > OWN_MAX) {
    errors.push({ entry: syllables.slice(OWN_MAX).join(', '), reason: `не більше ${OWN_MAX} складів` });
    syllables.length = OWN_MAX;
  }
  return { syllables, errors };
}

/**
 * Words for the ladder, «По складах» and «Картинки»: one per line or comma, with a picture (an emoji) after it
 * if you like — «лампа 💡». Returns { words: [{ word, picture }], errors: [{ entry, reason }] }.
 */
export function parseOwnWords(text) {
  const words = [];
  const errors = [];
  for (const raw of ownEntries(text)) {
    const [first, ...rest] = raw.split(/\s+/u);
    const word = tidy(first);
    const picture = rest.join('').trim();
    let reason = null;
    if (!UA_LETTERS.test(word)) reason = 'лише українські літери, одне слово';
    else if (!(word.match(VOWELS) || []).length) reason = 'у слові немає голосної';
    else if ([...word].length < 2 || [...word].length > 12) reason = 'слово від 2 до 12 літер';
    else if (picture && (!PICTURE.test(picture) || /\p{L}/u.test(picture) || [...picture].length > 8)) reason = 'після слова — лише картинка-емодзі';
    if (reason) errors.push({ entry: raw, reason });
    else if (!words.some((w) => w.word === word)) words.push({ word, picture });
  }
  if (words.length > OWN_MAX) {
    errors.push({ entry: words.slice(OWN_MAX).map((w) => w.word).join(', '), reason: `не більше ${OWN_MAX} слів` });
    words.length = OWN_MAX;
  }
  return { words, errors };
}

/** What each exercise takes from the own lists (empty — it reads from the learned letters instead). */
export function ownPools({ syllables = [], words = [], sentences = [] } = {}) {
  return {
    sentences: sentences.slice(),
    syllables: syllables.map(makeSyllable),
    ladder: words.slice(),
    sylwords: words.filter((w) => wordSyllables(w.word).length >= 2),
    pictures: words.filter((w) => w.picture),
    // the dictation: short words, a picture or not (the voice says the word)
    dictation: words.filter((w) => fitsDictation(w.word)),
  };
}

/** The own lists back as text, for the settings fields. */
export function ownText({ syllables = [], words = [], sentences = [] } = {}) {
  return {
    sentences: sentences.map((s) => (s.picture ? `${s.text} ${s.picture}` : s.text)).join('\n'),
    syllables: syllables.join(', '),
    words: words.map((w) => (w.picture ? `${w.word} ${w.picture}` : w.word)).join('\n'),
  };
}

/**
 * Where to read one word or syllable of a lesson («📖 Прочитай» on the «Слова» step): a syllable the slide can
 * read («ма», «ам», «сом») — in «Склади»; a word of two syllables or more — in «По складах»; any other word
 * («вовк», «м’яч») — on the ladder. null — nothing to read.
 */
export function readingRouteFor(item) {
  const text = tidy(String(item || ''));
  if (!text || !UA_LETTERS.test(text)) return null;
  const enc = encodeURIComponent(text);
  // a word that is a syllable too («вовк», «стіл») reads better on the ladder
  const asSyllable = parseOwnSyllables(text).syllables;
  if (asSyllable.length === 1 && !['cluster', 'vcv'].includes(makeSyllable(text).kind)) return `#/reading/one/${enc}`;
  if (wordSyllables(text).length >= 2) return `#/reading/words/${enc}`;
  return `#/reading/ladder/${enc}`;
}

/**
 * A round source of just this one word or syllable (as the own lists are), with its picture when the built-in
 * words have one: each exercise reads it once.
 */
export function singleSource(item) {
  const text = tidy(String(item || ''));
  const known = LADDER_WORDS.find((w) => w.word === text);
  const word = { word: text, picture: known ? known.picture : '' };
  const syllable = parseOwnSyllables(text).syllables;
  return {
    own: true,
    single: true,
    syllables: syllable.map(makeSyllable),
    ladder: [word],
    sylwords: wordSyllables(text).length >= 2 ? [word] : [],
    pictures: word.picture ? [word] : [],
  };
}

// ---------------------------------------------------------------------------
// «Свої склади» on the reading screen: the own syllables picked by a tap or typed in.
// ---------------------------------------------------------------------------

const CONSONANT_ORDER = 'бвгґджзклмнпрстфхцчшщ';

/**
 * The syllables to pick from: open ones, a row for each consonant the slide can read, in alphabet order; a consonant
 * that is soft before я, ю, є has its soft ones too («ля», «лю», «лє»).
 */
export function pickRows() {
  return [...CONSONANT_ORDER]
    .filter((c) => LONG_CONSONANTS.includes(c) || SHORT_CONSONANTS.includes(c))
    .map((consonant) => ({
      consonant,
      syllables: [...BLEND_VOWELS, ...(SOFT_CONSONANTS.includes(consonant) ? SOFT_VOWELS : [])].map((v) => consonant + v),
    }));
}

/** A tap on a syllable: picked → not, not → picked (at the end). full — not added, OWN_MAX are picked already. */
export function toggleOwnSyllable(list, syllable) {
  if (list.includes(syllable)) return { list: list.filter((s) => s !== syllable), full: false };
  if (list.length >= OWN_MAX) return { list: list.slice(), full: true };
  return { list: [...list, syllable], full: false };
}

/**
 * Typed syllables added to the picked ones (checked as in the settings). added — the new ones; errors — what
 * was not taken and why; one already picked is neither.
 */
export function addOwnSyllables(list, text) {
  const { syllables, errors } = parseOwnSyllables(text);
  const out = list.slice();
  const added = [];
  const over = [];
  for (const s of syllables) {
    if (out.includes(s)) continue;
    if (out.length >= OWN_MAX) { over.push(s); continue; }
    out.push(s);
    added.push(s);
  }
  if (over.length) errors.push({ entry: over.join(', '), reason: `не більше ${OWN_MAX} складів` });
  return { list: out, added, errors };
}

// ---------------------------------------------------------------------------
// «Свої слова» on the reading screens: the own words picked from the built-in ones by a tap or typed in.
// ---------------------------------------------------------------------------

const byWord = (a, b) => a.word.localeCompare(b.word, 'uk');

/**
 * The built-in words to pick from (each with its picture), by the number of syllables, in alphabet order:
 * one («кіт»), two («ма‿ма»), three or more («мо‿ло‿ко»); then the plain words, with no picture («тихо», «читає»).
 */
export function pickWordGroups() {
  const groups = [
    { syllables: 1, title: 'Один склад', words: [] },
    { syllables: 2, title: 'Два склади', words: [] },
    { syllables: 3, title: 'Три склади і більше', words: [] },
  ];
  for (const w of LADDER_WORDS) groups[Math.min(wordSyllables(w.word).length, 3) - 1].words.push({ word: w.word, picture: w.picture });
  groups.push({ syllables: 0, title: 'Без картинки', words: PLAIN_WORDS.map((w) => ({ ...w })) });
  for (const g of groups) g.words.sort(byWord);
  return groups;
}

/** A tap on a built-in word: picked → not, not → picked (at the end, with its picture). full — OWN_MAX are picked. */
export function toggleOwnWord(list, item) {
  if (list.some((w) => w.word === item.word)) return { list: list.filter((w) => w.word !== item.word), full: false };
  if (list.length >= OWN_MAX) return { list: list.slice(), full: true };
  return { list: [...list, { word: item.word, picture: item.picture || '' }], full: false };
}

/**
 * Typed words added to the picked ones (checked as in the settings). A built-in word typed without a picture gets
 * its own («кіт» → 🐱). added — the new words; errors — what was not taken and why; one already picked is neither.
 */
export function addOwnWords(list, text) {
  const { words, errors } = parseOwnWords(text);
  const out = list.slice();
  const added = [];
  const over = [];
  for (const w of words) {
    if (out.some((o) => o.word === w.word)) continue;
    if (out.length >= OWN_MAX) { over.push(w.word); continue; }
    const known = LADDER_WORDS.find((k) => k.word === w.word);
    const item = { word: w.word, picture: w.picture || (known ? known.picture : '') };
    out.push(item);
    added.push(item.word);
  }
  if (over.length) errors.push({ entry: over.join(', '), reason: `не більше ${OWN_MAX} слів` });
  return { list: out, added, errors };
}

/** Where «Читати» goes with the picked words: by syllables when some have two or more, else the ladder. */
export function ownWordsRoute(list) {
  return list.some((w) => wordSyllables(w.word).length >= 2) ? '#/reading/words' : '#/reading/ladder';
}

// ---------------------------------------------------------------------------
// «Свої речення»: the own sentences, picked from the built-in ones by a tap or typed in.
// ---------------------------------------------------------------------------

/** An own sentence: at least this many words, and at most SENTENCE_MAX_WORDS. */
export const SENTENCE_MIN_WORDS = 2;
export const SENTENCE_MAX_WORDS = 8;

const UA_WORD = '[абвгґдеєжзиіїйклмнопрстуфхцчшщьюя’]+';
// a word as written in a sentence: «Кіт», «по-моєму», «Мамо,»
const SENTENCE_TOKEN = new RegExp(`^${UA_WORD}(?:-${UA_WORD})*[,:;]?$`, 'u');
// the picture after a sentence: emoji (with their joiners and skin tones) and spaces
const PICTURE_TAIL = /[\s\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f]+$/u;

/**
 * Splits a text into sentences: by new lines, and after «.», «!», «?», «…» or a picture when another sentence
 * follows on the same line («Кіт спить. Мама варить суп. 🍲»).
 */
export function ownSentenceEntries(text) {
  return String(text || '')
    .split(/\n+|(?<=[.!?…])\s+(?=\p{L})|(?<=\p{Extended_Pictographic}\ufe0f?)\s*(?=\p{L})/u)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Sentences for «Речення»: one per line, with a picture (an emoji) after it if you like — «Кіт спить. 😺».
 * Ukrainian words only, from SENTENCE_MIN_WORDS to SENTENCE_MAX_WORDS of them; the capital letter at the start
 * and the full stop at the end are put in when missing. Returns { sentences: [{ text, picture }], errors }.
 */
export function parseOwnSentences(text) {
  const sentences = [];
  const errors = [];
  for (const raw of ownSentenceEntries(text)) {
    const tail = raw.match(PICTURE_TAIL);
    const picture = tail ? tail[0].replace(/\s+/gu, '') : '';
    const body = (tail ? raw.slice(0, raw.length - tail[0].length) : raw).replace(/['ʼ`]/gu, '’').trim();
    const end = (body.match(/[.!?…]+$/u) || [''])[0];
    const tokens = body.slice(0, body.length - end.length).split(/\s+/u).filter(Boolean);
    let reason = null;
    if (!tokens.length || !tokens.every((t) => SENTENCE_TOKEN.test(t.toLowerCase()))) reason = 'лише українські слова, без цифр і лапок';
    else if (tokens.length < SENTENCE_MIN_WORDS || tokens.length > SENTENCE_MAX_WORDS) reason = `речення — від ${SENTENCE_MIN_WORDS} до ${SENTENCE_MAX_WORDS} слів`;
    else if (/[,:;]$/u.test(tokens.at(-1))) reason = 'речення не закінчується комою';
    else if ([...picture].length > 8) reason = 'після речення — одна картинка-емодзі';
    if (reason) { errors.push({ entry: raw, reason }); continue; }
    const words = tokens.join(' ');
    const item = { text: words[0].toUpperCase() + words.slice(1) + (end || '.'), picture };
    if (!sentences.some((s) => s.text === item.text)) sentences.push(item);
  }
  if (sentences.length > OWN_MAX) {
    errors.push({ entry: sentences.slice(OWN_MAX).map((s) => s.text).join(' '), reason: `не більше ${OWN_MAX} речень` });
    sentences.length = OWN_MAX;
  }
  return { sentences, errors };
}

/**
 * The built-in sentences to pick from (each with its picture), by the letters they need: those of NUSH stages 1–2,
 * then with the letters of stage 3, then with all of them.
 */
export function pickSentenceGroups() {
  const stage = (i) => NUSH_LETTER_GROUPS.slice(0, i + 1).flatMap((g) => g.letters);
  const groups = [
    { title: 'Перші літери', letters: stage(1), sentences: [] },
    { title: `Ще й ${NUSH_LETTER_GROUPS[2].letters.join(' ')}`, letters: stage(2), sentences: [] },
    { title: 'Усі літери', letters: stage(NUSH_LETTER_GROUPS.length - 1), sentences: [] },
  ];
  const sets = groups.map((g) => new Set(g.letters.map((l) => l.toLowerCase())));
  for (const s of SENTENCES) {
    const at = sets.findIndex((set) => sentenceLetters(s.text).every((ch) => set.has(ch)));
    groups[at === -1 ? groups.length - 1 : at].sentences.push({ text: s.text, picture: s.picture });
  }
  return groups.map(({ title, sentences }) => ({ title, sentences }));
}

/** A tap on a built-in sentence: picked → not, not → picked (at the end, with its picture). full — OWN_MAX are picked. */
export function toggleOwnSentence(list, item) {
  if (list.some((s) => s.text === item.text)) return { list: list.filter((s) => s.text !== item.text), full: false };
  if (list.length >= OWN_MAX) return { list: list.slice(), full: true };
  return { list: [...list, { text: item.text, picture: item.picture || '' }], full: false };
}

/**
 * Typed sentences added to the picked ones (checked as in the settings). A built-in sentence typed without a picture
 * gets its own. added — the new ones; errors — what was not taken and why; one already picked is neither.
 */
export function addOwnSentences(list, text) {
  const { sentences, errors } = parseOwnSentences(text);
  const out = list.slice();
  const added = [];
  const over = [];
  for (const s of sentences) {
    if (out.some((o) => o.text === s.text)) continue;
    if (out.length >= OWN_MAX) { over.push(s.text); continue; }
    const known = SENTENCES.find((k) => k.text === s.text);
    const item = { text: s.text, picture: s.picture || (known ? known.picture : '') };
    out.push(item);
    added.push(item.text);
  }
  if (over.length) errors.push({ entry: over.join(' '), reason: `не більше ${OWN_MAX} речень` });
  return { list: out, added, errors };
}

// ---------------------------------------------------------------------------
// «✏️ Свої» on an exercise screen: one syllable, word or sentence typed right there.
// ---------------------------------------------------------------------------

/** The own lists an exercise can add to: how to add, the key of an item, and the keys of what is typed. */
const OWN_KINDS = {
  syllables: { add: addOwnSyllables, key: (s) => s, parse: (t) => parseOwnSyllables(t).syllables },
  words: { add: addOwnWords, key: (w) => w.word, parse: (t) => parseOwnWords(t).words.map((w) => w.word) },
  sentences: { add: addOwnSentences, key: (s) => s.text, parse: (t) => parseOwnSentences(t).sentences.map((s) => s.text) },
};

/**
 * What is typed on an exercise added to the own lists of its kind ('syllables' | 'words' | 'sentences'). check —
 * the exercise's own condition for an item: null, or why it does not fit (in Ukrainian). Returns { own, item, added }
 * — the new lists, the key of the first entry (to read first) and whether it is new — or { error } (nothing saved).
 */
export function addOwnEntry(own, kind, text, check = () => null) {
  const { add, key, parse } = OWN_KINDS[kind];
  const list = own[kind] || [];
  const { list: out, errors } = add(list, text);
  if (errors.length) return { error: `«${errors[0].entry}»: ${errors[0].reason}.` };
  const keys = parse(text);
  if (!keys.length) return { error: 'Напиши, що додати.' };
  for (const k of keys) {
    const reason = check(out.find((it) => key(it) === k));
    if (reason) return { error: `«${k}»: ${reason}.` };
  }
  return { own: { ...own, [kind]: out }, item: keys[0], added: !list.some((it) => key(it) === keys[0]) };
}
