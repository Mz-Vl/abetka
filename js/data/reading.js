import { NUSH_LETTER_GROUPS } from './alphabet.js';

/**
 * Reading, stage 1 — blending two sounds into a syllable: «м» + «а» → «ма».
 * The child slides a finger under the syllable and stretches it aloud («мммааа»);
 * the device voice then says the syllable. The voice never says single sounds:
 * on real devices it says the letter name («ем») or adds a vowel («мммеа»).
 */

/** Vowels a first syllable is made with. */
export const BLEND_VOWELS = ['а', 'о', 'у', 'и', 'і', 'е'];

/**
 * я, ю, є, ї: at the start of a syllable (or after a vowel) two sounds — «я» = [йа]; after a consonant я, ю, є make
 * it soft — «ля» = [л’а]. ї never follows a consonant. The slide plays the recording of the letter under it either
 * way: after the hard «ллл» its [й] start is what makes «ля» heard (a plain «ааа» there was heard as «ла»).
 */
export const IOTATED_VOWELS = ['я', 'ю', 'є', 'ї'];
/** The vowels that soften a consonant before them, and the vowel sound each has then (as in a sound scheme). */
export const SOFT_VOWEL_SOUND = { я: 'а', ю: 'у', є: 'е' };
export const SOFT_VOWELS = Object.keys(SOFT_VOWEL_SOUND);
/**
 * Consonants a first reader meets soft before я, ю, є: «ля», «ня», «тю», «ця». (After б, п, в, м, ф an apostrophe
 * comes first — «м’ята»; after ж, ш, ч, щ, г, к, х such syllables are hardly found.)
 */
export const SOFT_CONSONANTS = ['л', 'н', 'с', 'з', 'т', 'д', 'ц', 'р'];
const isVowelLetter = (ch) => BLEND_VOWELS.includes(ch) || IOTATED_VOWELS.includes(ch);

/** Consonants whose sound can be stretched («ммм»): syllables with them are read first. */
export const LONG_CONSONANTS = ['м', 'н', 'л', 'с', 'в', 'з', 'ш', 'ж', 'р', 'ф', 'х', 'г'];

/** Consonants that cannot be stretched: said shortly and straight into the vowel («т-ааа»). */
export const SHORT_CONSONANTS = ['т', 'к', 'п', 'д', 'б', 'ґ', 'ц', 'ч', 'щ'];

/** Letters a child reads with when too few letters are learned yet: the first NUSH stage. */
export const STARTER_LETTERS = NUSH_LETTER_GROUPS[0].letters;

/** How many syllables make one round. */
export const ROUND_SIZE = 5;

export const isLongConsonant = (c) => LONG_CONSONANTS.includes(c);

/** How long each kind of sound is held along the path: a vowel and a long consonant are stretched, a short one is not. */
const UNITS = { vowel: 3, long: 3, short: 1 };

/** Syllables that would read as a rude word: never made. */
export const SYLLABLE_BLOCKLIST = ['кал', 'сук', 'хер', 'лох', 'пук', 'срак', 'дуп', 'єб', 'їб'];

/**
 * A syllable from its letters (lowercase; no й, ь or apostrophe). kind — open «ма», soft «ля» (a consonant made soft
 * by я, ю, є), closed «ам», «ям», «cvc» «мак», «vcv» «ама» (a vowel, a consonant, a vowel) or «cluster» — two
 * consonants together, «сто», «ост». parts — its letters in order: { ch, vowel, long, units, sound, soft }:
 * sound — the letter whose recording is heard under it, soft — a consonant made soft.
 * consonant / vowel — its first consonant and its vowel; long — no short consonant in it.
 */
export function makeSyllable(text) {
  const letters = [...text];
  const parts = letters.map((ch, i) => {
    const vowel = isVowelLetter(ch);
    const long = vowel || isLongConsonant(ch);
    // the recording heard under the letter: its own (see IOTATED_VOWELS; no soft consonants are recorded yet)
    const sound = ch;
    const soft = !vowel && Boolean(SOFT_VOWEL_SOUND[letters[i + 1]]);
    return { ch, vowel, long, units: vowel ? UNITS.vowel : long ? UNITS.long : UNITS.short, sound, soft };
  });
  const v = parts.findIndex((p) => p.vowel);
  const together = parts.some((p, i) => i > 0 && !p.vowel && !parts[i - 1].vowel);
  const vowels = parts.filter((p) => p.vowel).length;
  const kind = vowels > 1 ? 'vcv' : together ? 'cluster' : parts.length === 3 ? 'cvc' : v === 0 ? 'closed'
    : parts[0].soft ? 'soft' : 'open';
  return {
    text,
    kind,
    parts,
    consonant: parts.find((p) => !p.vowel).ch,
    vowel: parts[v].ch,
    long: parts.every((p) => p.long),
  };
}

const lettersSet = (letters) => new Set([...letters].map((ch) => ch.toLowerCase()));
const consonantsOf = (set) => [...LONG_CONSONANTS, ...SHORT_CONSONANTS].filter((c) => set.has(c));

/**
 * Open syllables «consonant + vowel» from the given letters (any case): syllables with a long consonant
 * first, then the short ones.
 */
export function blendSyllables(letters) {
  const set = lettersSet(letters);
  const vowels = BLEND_VOWELS.filter((v) => set.has(v));
  const make = (list) => list.filter((c) => set.has(c)).flatMap((c) => vowels.map((v) => makeSyllable(c + v)));
  return [...make(LONG_CONSONANTS), ...make(SHORT_CONSONANTS)];
}

/** Soft syllables «consonant + я, ю, є» («ля», «ню», «тє»): SOFT_CONSONANTS only, long consonants first. */
export function softSyllables(letters) {
  const set = lettersSet(letters);
  const vowels = SOFT_VOWELS.filter((v) => set.has(v));
  return consonantsOf(set).filter((c) => SOFT_CONSONANTS.includes(c)).flatMap((c) => vowels.map((v) => makeSyllable(c + v)));
}

/** Closed syllables «vowel + consonant» («ам», «от»; then «ям», «юн», «їж»), long consonants first. */
export function closedSyllables(letters) {
  const set = lettersSet(letters);
  const vowels = [...BLEND_VOWELS, ...IOTATED_VOWELS].filter((v) => set.has(v));
  return consonantsOf(set).flatMap((c) => vowels.map((v) => v + c))
    .filter((t) => !SYLLABLE_BLOCKLIST.includes(t))
    .map(makeSyllable);
}

/** Syllables «consonant + vowel + consonant» («мак», «сом»), without the ones in SYLLABLE_BLOCKLIST. */
export function cvcSyllables(letters) {
  const set = lettersSet(letters);
  const vowels = BLEND_VOWELS.filter((v) => set.has(v));
  const consonants = consonantsOf(set);
  return consonants.flatMap((a) => vowels.flatMap((v) => consonants.map((b) => a + v + b)))
    .filter((t) => !SYLLABLE_BLOCKLIST.includes(t))
    .map(makeSyllable);
}

/** Two consonants that start a syllable together in Ukrainian words («сто», «три», «кла»). */
export const ONSETS = [
  'ст', 'ск', 'сп', 'сл', 'см', 'сн', 'св', 'тр', 'кр', 'пр', 'бр', 'гр', 'др', 'вр', 'фр', 'кл', 'пл', 'бл', 'гл',
  'зл', 'зн', 'зв', 'кв', 'тв', 'дв', 'шк', 'шп', 'шт', 'шл', 'хл', 'хв', 'хм', 'мл', 'чт',
];

/** Syllables «two consonants + vowel» («сто», «кра») from ONSETS, without the ones in SYLLABLE_BLOCKLIST. */
export function clusterSyllables(letters) {
  const set = lettersSet(letters);
  const vowels = BLEND_VOWELS.filter((v) => set.has(v));
  return ONSETS.filter((o) => [...o].every((c) => set.has(c)))
    .flatMap((o) => vowels.map((v) => o + v))
    .filter((t) => !SYLLABLE_BLOCKLIST.includes(t))
    .map(makeSyllable);
}

/** «Vowel + consonant + vowel» («ама», «ону»; not starting with «и»), without the ones in SYLLABLE_BLOCKLIST. */
export function vcvSyllables(letters) {
  const set = lettersSet(letters);
  const vowels = BLEND_VOWELS.filter((v) => set.has(v));
  // a word hardly ever starts with «и»: not first here
  return consonantsOf(set).flatMap((c) => vowels.filter((a) => a !== 'и').flatMap((a) => vowels.map((b) => a + c + b)))
    .filter((t) => !SYLLABLE_BLOCKLIST.includes(t))
    .map(makeSyllable);
}

/** Which syllables a round is made of: a mix of all the kinds, or one. */
export const BLEND_KINDS = ['mix', 'open', 'soft', 'closed', 'cvc', 'vcv', 'cluster'];

/** A kind in words, for the parent. */
export const BLEND_KIND_NAME = {
  mix: 'Мікс: усі види складів у колі',
  open: 'Злиття — відкритий склад: приголосний + голосний (ма)',
  soft: 'М’які: м’який приголосний + я, ю, є, ї (ля, ню)',
  closed: 'З голосної: голосний + приголосний (ам)',
  cvc: 'Закриті: приголосний + голосний + приголосний (мак)',
  vcv: 'Два склади: голосний + приголосний + голосний (ама)',
  cluster: 'Збіг приголосних: два приголосні + голосний (сто, кра)',
};

/** The syllables of each kind the letters make: { open, soft, closed, cvc, vcv, cluster }. */
export function blendLists(letters) {
  return {
    open: blendSyllables(letters),
    soft: softSyllables(letters),
    closed: closedSyllables(letters),
    cvc: cvcSyllables(letters),
    vcv: vcvSyllables(letters),
    cluster: clusterSyllables(letters),
  };
}

/**
 * Letters to read with: the learned ones, or the starter letters when the learned ones
 * do not make a single syllable yet. fallback — the starter letters were used.
 */
export function readingLetters(learned) {
  const own = [...learned];
  if (blendSyllables(own).length > 0) return { letters: own, fallback: false };
  return { letters: STARTER_LETTERS.slice(), fallback: true };
}

/**
 * What a round is made from: the letters to read with (a list), or the parent's own lists («Мої»):
 * { own: true, syllables: [syllable], words: [{ word, picture }] } — see data/own-reading.js (ownPools).
 */
export const isOwnSource = (source) => Boolean(source && !Array.isArray(source) && source.own);

/**
 * A round that starts with this item (one just added on the exercise screen, «✏️ Свої»): the item first (taken from
 * where it was), the rest of the round after it, as many as there were (one at least).
 */
export function roundStartingWith(round, item, keyOf) {
  const at = round.findIndex((it) => keyOf(it) === keyOf(item));
  const rest = at < 0 ? round : [...round.slice(0, at), ...round.slice(at + 1)];
  return [item, ...rest].slice(0, Math.max(round.length, 1));
}

/** A mixed round: the open syllables, then one of each of these kinds the letters make — from easy to harder. */
export const MIX_KINDS = ['closed', 'soft', 'cvc', 'vcv', 'cluster'];
/** …at most this many of them: a mixed round always has at least ROUND_SIZE − MIX_OTHERS open ones. */
export const MIX_OTHERS = 3;

/**
 * One round: ROUND_SIZE syllables. First the open ones («ма») in a random order, no syllable twice and, when there
 * are enough, no consonant twice in a row; syllables with a long consonant before the short ones. Then one of each
 * other kind the letters make (MIX_KINDS: «ам», «мак», «ама», «сто»): from easy to harder.
 * kind — one kind only (see BLEND_KINDS): the round is all of it.
 * avoidFirst — the last syllable of the previous round does not open the next one.
 * pick — (syllables, n, avoid) → n of them: which syllables make the round when there are more than needed
 * (the reading «bag»: all of them come out before any comes back). Without it, the open ones with a long consonant.
 */
export function makeBlendRound(letters, rnd = Math.random, avoidFirst = null, pick = null, kind = 'mix') {
  if (isOwnSource(letters)) {
    // the syllables of one letter («Читай з літерою»): a round like the usual one, of its syllables only
    if (letters.letter) return roundOf(letters, rnd, avoidFirst, pick, kind);
    // one syllable to read (from a lesson): just it
    if (letters.single) return letters.syllables.slice(0, 1);
    const ofKind = letters.syllables.filter((s) => s.kind === kind);
    const rest = letters.syllables.filter((s) => s.kind !== kind);
    // too few of the kind to fill a round alone: they take turns with the other own syllables
    if (ofKind.length && ofKind.length <= FEW_OF_KIND && rest.length) {
      return alternate(makeOwnBlendRound(ofKind, rnd, avoidFirst, pick), makeOwnBlendRound(rest, rnd, null, pick));
    }
    return makeOwnBlendRound(ofKind.length ? ofKind : letters.syllables, rnd, avoidFirst, pick);
  }
  return roundOf(blendLists(letters), rnd, avoidFirst, pick, kind);
}

/**
 * How many syllables of this kind the letters (or a source) make. FEW_OF_KIND or fewer (but some): a round of the kind
 * has them take turns with others — «ля, ло, ля, ло, ля», not «ля» five times.
 */
export function blendKindCount(letters, kind) {
  if (isOwnSource(letters)) {
    if (letters.letter) return (letters[kind] || []).length;
    return letters.syllables.filter((s) => s.kind === kind).length;
  }
  return blendLists(letters)[kind].length;
}

/** A kind with this many syllables or fewer cannot make a round alone (see blendKindCount). */
export const FEW_OF_KIND = 2;

/** A round of ROUND_SIZE where the first list takes every other place, from the first: «a, x, b, y, a». */
function alternate(kindRound, otherRound) {
  return Array.from({ length: ROUND_SIZE }, (_, i) => (i % 2 ? otherRound[(i - 1) / 2] : kindRound[i / 2]));
}

/** Whether the letters (or a source) make syllables of this kind: a round of it can be made. */
export function hasBlendKind(letters, kind) {
  if (kind === 'mix') return true;
  if (isOwnSource(letters)) {
    if (letters.letter) return Boolean((letters[kind] || []).length);
    return letters.syllables.some((s) => s.kind === kind);
  }
  return blendLists(letters)[kind].length > 0;
}

/**
 * A round (see makeBlendRound) of these lists ({ open, closed, cvc, cluster }). kind — one kind only: the round
 * is ROUND_SIZE of it, in the same order as the open ones (when the lists have none of it: all kinds).
 */
function roundOf(lists, rnd, avoidFirst, pick, kind = 'mix') {
  const open = lists.open || [];
  if (!open.length) return [];
  const ofKind = kind === 'mix' ? [] : lists[kind] || [];
  // too few of the kind for a round alone («ля» only): they take turns with the open ones, never twice in a row
  if (ofKind.length && ofKind.length <= FEW_OF_KIND) {
    const nKind = Math.ceil(ROUND_SIZE / 2);
    return alternate(sequence(ofKind, nKind, rnd, avoidFirst, pick), sequence(open, ROUND_SIZE - nKind, rnd, null, pick));
  }
  if (ofKind.length) return sequence(ofKind, ROUND_SIZE, rnd, avoidFirst, pick);
  const choose = pick || randomPick(rnd);
  // one of each other kind the letters make (at most MIX_OTHERS of them, at random; «ам» always), from easy to harder;
  // the open ones fill the rest
  let others = MIX_KINDS.filter((k) => (lists[k] || []).length);
  // «ам» stays: the first step after «ма»
  while (others.length > MIX_OTHERS) {
    const can = others.filter((k) => k !== 'closed');
    const drop = can[Math.floor(rnd() * can.length)];
    others = others.filter((k) => k !== drop);
  }
  return [...sequence(open, ROUND_SIZE - others.length, rnd, avoidFirst, pick), ...others.flatMap((k) => choose(lists[k], 1))];
}

/**
 * n syllables of a list in a random order, no syllable twice and, when there are enough, no first consonant twice
 * in a row; those with long consonants first. pick — see makeBlendRound.
 */
function sequence(list, n, rnd, avoidFirst, pick) {
  let all = list;
  const nOpen = n;
  if (pick && all.length > nOpen) all = pick(all, nOpen, avoidFirst);
  const shuffle = (list) => {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const long = shuffle(all.filter((s) => s.long));
  const short = shuffle(all.filter((s) => !s.long));
  let order = [...long, ...short];
  if (order.length > 1 && avoidFirst && order[0].text === avoidFirst) order = [...order.slice(1), order[0]];
  const picked = [];
  let rest = order.slice();
  while (picked.length < nOpen) {
    const prev = picked[picked.length - 1];
    // fewer syllables than a round: go over them again, never the same one twice in a row
    if (!rest.length) rest = order.length > 1 ? order.filter((s) => s.text !== prev.text) : order.slice();
    // the next syllable of the same kind (long / short) that starts with another consonant, if any
    let k = prev ? rest.findIndex((s) => s.long === rest[0].long && s.consonant !== prev.consonant) : 0;
    if (k === -1) k = 0;
    picked.push(rest.splice(k, 1)[0]);
  }
  return picked;
}

/**
 * A round of the parent's own syllables: ROUND_SIZE of them (again from the start when there are fewer, never the
 * same one twice in a row), open ones first, then closed, then those of three letters.
 */
export function makeOwnBlendRound(syllables, rnd = Math.random, avoidFirst = null, pick = null) {
  if (!syllables.length) return [];
  const choose = pick || randomPick(rnd);
  const rank = { open: 0, closed: 1, soft: 2, cvc: 3, vcv: 4, cluster: 5 };
  const picked = [];
  while (picked.length < ROUND_SIZE) {
    const prev = picked.length ? picked[picked.length - 1].text : avoidFirst;
    const pool = syllables.length > 1 ? syllables.filter((s) => s.text !== prev) : syllables;
    const n = Math.min(ROUND_SIZE - picked.length, pool.length);
    const part = choose(pool, n, prev).sort((a, b) => rank[a.kind] - rank[b.kind]);
    // a part that starts with the one just read: put it later in the part
    if (part.length > 1 && part[0].text === picked.at(-1)?.text) part.push(part.shift());
    picked.push(...part);
  }
  return picked.slice(0, ROUND_SIZE);
}

/**
 * How the syllable is stretched aloud, letter by letter: «мммааа», «тааа», «аааммм», «мммааак».
 * Each letter's share of it is also its share of the finger's path.
 */
export function stretchOf(syllable) {
  return syllable.parts.map((p) => p.ch.repeat(p.units)).join('');
}

/** Where each letter's part of the path ends (0…1): «ма» → [0.5, 1], «та» → [0.25, 1]. */
export function partEnds(syllable) {
  const total = syllable.parts.reduce((n, p) => n + p.units, 0);
  let at = 0;
  return syllable.parts.map((p) => { at += p.units; return at / total; });
}

/** The part of the path (0…1) where the first letter ends (for «ма»: where the consonant ends and the vowel starts). */
export function consonantShare(syllable) {
  return partEnds(syllable)[0];
}

/** The recorded sounds a round needs: each letter once, a consonant as long or short as it is read. */
export function roundSounds(round) {
  const seen = new Map();
  round.forEach((s) => s.parts.forEach((p) => { if (!seen.has(p.sound)) seen.set(p.sound, { ch: p.sound, long: p.long }); }));
  return [...seen.values()];
}

/** The letter (its index) under a point of the path (0…1); at a border, the next letter has begun. */
export function partAt(syllable, progress) {
  const ends = partEnds(syllable);
  const i = ends.findIndex((end) => progress < end);
  return i === -1 ? ends.length - 1 : i;
}

/** How full each letter is at a point of the path (0…1): a list, one 0…1 per letter. */
export function letterFill(syllable, progress) {
  const p = Math.min(1, Math.max(0, progress));
  const ends = partEnds(syllable);
  return ends.map((end, i) => {
    const from = i ? ends[i - 1] : 0;
    return Math.min(1, Math.max(0, (p - from) / (end - from)));
  });
}

/** The task under the syllable, on the screen. */
export function blendTask(syllable) {
  const { parts, kind } = syllable;
  const stretch = stretchOf(syllable);
  if (kind === 'open') {
    return syllable.long
      ? `Веди пальцем і тягни голосом: «${stretch}».`
      : `«${syllable.consonant}» — коротко, і одразу тягни «${syllable.vowel.repeat(3)}».`;
  }
  if (kind === 'soft') {
    const [c, v] = parts;
    return `«${v.ch}» робить «${c.ch}» м’яким. Веди пальцем і тягни: «${stretch}».`;
  }
  if (kind === 'closed') {
    const [v, c] = parts;
    return c.long
      ? `Тягни «${v.ch.repeat(3)}» і переходь у «${c.ch.repeat(3)}»: «${stretch}».`
      : `Тягни «${v.ch.repeat(3)}» і коротко закінчи «${c.ch}»: «${stretch}».`;
  }
  const shorts = [...new Set(parts.filter((p) => !p.long).map((p) => `«${p.ch}»`))];
  return shorts.length
    ? `Веди пальцем і читай: «${stretch}». ${shorts.join(' і ')} — коротко.`
    : `Веди пальцем і тягни голосом: «${stretch}».`;
}

/** The same, said by the voice: short, and never a single sound. */
export const BLEND_TASK_SPEECH = 'Веди пальцем і читай.';

/** A slide that was too fast to stretch the sound (ms). */
export const MIN_SLIDE_MS = 700;

/** A slide too fast for this syllable (ms): a longer syllable takes longer to stretch. */
export function minSlideMs(syllable) {
  return Math.max(MIN_SLIDE_MS, stretchOf(syllable).length * 110);
}

// ---------------------------------------------------------------------------
// Reading, stage 2 — the word ladder: «м → ма → мам → мама». Each rung adds one letter to the one above,
// so the child never reads a whole new word at once: only one new sound is added to what was just read.
// ---------------------------------------------------------------------------

/**
 * Words with a picture for all the reading exercises (the ladder takes those up to LADDER_MAX_LETTERS letters).
 * Plain letters only (no ь, apostrophe or я/ю/є/ї): every rung must be easy to say. Each picture is its own,
 * and is one a child knows; pictures that can be taken for one another are in PICTURE_CLASHES.
 */
export const LADDER_WORDS = [
  { word: 'мама', picture: '👩' }, { word: 'тато', picture: '👨' }, { word: 'сом', picture: '🐟' },
  { word: 'ніс', picture: '👃' }, { word: 'рак', picture: '🦞' }, { word: 'рука', picture: '✋' },
  { word: 'сова', picture: '🦉' }, { word: 'лис', picture: '🦊' }, { word: 'ліс', picture: '🌲' },
  { word: 'кіт', picture: '🐱' }, { word: 'кит', picture: '🐳' }, { word: 'мак', picture: '🌺' },
  { word: 'рис', picture: '🍚' }, { word: 'мило', picture: '🧼' }, { word: 'сани', picture: '🛷' },
  { word: 'лама', picture: '🦙' }, { word: 'рот', picture: '👄' }, { word: 'ноти', picture: '🎵' },
  { word: 'лимон', picture: '🍋' }, { word: 'молоко', picture: '🥛' }, { word: 'ракета', picture: '🚀' },
  { word: 'слон', picture: '🐘' }, { word: 'лев', picture: '🦁' }, { word: 'пес', picture: '🐶' },
  { word: 'вовк', picture: '🐺' }, { word: 'торт', picture: '🎂' },
  { word: 'вода', picture: '💧' }, { word: 'нога', picture: '🦵' }, { word: 'зима', picture: '❄️' },
  { word: 'гора', picture: '⛰️' }, { word: 'дім', picture: '🏠' }, { word: 'жук', picture: '🐞' },
  { word: 'жаба', picture: '🐸' }, { word: 'хата', picture: '🏡' }, { word: 'ніч', picture: '🌙' },
  { word: 'зуб', picture: '🦷' }, { word: 'каша', picture: '🥣' }, { word: 'банан', picture: '🍌' },
  { word: 'качка', picture: '🦆' }, { word: 'миша', picture: '🐭' }, { word: 'риба', picture: '🐠' },
  { word: 'дерево', picture: '🌳' }, { word: 'кавун', picture: '🍉' }, { word: 'сумка', picture: '👜' },
  { word: 'машина', picture: '🚗' }, { word: 'собака', picture: '🐕' }, { word: 'корова', picture: '🐄' },
  { word: 'ворона', picture: '🐦' }, { word: 'морква', picture: '🥕' }, { word: 'літак', picture: '✈️' },
  { word: 'папуга', picture: '🦜' }, { word: 'панда', picture: '🐼' }, { word: 'мавпа', picture: '🐒' },
  { word: 'сонце', picture: '☀️' }, { word: 'квітка', picture: '🌸' }, { word: 'ножиці', picture: '✂️' },
  { word: 'коза', picture: '🐐' }, { word: 'білка', picture: '🐿️' }, { word: 'зебра', picture: '🦓' },
  { word: 'жираф', picture: '🦒' }, { word: 'тигр', picture: '🐯' }, { word: 'кенгуру', picture: '🦘' },
  { word: 'крокодил', picture: '🐊' }, { word: 'черепаха', picture: '🐢' }, { word: 'равлик', picture: '🐌' },
  { word: 'бджола', picture: '🐝' }, { word: 'метелик', picture: '🦋' }, { word: 'мураха', picture: '🐜' },
  { word: 'павук', picture: '🕷️' }, { word: 'курка', picture: '🐔' }, { word: 'пінгвін', picture: '🐧' },
  { word: 'носоріг', picture: '🦏' }, { word: 'бегемот', picture: '🦛' }, { word: 'коала', picture: '🐨' },
  { word: 'кролик', picture: '🐇' }, { word: 'акула', picture: '🦈' }, { word: 'краб', picture: '🦀' },
  { word: 'фламінго', picture: '🦩' }, { word: 'індик', picture: '🦃' }, { word: 'голуб', picture: '🕊️' },
  { word: 'орел', picture: '🦅' }, { word: 'кажан', picture: '🦇' }, { word: 'горила', picture: '🦍' },
  { word: 'динозавр', picture: '🦕' }, { word: 'дракон', picture: '🐉' }, { word: 'баран', picture: '🐏' },
  { word: 'суп', picture: '🍲' }, { word: 'сир', picture: '🧀' }, { word: 'хліб', picture: '🍞' },
  { word: 'кекс', picture: '🧁' }, { word: 'груша', picture: '🍐' }, { word: 'помідор', picture: '🍅' },
  { word: 'огірок', picture: '🥒' }, { word: 'часник', picture: '🧄' }, { word: 'гриб', picture: '🍄' },
  { word: 'горіх', picture: '🌰' }, { word: 'мед', picture: '🍯' }, { word: 'морозиво', picture: '🍦' },
  { word: 'цукерка', picture: '🍬' }, { word: 'піца', picture: '🍕' }, { word: 'бублик', picture: '🥯' },
  { word: 'млинці', picture: '🥞' }, { word: 'ананас', picture: '🍍' }, { word: 'кокос', picture: '🥥' },
  { word: 'виноград', picture: '🍇' }, { word: 'ківі', picture: '🥝' }, { word: 'кукурудза', picture: '🌽' },
  { word: 'капуста', picture: '🥬' }, { word: 'сосиска', picture: '🌭' }, { word: 'бутерброд', picture: '🥪' },
  { word: 'салат', picture: '🥗' }, { word: 'сік', picture: '🧃' },
  { word: 'лампа', picture: '💡' }, { word: 'книга', picture: '📚' }, { word: 'ручка', picture: '🖊️' },
  { word: 'годинник', picture: '⏰' }, { word: 'телефон', picture: '📱' }, { word: 'гітара', picture: '🎸' },
  { word: 'барабан', picture: '🥁' }, { word: 'труба', picture: '🎺' }, { word: 'скрипка', picture: '🎻' },
  { word: 'дзвоник', picture: '🔔' }, { word: 'кепка', picture: '🧢' }, { word: 'шарф', picture: '🧣' },
  { word: 'куртка', picture: '🧥' }, { word: 'черевик', picture: '👞' }, { word: 'чобіт', picture: '👢' },
  { word: 'корона', picture: '👑' }, { word: 'кошик', picture: '🧺' }, { word: 'ліжко', picture: '🛏️' },
  { word: 'двері', picture: '🚪' }, { word: 'свічка', picture: '🕯️' }, { word: 'подарунок', picture: '🎁' },
  { word: 'сніговик', picture: '⛄' }, { word: 'кубик', picture: '🎲' }, { word: 'робот', picture: '🤖' },
  { word: 'ведмедик', picture: '🧸' }, { word: 'сокира', picture: '🪓' }, { word: 'молоток', picture: '🔨' },
  { word: 'бант', picture: '🎀' }, { word: 'компас', picture: '🧭' }, { word: 'магніт', picture: '🧲' },
  { word: 'ліхтар', picture: '🔦' }, { word: 'пензлик', picture: '🖌️' }, { word: 'шкарпетки', picture: '🧦' },
  { word: 'рукавиці', picture: '🧤' }, { word: 'автобус', picture: '🚌' }, { word: 'трактор', picture: '🚜' },
  { word: 'човен', picture: '🛶' }, { word: 'велосипед', picture: '🚲' }, { word: 'мотоцикл', picture: '🏍️' },
  { word: 'гелікоптер', picture: '🚁' }, { word: 'самокат', picture: '🛴' }, { word: 'хмара', picture: '☁️' },
  { word: 'дощ', picture: '🌧️' }, { word: 'веселка', picture: '🌈' }, { word: 'кактус', picture: '🌵' },
  { word: 'вулкан', picture: '🌋' }, { word: 'острів', picture: '🏝️' }, { word: 'листок', picture: '🍁' },
  { word: 'око', picture: '👁️' }, { word: 'вухо', picture: '👂' }, { word: 'мозок', picture: '🧠' },
  { word: 'серце', picture: '❤️' },
];

/**
 * Words with no picture to show: what a thing is like, what it does, how and where, and what cannot be drawn
 * («добро», «читає», «швидко»). A child reads such words in books all the time; they go to the ladder and «По
 * складах», where the word is read and checked by the voice, but never to «Картинки» or the dictation, where a picture
 * is the task (for «добро» any picture would be a guess).
 */
export const PLAIN_WORDS = [
  // what it is (cannot be drawn)
  'добро', 'радість', 'сміх', 'сон', 'гра', 'мир', 'правда', 'дружба', 'сила', 'мрія', 'ранок', 'вечір', 'літо',
  'весна', 'осінь', 'слово', 'пісня', 'свято', 'думка',
  // what it is like
  'малий', 'великий', 'новий', 'старий', 'білий', 'синій', 'теплий', 'добрий', 'веселий', 'смачний',
  // how, where
  'тут', 'там', 'тихо', 'швидко', 'повільно', 'весело', 'сумно', 'тепло', 'холодно', 'рано', 'мало', 'разом',
  // what it does
  'іде', 'несе', 'читає', 'пише', 'малює', 'співає', 'грає', 'спить', 'сидить', 'бачить', 'любить', 'знає', 'миє',
].map((word) => ({ word, picture: '' }));

/** The words to read on the ladder and by syllables: those with a picture, then the plain ones. */
export const READING_WORDS = [...LADDER_WORDS, ...PLAIN_WORDS];

/** How many words make one round of the ladder. */
export const LADDER_ROUND_SIZE = 3;

/** Fewer words than this from the learned letters: the ladder reads with the first two NUSH stages. */
export const LADDER_MIN_WORDS = 3;

/** Letters a child climbs the ladder with when too few letters are learned: NUSH stages 1 and 2. */
export const LADDER_STARTER_LETTERS = [...NUSH_LETTER_GROUPS[0].letters, ...NUSH_LETTER_GROUPS[1].letters];

/** The rungs of a word: «мама» → ['м', 'ма', 'мам', 'мама']. */
export function ladderSteps(word) {
  const chars = [...word];
  return chars.map((_, i) => chars.slice(0, i + 1).join(''));
}

/** The longest word for the ladder: a longer one makes too tall a ladder (it is still read by syllables). */
export const LADDER_MAX_LETTERS = 6;

/** Words with a picture made only of the given letters (any case), shortest first. */
export function readableWords(letters, words = LADDER_WORDS) {
  const set = new Set([...letters].map((ch) => ch.toLowerCase()));
  return words.filter((w) => [...w.word].every((ch) => set.has(ch)))
    .sort((a, b) => [...a.word].length - [...b.word].length);
}

/**
 * Ladder words made only of the given letters (any case), up to LADDER_MAX_LETTERS letters, shortest first: those
 * with a picture and the plain ones (PLAIN_WORDS).
 */
export function ladderWords(letters) {
  return readableWords(letters, READING_WORDS).filter((w) => [...w.word].length <= LADDER_MAX_LETTERS);
}

/**
 * Letters for the ladder: the learned ones, or NUSH stages 1–2 when the learned ones make fewer than
 * LADDER_MIN_WORDS words. fallback — the starter letters were used.
 */
export function ladderLetters(learned) {
  const own = [...learned];
  if (ladderWords(own).length >= LADDER_MIN_WORDS) return { letters: own, fallback: false };
  return { letters: LADDER_STARTER_LETTERS.slice(), fallback: true };
}

/**
 * n different items picked at random; avoid — the key (word or syllable text) of one not to pick when there are
 * enough others. The rounds take a picker like this one, or the reading «bag» (js/state/reading-bag.js).
 */
export function randomPick(rnd = Math.random) {
  return (items, n, avoid = null) => {
    const keyOf = (it) => it.word ?? it.text;
    const pool = items.length > n ? items.filter((it) => keyOf(it) !== avoid) : items.slice();
    const picked = [];
    while (picked.length < n && pool.length) picked.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
    return picked;
  };
}

/**
 * One round: LADDER_ROUND_SIZE different words picked at random, shorter words first.
 * avoidFirst — the last word of the previous round is not picked again when there are other words.
 */
export function makeLadderRound(letters, rnd = Math.random, avoidFirst = null, pick = randomPick(rnd)) {
  const picked = pick(isOwnSource(letters) ? letters.ladder : ladderWords(letters), LADDER_ROUND_SIZE, avoidFirst);
  return picked.sort((a, b) => [...a.word].length - [...b.word].length);
}

/** The task on the screen, and the same said by the voice once on entry. */
export const LADDER_TASK = 'Читай сходинку вголос, а тоді натисни на неї — перевір себе 🔊';
export const LADDER_TASK_SPEECH = 'Читай по сходинках.';

// ---------------------------------------------------------------------------
// Reading, stage 3 — a word by syllables: «со‿ва». The child reads it syllable by syllable, under arcs as in
// school books, then the whole word at once, and checks each step by tapping it.
// ---------------------------------------------------------------------------

const VOWEL_SET = new Set(['а', 'о', 'у', 'и', 'і', 'е', 'я', 'ю', 'є', 'ї']);
/** Sonorant consonants: before another consonant they stay with the syllable before («сум‿ка»). */
export const SONORANTS = ['в', 'й', 'л', 'м', 'н', 'р'];

/**
 * Splits a word into syllables the way a first grader reads it: one vowel in each syllable; a single consonant
 * between vowels starts the next syllable («со‿ва»); of two or more, a sonorant before a noisy consonant
 * stays behind («сум‿ка», «кав‿ка»), a double consonant is split («го‿дин‿ник»), a consonant with «ь» stays behind
 * too («по‿віль‿но», «буль‿ба»), otherwise they all start the next syllable («ка‿чка», «ра‿кета»).
 */
export function wordSyllables(word) {
  // the same words are split again and again (sorting, rounds): each once
  let split = SYLLABLES_OF.get(word);
  if (!split) {
    split = splitSyllables(word);
    SYLLABLES_OF.set(word, split);
  }
  return split.slice();
}
const SYLLABLES_OF = new Map();

function splitSyllables(word) {
  const chars = [...word];
  const vowels = chars.map((ch, i) => (VOWEL_SET.has(ch.toLowerCase()) ? i : -1)).filter((i) => i >= 0);
  if (vowels.length < 2) return [word];
  const cuts = [];
  for (let v = 0; v < vowels.length - 1; v++) {
    const from = vowels[v] + 1;
    const to = vowels[v + 1]; // the next vowel
    const between = to - from;
    if (between <= 1) cuts.push(from);
    else {
      const first = chars[from].toLowerCase();
      const second = chars[from + 1].toLowerCase();
      // «ь» never starts a syllable: it stays with its consonant, and the cut comes after it («віль‿но»)
      if (second === 'ь') cuts.push(from + 2);
      // a double consonant is split between the syllables («го‿дин‿ник»)
      else cuts.push(first === second || (SONORANTS.includes(first) && !SONORANTS.includes(second)) ? from + 1 : from);
    }
  }
  const out = [];
  let last = 0;
  for (const c of cuts) { out.push(chars.slice(last, c).join('')); last = c; }
  out.push(chars.slice(last).join(''));
  return out;
}

/** Words for this stage: the reading words of two syllables and more (with a picture or plain). */
export const SYLLABLE_WORDS = READING_WORDS.filter((w) => wordSyllables(w.word).length >= 2);

/** Words made only of the given letters (any case): fewer syllables first, then shorter. */
export function syllableWords(letters) {
  const set = new Set([...letters].map((ch) => ch.toLowerCase()));
  const key = (w) => wordSyllables(w.word).length * 100 + [...w.word].length;
  return SYLLABLE_WORDS.filter((w) => [...w.word].every((ch) => set.has(ch))).sort((a, b) => key(a) - key(b));
}

/** Letters for this stage: the learned ones, or NUSH stages 1–2 while they make fewer than LADDER_MIN_WORDS words. */
export function syllableWordLetters(learned) {
  const own = [...learned];
  if (syllableWords(own).length >= LADDER_MIN_WORDS) return { letters: own, fallback: false };
  return { letters: LADDER_STARTER_LETTERS.slice(), fallback: true };
}

/** One round: LADDER_ROUND_SIZE different words, fewer syllables first; the last word of the round before is left out. */
export function makeSyllableRound(letters, rnd = Math.random, avoid = null, pick = randomPick(rnd)) {
  const key = (w) => wordSyllables(w.word).length * 100 + [...w.word].length;
  const all = isOwnSource(letters) ? letters.sylwords.slice().sort((a, b) => key(a) - key(b)) : syllableWords(letters);
  const picked = pick(all, LADDER_ROUND_SIZE, avoid);
  const order = new Map(all.map((w, i) => [w.word, i]));
  return picked.sort((a, b) => order.get(a.word) - order.get(b.word));
}

export const SYLLABLE_TASK = 'Читай по складах: натисни на склад, коли прочитаєш, — перевір себе 🔊';
export const SYLLABLE_TASK_SPEECH = 'Читай по складах.';

// ---------------------------------------------------------------------------
// Reading, stage 4 — find the picture: the child reads a word on their own (the voice never says it first) and
// taps its picture among three. It checks that the word is understood, not only sounded out.
// ---------------------------------------------------------------------------

/** How many pictures to choose from, and how many words make one round. */
export const PICTURE_OPTIONS = 3;
export const PICTURE_ROUND_SIZE = 5;

/** Words whose pictures can be taken for one another: never shown together («пес» 🐶 and «собака» 🐕). */
export const PICTURE_CLASHES = [
  ['пес', 'собака', 'вовк'], ['ліс', 'дерево'], ['хата', 'дім'], ['риба', 'сом', 'кит', 'акула'], ['мак', 'квітка'],
  ['ворона', 'папуга', 'сова', 'голуб', 'орел'], ['ніс', 'рот'], ['кіт', 'тигр', 'лев'], ['курка', 'індик', 'качка'],
  ['дракон', 'динозавр', 'крокодил'], ['мавпа', 'горила'], ['баран', 'коза'], ['рак', 'краб'],
  ['суп', 'каша', 'салат'], ['молоко', 'сік'], ['торт', 'кекс'], ['хмара', 'дощ', 'вода'], ['зима', 'сніговик'],
  ['гора', 'вулкан'], ['черевик', 'чобіт'], ['лампа', 'ліхтар', 'свічка'],
];

/** Letters for this stage: the same as for the ladder (its words and its fallback). */
export const pictureLetters = ladderLetters;

function editDistance(a, b) {
  const x = [...a];
  const y = [...b];
  let row = [...y.keys(), y.length]; // the distances from an empty start of x: 0, 1, 2…
  x.forEach((ch, i) => {
    const next = [i + 1];
    y.forEach((other, j) => next.push(Math.min(row[j + 1] + 1, next[j] + 1, row[j] + (ch === other ? 0 : 1))));
    row = next;
  });
  return row[y.length];
}

/** Whether two words may be shown side by side: different pictures that cannot be taken for one another. */
export function picturesDiffer(a, b) {
  if (a.word === b.word || a.picture === b.picture) return false;
  return !PICTURE_CLASHES.some((group) => group.includes(a.word) && group.includes(b.word));
}

/**
 * How much a word looks like the target: the more it does, the more the child must really read to tell them apart
 * («кіт» and «кит», «рак» and «мак»). A letter away — 4, the same first letter — 2, the same length — 1.
 */
export function lookAlike(target, other) {
  let score = 0;
  if (editDistance(target, other) === 1) score += 4;
  if ([...target][0] === [...other][0]) score += 2;
  if ([...target].length === [...other].length) score += 1;
  return score;
}

/**
 * The pictures for one word: the word itself and PICTURE_OPTIONS - 1 others that look most like it (any word with
 * a picture: the child does not read them) — the closest one always, the rest among the next few — in a random order.
 */
export function pictureChoices(target, rnd = Math.random, pool = LADDER_WORDS) {
  const ranked = pool.filter((w) => picturesDiffer(target, w))
    .map((w) => ({ w, score: lookAlike(target.word, w.word), tie: rnd() }))
    .sort((a, b) => b.score - a.score || a.tie - b.tie);
  // the closest one is always there; the rest come from the next few, so the pictures change from time to time
  const picked = [target, ranked[0].w];
  const others = ranked.slice(1, 5).map((o) => o.w);
  while (picked.length < PICTURE_OPTIONS && others.length) {
    const w = others.splice(Math.floor(rnd() * others.length), 1)[0];
    if (picked.every((p) => picturesDiffer(p, w))) picked.push(w);
  }
  for (let i = picked.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [picked[i], picked[j]] = [picked[j], picked[i]];
  }
  return picked;
}

/** One round: PICTURE_ROUND_SIZE different words of the given letters, shorter first; avoid — the last word before. */
export function makePictureRound(letters, rnd = Math.random, avoid = null, pick = randomPick(rnd)) {
  const picked = pick(isOwnSource(letters) ? letters.pictures : readableWords(letters), PICTURE_ROUND_SIZE, avoid);
  return picked.sort((a, b) => [...a.word].length - [...b.word].length);
}

export const PICTURE_TASK = 'Прочитай слово сам і натисни на його картинку.';
export const PICTURE_TASK_SPEECH = 'Прочитай і знайди картинку.';
