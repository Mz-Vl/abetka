/**
 * «Вимова»: practice for the sounds a child finds hard to say, as a speech therapist sets it. Pure: the sounds and
 * what to say out of them; nothing here touches the page.
 *
 * The sounds that are most often hard (sigmatism — с, з, ц; the hushing ш, ж, ч, щ; р and л; the back к, г, х;
 * в, which is easily swallowed in a word; the voiced and voiceless pairs б–п, д–т) are grouped as a grown-up hears
 * about them from a therapist. The grown-up picks the child's own: every exercise of «Вимова» starts from them.
 */

/** The groups of sounds, as a therapist names them, and their sounds (small letters). */
export const SPEECH_GROUPS = [
  { id: 'whistling', name: 'Свистячі', sounds: ['с', 'з', 'ц'] },
  { id: 'hushing', name: 'Шиплячі', sounds: ['ш', 'ж', 'ч', 'щ'] },
  { id: 'sonorant', name: 'Р і Л', sounds: ['р', 'л'] },
  { id: 'back', name: 'Задньоязикові', sounds: ['к', 'г', 'х', 'ґ'] },
  { id: 'other', name: 'Губні та інші', sounds: ['в', 'ф', 'п', 'б', 'т', 'д', 'м', 'н'] },
];
export const SPEECH_SOUNDS = SPEECH_GROUPS.flatMap((g) => g.sounds);
/** A child new to «Вимова»: the sounds most often swallowed or mixed up in words, until the grown-up picks. */
export const DEFAULT_SPEECH_SOUNDS = ['в', 'л', 'ш', 'ж', 'ч', 'щ'];
/** At most this many sounds at once: practice goes better a few at a time. */
export const MAX_SPEECH_SOUNDS = 8;

/** The child's sounds from what is saved: known ones, in the order of the groups, no repeats; none — the defaults. */
export function cleanSpeechSounds(saved) {
  const list = Array.isArray(saved) ? saved.map((s) => String(s).toLowerCase()) : null;
  if (!list) return cleanSpeechSounds(DEFAULT_SPEECH_SOUNDS);
  return SPEECH_SOUNDS.filter((s) => list.includes(s)).slice(0, MAX_SPEECH_SOUNDS);
}

/** The vowels a sound is said with: the hard ones, as a therapist starts (а, о, у, и, е, і). */
export const MIRROR_VOWELS = ['а', 'о', 'у', 'и', 'е', 'і'];

/** «Туди й назад»: the ways a sound is practised in syllables. */
export const MIRROR_MODES = [
  { id: 'pairs', name: 'Пари', hint: 'ка → ак' },
  { id: 'chain', name: 'Ланцюжок', hint: 'ка-ко-ку → ак-ок-ук' },
  { id: 'between', name: 'Між голосними', hint: 'ака, око' },
];
export const MIRROR_MODE_IDS = MIRROR_MODES.map((m) => m.id);

/**
 * What to say in a round of «Туди й назад»: a list of items, each { there, back } — the same letters one way and the
 * other («ка» and «ак»; a chain: «ка-ко-ку-ки-ке-кі» and «ак-ок-ук-ик-ек-ік»). Between the vowels: «ака», «око»…
 * (there is no other way round: `back` is null). Syllables are small letters; a chain is its syllables joined by «-».
 */
export function mirrorRound(sound, mode = 'pairs') {
  const c = String(sound || '').toLowerCase();
  if (!SPEECH_SOUNDS.includes(c)) return [];
  if (mode === 'chain') {
    const half = (vs) => vs.map((v) => c + v).join('-');
    const backHalf = (vs) => vs.map((v) => v + c).join('-');
    const first = MIRROR_VOWELS.slice(0, 3);
    const second = MIRROR_VOWELS.slice(3);
    return [
      { there: half(first), back: backHalf(first) },
      { there: half(second), back: backHalf(second) },
      { there: half(MIRROR_VOWELS), back: backHalf(MIRROR_VOWELS) },
    ];
  }
  if (mode === 'between') {
    const same = MIRROR_VOWELS.slice(0, 4).map((v) => ({ there: v + c + v, back: null }));
    // then two vowels apart: the sound has to be held between them
    const mixed = [['а', 'о'], ['о', 'у'], ['у', 'а'], ['и', 'а']].map(([a, b]) => ({ there: a + c + b, back: null }));
    return [...same, ...mixed];
  }
  return MIRROR_VOWELS.map((v) => ({ there: c + v, back: v + c }));
}

/** How a syllable is told for the voice: a chain is said syllable by syllable («ка, ко, ку»). */
export const sayable = (text) => String(text).split('-').join(', ');

/** The end of a round, for the child: how many were said clean (as the grown-up marked them). */
export function mirrorRoundDone(clean, total) {
  if (!total) return 'Молодець!';
  if (!clean) return 'Молодець! Наступного разу — ще чистіше.';
  return `Молодець! Чисто: ${clean} з ${total} ⭐`;
}

/**
 * «Слово з кінця»: long words, split into syllables as they are said slowly. A child who swaps syllables
 * («пакітан» for «капітан») or drops sounds says the end first, then puts one syllable before it each time:
 * «тан» → «пі-тан» → «ка-пі-тан». The end is already said right, and only one new syllable is added at a time.
 */
export const BACKCHAIN_WORDS = [
  'ка-пі-тан', 'про-блем-ка', 'ве-ло-си-пед', 'ко-ро-ва', 'со-ло-вей', 'мо-ло-ко', 'ли-мо-над', 'ма-ши-на',
  'шо-ко-лад', 'шка-ра-лу-па', 'жи-ра-фа', 'пи-ро-жок', 'жу-ра-вель', 'че-ре-па-ха', 'ча-рів-ник', 'ли-сич-ка',
  'бі-лоч-ка', 'ла-сто-вич-ка', 'о-во-чі', 'ко-за-чок', 'я-щір-ка', 'ще-ня-та', 'цу-кер-ка', 'ку-ри-ця',
  'го-ро-бець', 'со-ба-ка', 'те-ле-фон', 'те-ле-ві-зор', 'ба-ра-бан', 'па-ву-тин-ка', 'ме-те-лик', 'ко-ло-бок',
  'до-ро-га', 'ма-ли-на', 'ка-пу-ста', 'по-ми-дор', 'ва-ре-ни-ки', 'зо-зу-ля', 'му-хо-мор', 'ба-на-ни',
  'ко-ши-чок', 'пі-шо-хід', 'по-ро-шок',
];
/** Words in a round. */
export const BACKCHAIN_ROUND = 5;
/** At most this many own words, and syllables in one. */
export const MAX_OWN_SPEECH_WORDS = 30;
export const MAX_SYLLABLES = 6;

const VOWEL_RE = /[аоуиеіяюєї]/g;
/** The syllables of a word written with «-» («ка-пі-тан» → ['ка', 'пі', 'тан']). */
export const syllablesOf = (word) => String(word).split('-');
/** The word as it is written («ка-пі-тан» → «капітан»). */
export const wordOf = (word) => String(word).split('-').join('');

const VOWELS = 'аоуиеіяюєї';
const SONORANTS = 'йрлмнв';
/**
 * Syllables of a word written without «-», as it is said slowly: a vowel ends a syllable; of the consonants between
 * two vowels one goes to the next syllable; of two or more, a first й, р, л, м, н, в stays with the syllable before
 * («цу-кер-ка», «про-блем-ка»), an obstruent before р or л goes on with it («про-бле-ма»), else the first stays
 * («ли-сич-ка»). ь and ’ stay with the letter before them.
 */
export function autoSyllables(word) {
  const w = String(word);
  const vowelAt = [...w].map((ch, i) => (VOWELS.includes(ch) ? i : -1)).filter((i) => i >= 0);
  if (vowelAt.length < 2) return w;
  const cuts = [];
  for (let k = 0; k < vowelAt.length - 1; k++) {
    const from = vowelAt[k] + 1;
    const to = vowelAt[k + 1];
    // the consonants between, ь and ’ joined to the one before
    const cons = [];
    for (let i = from; i < to; i++) {
      if ('ь’'.includes(w[i]) && cons.length) cons[cons.length - 1].end = i + 1;
      else cons.push({ start: i, end: i + 1, ch: w[i] });
    }
    let cut;
    if (cons.length <= 1) cut = from;
    else if (SONORANTS.includes(cons[0].ch)) cut = cons[0].end;
    else if (cons.length === 2 && 'рл'.includes(cons[1].ch)) cut = from;
    else cut = cons[0].end;
    cuts.push(cut);
  }
  let out = '';
  let last = 0;
  for (const c of cuts) { out += w.slice(last, c) + '-'; last = c; }
  return out + w.slice(last);
}

/**
 * An own word typed by the grown-up: small letters, split with «-» the way the child should say it («про-блем-ка») —
 * or split by the app when there is no «-» (autoSyllables). Each syllable has one vowel; 2…MAX_SYLLABLES syllables.
 * Null when it is not such a word.
 */
export function normalizeSpeechWord(raw) {
  let w = String(raw || '').trim().toLowerCase().replace(/[‐‑–—]/g, '-').replace(/[ʼ`']/g, '’').replace(/^-+|-+$/g, '');
  if (!/^[а-щьюяєіїґ’-]+$/.test(w) || w.includes('--')) return null;
  if (!w.includes('-')) w = autoSyllables(w);
  const syl = syllablesOf(w);
  if (syl.length < 2 || syl.length > MAX_SYLLABLES) return null;
  if (!syl.every((x) => (x.match(VOWEL_RE) || []).length === 1)) return null;
  return w;
}

/** The grown-up's words from a text (a comma, a space or a new line between them): good ones, no repeats. */
export function parseSpeechWords(text) {
  const out = [];
  for (const part of String(text || '').split(/[\s,;]+/)) {
    const w = normalizeSpeechWord(part);
    if (w && !out.includes(w)) out.push(w);
  }
  return out.slice(0, MAX_OWN_SPEECH_WORDS);
}

/** How many of the child's sounds a word has (each time it is in the word). */
export function soundScore(word, sounds) {
  return [...wordOf(word)].filter((ch) => sounds.includes(ch)).length;
}

/**
 * A round of «Слово з кінця»: BACKCHAIN_ROUND words, those with more of the child's sounds first (shuffled among the
 * equal), never the word the last round began with. Own words, when there are, instead of the bank.
 */
export function backchainRound(sounds, { own = [], rnd = Math.random, avoidFirst = null } = {}) {
  const shuffle = (list) => list.map((w) => ({ w, r: rnd() })).sort((a, b) => a.r - b.r).map((x) => x.w);
  let words;
  if (own.length) words = shuffle(own).slice(0, BACKCHAIN_ROUND);
  else {
    // the words with the most of the child's sounds; too few — filled up with others
    const scored = shuffle(BACKCHAIN_WORDS).map((w) => ({ w, s: soundScore(w, sounds) })).sort((a, b) => b.s - a.s);
    const withSounds = scored.filter((x) => x.s > 0).map((x) => x.w);
    const pool = withSounds.length >= BACKCHAIN_ROUND ? withSounds.slice(0, BACKCHAIN_ROUND * 2) : withSounds;
    const chosen = shuffle(pool).slice(0, BACKCHAIN_ROUND);
    const rest = scored.map((x) => x.w).filter((w) => !chosen.includes(w));
    words = shuffle([...chosen, ...rest.slice(0, BACKCHAIN_ROUND - chosen.length)]);
  }
  if (words.length > 1 && words[0] === avoidFirst) words.push(words.shift());
  return words;
}

/** The steps of a word from its end: «ка-пі-тан» → ['тан', 'пі-тан', 'ка-пі-тан']. */
export function backchainSteps(word) {
  const syl = syllablesOf(word);
  return syl.map((_, i) => syl.slice(syl.length - 1 - i).join('-'));
}

/** The syllables shuffled for «Склади по порядку»: never in the right order already (when they can be otherwise). */
export function shuffledSyllables(word, rnd = Math.random) {
  const syl = syllablesOf(word).map((s, i) => ({ s, i }));
  if (new Set(syl.map((x) => x.s)).size < 2) return syl;
  let out;
  do { out = syl.map((x) => ({ ...x, r: rnd() })).sort((a, b) => a.r - b.r).map(({ s, i }) => ({ s, i })); }
  while (out.every((x, k) => x.s === syl[k].s));
  return out;
}

/**
 * «Будуємо збіг»: consonants that come together («ст», «тр», «стр»), built step by step — apart with a pause
 * («с · та»), with the long sound held into the next («ссс-та»), together («ста»), along the vowels («ста-сто-сту-
 * сти»), then in words with the cluster at the start, in the middle and at the end («стіл», «місто», «міст»).
 * Each cluster: its letters and words that have them side by side.
 */
export const CLUSTERS = [
  { id: 'ст', words: ['стіл', 'стук', 'місто', 'капуста', 'міст', 'лист'] },
  { id: 'ск', words: ['скло', 'скеля', 'миска', 'ласка', 'писк'] },
  { id: 'сп', words: ['спорт', 'спина', 'спить'] },
  { id: 'сл', words: ['слон', 'слива', 'масло', 'весло'] },
  { id: 'см', words: ['сміх', 'смак', 'сметана'] },
  { id: 'сн', words: ['сніг', 'сніжинка', 'весна', 'сосна'] },
  { id: 'св', words: ['свиня', 'світло', 'свято'] },
  { id: 'стр', words: ['стріла', 'страус', 'сестра', 'острів'] },
  { id: 'скр', words: ['скриня', 'скрипка'] },
  { id: 'шк', words: ['школа', 'кішка', 'мишка', 'чашка'] },
  { id: 'шп', words: ['шпак', 'шпилька'] },
  { id: 'чк', words: ['ручка', 'качка', 'бочка'] },
  { id: 'зв', words: ['звір', 'звук', 'дзвоник'] },
  { id: 'тр', words: ['трава', 'трамвай', 'метро', 'вітрило'] },
  { id: 'кр', words: ['кран', 'крило', 'кріт', 'мокрий'] },
  { id: 'пр', words: ['прапор', 'праска', 'приз'] },
  { id: 'бр', words: ['брат', 'брова', 'зебра'] },
  { id: 'гр', words: ['гриб', 'груша', 'ігри', 'тигр'] },
  { id: 'др', words: ['дрова', 'друг', 'відро', 'кедр'] },
  { id: 'кл', words: ['клоун', 'ключ', 'клей'] },
  { id: 'пл', words: ['плащ', 'плита', 'плуг'] },
  { id: 'бл', words: ['блоха', 'яблуко', 'блакитний'] },
  { id: 'гл', words: ['глина', 'глобус', 'глечик'] },
];
export const CLUSTER_IDS = CLUSTERS.map((c) => c.id);
/** The sounds that can be held long («ссс», «ррр»); т, к, п, б, д, г, ч are short. */
export const LONG_SOUNDS = 'сзшжвфлмнрх';
/** The vowels a cluster is said with. */
export const CLUSTER_VOWELS = ['а', 'о', 'у', 'и'];

/**
 * The clusters to practise: those with the child's sounds first, in the order of the sounds (ш before л: шк, шп, then
 * сл…), then the rest; in the order above among equals.
 */
export function clustersFor(sounds) {
  const rank = (c) => Math.min(...[...c.id].map((ch) => (sounds.includes(ch) ? sounds.indexOf(ch) : Infinity)));
  return CLUSTERS.map((c, i) => ({ id: c.id, r: rank(c), i })).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.id);
}

/** Where the cluster is in a word: 'start', 'middle' or 'end'. */
export function clusterPlace(word, id) {
  const i = word.indexOf(id);
  if (i === 0) return 'start';
  return i + id.length === word.length ? 'end' : 'middle';
}

/**
 * The steps of a cluster, each { kind, text, …}:
 * - apart: { first: 'с', rest: 'та' } — «с · та», the consonants before the last apart from the syllable;
 * - stretch: { long: 'с', rest: 'та' or 'с' + 'та'… } — the long sound held: the first long one of the cluster
 *   («ст» — с, «тр» — р);
 * - together: «ста»; chain: «ста-сто-сту-сти»;
 * - word: each word, with where the cluster is in it.
 */
export function clusterSteps(id) {
  const c = CLUSTERS.find((x) => x.id === id);
  if (!c) return [];
  const syl = id + CLUSTER_VOWELS[0];
  const long = [...id].find((ch) => LONG_SOUNDS.includes(ch)) || id[0];
  const at = id.indexOf(long);
  return [
    { kind: 'apart', text: syl, first: id.slice(0, -1), rest: id.slice(-1) + CLUSTER_VOWELS[0] },
    { kind: 'stretch', text: syl, before: id.slice(0, at), long, after: syl.slice(at + 1) },
    { kind: 'together', text: syl },
    { kind: 'chain', text: CLUSTER_VOWELS.map((v) => id + v).join('-') },
    ...c.words.map((w) => ({ kind: 'word', text: w, place: clusterPlace(w, id) })),
  ];
}

/**
 * «Не губимо звук»: words with a sound at the start, in the middle and at the end — a child who drops в, л, ш, ж…
 * inside a word says it where it is easiest (the start) and then where it gets lost. Each word has the sound once,
 * so «Де живе звук?» has one answer. [start, middle, end] for each sound.
 */
export const SOUND_WORDS = {
  в: [['вода', 'вікно', 'вухо'], ['сова', 'корова', 'трава'], ['лев', 'рукав', 'плов']],
  л: [['лампа', 'ліс', 'лимон'], ['білка', 'молоко', 'сало'], ['стіл', 'пенал', 'футбол']],
  ш: [['шапка', 'шуба', 'шафа'], ['кішка', 'каша', 'мишка'], ['душ', 'ківш', 'малюш']],
  ж: [['жук', 'жаба', 'жираф'], ['ножиці', 'калюжа', 'ложка'], ['ніж', 'гараж', 'пляж']],
  ч: [['чай', 'чобіт', 'чоловік'], ['ручка', 'качка', 'очі'], ['м’яч', 'ключ', 'обруч']],
  щ: [['щука', 'щітка', 'щока'], ['ящик', 'ящірка', 'дощик'], ['дощ', 'борщ', 'плащ']],
  р: [['риба', 'рука', 'рот'], ['корова', 'гора', 'парта'], ['сир', 'комар', 'шар']],
  с: [['сонце', 'сік', 'сом'], ['оса', 'коса', 'лисиця'], ['ніс', 'ліс', 'колос']],
  з: [['зуби', 'зебра', 'зима'], ['коза', 'ваза', 'козак'], ['віз', 'гарбуз', 'мороз']],
  ц: [['цукор', 'цибуля', 'цирк'], ['вулиця', 'птиця', 'лисиця'], ['палець', 'горобець', 'олівець']],
  к: [['кіт', 'коза', 'кит'], ['рука', 'мука', 'сокира'], ['мак', 'жук', 'сік']],
  г: [['гора', 'гуси', 'гриб'], ['нога', 'дорога', 'книга'], ['сніг', 'луг', 'плуг']],
  х: [['хата', 'хліб', 'хвіст'], ['вухо', 'муха', 'горіхи'], ['горіх', 'дах', 'мох']],
  ґ: [['ґава', 'ґудзик', 'ґанок'], ['дзиґа', 'аґрус'], []],
  ф: [['фарба', 'футбол', 'фрукти'], ['шафа', 'кофта', 'жирафи'], ['шарф', 'жираф', 'граф']],
  п: [['пень', 'пиріг', 'пила'], ['лапа', 'лопата', 'капуста'], ['суп', 'сироп', 'кріп']],
  б: [['банан', 'білка', 'бочка'], ['риба', 'зуби', 'губи'], ['дуб', 'зуб', 'хліб']],
  т: [['тигр', 'танк', 'туфлі'], ['вата', 'лопата', 'хата'], ['кіт', 'рот', 'кит']],
  д: [['дім', 'дуб', 'дим'], ['вода', 'ягоди', 'будинок'], ['сад', 'лід', 'мед']],
  м: [['миска', 'молоко', 'мак'], ['рама', 'зима', 'лимон'], ['дім', 'сом', 'дим']],
  н: [['ніс', 'ніж', 'нога'], ['сонце', 'вікно', 'книга'], ['слон', 'сон', 'кран']],
};
export const SOUND_PLACES = ['start', 'middle', 'end'];
export const SOUND_PLACE_NAME = { start: 'на початку', middle: 'в середині', end: 'в кінці' };
/** The words of a round: two from each place. */
export const SOUND_PER_PLACE = 2;
/** «Не губимо звук»: say the words / hear where the sound is. */
export const SOUND_MODES = [
  { id: 'say', name: 'Скажи слово' },
  { id: 'where', name: 'Де живе звук?' },
];
export const SOUND_MODE_IDS = SOUND_MODES.map((m) => m.id);

/** Where a letter is in a word: 'start', 'middle' or 'end' (a final ь or ’ does not count). */
export function soundPlace(word, sound) {
  const w = String(word).replace(/[ь’]+$/, '');
  const i = w.indexOf(sound);
  if (i < 0) return null;
  if (i === 0) return 'start';
  return i === w.length - 1 ? 'end' : 'middle';
}

/**
 * A round for a sound: SOUND_PER_PLACE words from each place, each { word, place }. «Скажи слово»: the start first,
 * then the middle, then the end (the easy place first); «Де живе звук?»: shuffled. Empty for a sound with no words.
 */
export function soundRound(sound, mode = 'say', rnd = Math.random) {
  const lists = SOUND_WORDS[sound];
  if (!lists) return [];
  const shuffle = (list) => list.map((x) => ({ x, r: rnd() })).sort((a, b) => a.r - b.r).map((y) => y.x);
  const picked = SOUND_PLACES.flatMap((place, i) => shuffle(lists[i]).slice(0, SOUND_PER_PLACE).map((word) => ({ word, place })));
  return mode === 'where' ? shuffle(picked) : picked;
}
