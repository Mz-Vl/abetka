import { NUSH_LETTER_GROUPS } from './alphabet.js';

/**
 * Чистомовки: short rhymes that train one sound — a chant of syllables and a line that rhymes with it
 * («Ма-ма-ма — в нас іде зима.»). The voice says a line, the child says it after it; then the whole rhyme.
 * Five rhymes or more for each letter, so there is something new to say. Our own texts. Pure helpers — easy to
 * unit test.
 */
export const TONGUE_TWISTERS = [
  { letter: 'М', rhymes: [
    { picture: '❄️', lines: ['Ма-ма-ма — в нас іде зима.', 'Му-му-му — молочка кому?', 'Ми-ми-ми — руки миємо ми.'] },
    { picture: '🏠', lines: ['Мо-мо-мо — ми в садок ідемо.', 'Ме-ме-ме — мама нас обійме.'] },
    { picture: '🍯', lines: ['Ам-ам-ам — мед я з’їм сам.', 'Ум-ум-ум — у лісі шум.'] },
    { picture: '🐭', lines: ['Ма-ма-ма — кішки вдома нема.', 'Ми-ми-ми — мишки під дверми.'] },
    { picture: '🍦', lines: ['Мо-мо-мо — ми морозиво їмо.', 'Ма-ма-ма — я малюю сама.'] },
  ] },
  { letter: 'Н', rhymes: [
    { picture: '☀️', lines: ['На-на-на — ось і новина!', 'Но-но-но — подивись у вікно.', 'Ні-ні-ні — сонце у вікні.'] },
    { picture: '🌙', lines: ['На-на-на — надворі тишина.', 'Ні-ні-ні — зорі в вишині.', 'Ну-ну-ну — я вже засну.'] },
    { picture: '🐘', lines: ['Он-он-он — ходить сірий слон.', 'Ан-ан-ан — сів на наш диван.'] },
    { picture: '🌞', lines: ['Не-не-не — сонечко ясне.', 'Но-но-но — біле полотно.'] },
    { picture: '🐴', lines: ['Ні-ні-ні — їду на коні.', 'На-на-на — в полі вже весна.'] },
  ] },
  { letter: 'Л', rhymes: [
    { picture: '🐦', lines: ['Ла-ла-ла — ластівка мала.', 'Ло-ло-ло — сонечко зійшло.', 'Лі-лі-лі — липи у селі.'] },
    { picture: '🌲', lines: ['Ли-ли-ли — ми до лісу йшли.', 'Ла-ла-ла — там ялинка росла.', 'Лі-лі-лі — шишки на землі.'] },
    { picture: '🦊', lines: ['Ло-ло-ло — лис біжить у село.', 'Лу-лу-лу — лис сховався в імлу.'] },
    { picture: '🪶', lines: ['Ля-ля-ля — лелека летить із поля.', 'Ле-ле-ле — в неї гніздечко мале.'] },
    { picture: '⚽', lines: ['Ал-ал-ал — ми ідемо на бал.', 'Ол-ол-ол — забиваю я гол.'] },
  ] },
  { letter: 'С', rhymes: [
    { picture: '🌿', lines: ['Са-са-са — на траві роса.', 'Со-со-со — котиться колесо.', 'Си-си-си — сала принеси.'] },
    { picture: '🍂', lines: ['Се-се-се — вітер листя несе.', 'Са-са-са — в небі летить оса.'] },
    { picture: '🍑', lines: ['Ас-ас-ас — сонце світить для нас.', 'Ос-ос-ос — у саду абрикос.'] },
    { picture: '🥾', lines: ['Сі-сі-сі — ми гуляли в лісі.', 'Си-си-си — чуємо пташок голоси.'] },
    { picture: '✨', lines: ['Ес-ес-ес — повно в казці чудес.', 'Іс-іс-іс — ось зелений ліс.'] },
  ] },
  { letter: 'К', rhymes: [
    { picture: '🥛', lines: ['Ка-ка-ка — вже біжить ріка.', 'Ко-ко-ко — п’ємо молоко.', 'Ку-ку-ку — зозуля на суку.'] },
    { picture: '🐱', lines: ['Ка-ка-ка — в кота лапка м’яка.', 'Ки-ки-ки — він катає клубки.'] },
    { picture: '🌺', lines: ['Ак-ак-ак — в полі квітне мак.', 'Ук-ук-ук — чути: стук-стук-стук.'] },
    { picture: '🍪', lines: ['Ок-ок-ок — ось смачний пиріжок.', 'Ік-ік-ік — швидко біжить потік.'] },
    { picture: '🚂', lines: ['Ко-ко-ко — потяг їде далеко.', 'Ка-ка-ка — дорога ще далека.'] },
  ] },
  { letter: 'П', rhymes: [
    { picture: '🌾', lines: ['Па-па-па — кури біля снопа.', 'Пу-пу-пу — ми зварили крупу.'] },
    { picture: '🥧', lines: ['Пи-пи-пи — пиріжечки ліпи.', 'Пу-пу-пу — їх складаю в купу.'] },
    { picture: '🐈', lines: ['Оп-оп-оп — ми стрибаємо: гоп!', 'Ап-ап-ап — кіт лапою: цап!'] },
    { picture: '🪿', lines: ['Па-па-па — в гусака червона лапа.', 'Пі-пі-пі — гуси пасуться в степі.'] },
    { picture: '🍲', lines: ['Уп-уп-уп — в нас на кухні суп.', 'Іп-іп-іп — в полі жовтий сніп.'] },
  ] },
  { letter: 'Р', rhymes: [
    { picture: '🎒', lines: ['Ра-ра-ра — нам до школи вже пора.', 'Ро-ро-ро — у Петра відро.', 'Ри-ри-ри — сонце з-за гори.'] },
    { picture: '🪶', lines: ['Ро-ро-ро — у пташки перо.', 'Ру-ру-ру — ми гуляєм по двору.'] },
    { picture: '🎵', lines: ['Ар-ар-ар — ось летить комар.', 'Ор-ор-ор — співає дитячий хор.'] },
    { picture: '🌈', lines: ['Ри-ри-ри — веселки кольори.', 'Ра-ра-ра — починається гра.'] },
    { picture: '🐾', lines: ['Ур-ур-ур — кіт муркоче: мур-мур.', 'Ір-ір-ір — сховався в нірку звір.'] },
  ] },
  { letter: 'Т', rhymes: [
    { picture: '🌷', lines: ['Та-та-та — ось хатина золота.', 'То-то-то — одягни пальто.', 'Ти-ти-ти — квіти треба полити.'] },
    { picture: '👵', lines: ['Ти-ти-ти — до бабусі нам іти.', 'Те-те-те — сонечко золоте.'] },
    { picture: '🥬', lines: ['Ат-ат-ат — у садку росте салат.', 'Ут-ут-ут — і горошок тут.'] },
    { picture: '🐤', lines: ['Ті-ті-ті — в нас курчатка золоті.', 'Ту-ту-ту — бачать квітку золоту.'] },
    { picture: '🍬', lines: ['Ет-ет-ет — ось цукерок пакет.', 'Іт-іт-іт — ось смачний бісквіт.'] },
  ] },
  { letter: 'В', rhymes: [
    { picture: '🌱', lines: ['Ва-ва-ва — зеленіє вже трава.', 'Ву-ву-ву — я в садочку живу.', 'Ві-ві-ві — квіти на траві.'] },
    { picture: '🦉', lines: ['Ва-ва-ва — в лісі ухає сова.', 'Ве-ве-ве — там і вовк живе.'] },
    { picture: '🍓', lines: ['Ві-ві-ві — суниці в діброві.', 'Ву-ву-ву — я їх нарву.'] },
    { picture: '🐶', lines: ['Ав-ав-ав — песик гавкає: гав!', 'Ів-ів-ів — і під лавку сів.'] },
    { picture: '🎵', lines: ['Ву-ву-ву — я пісню співаю нову.', 'Ва-ва-ва — рідна мова жива.'] },
  ] },
  { letter: 'Д', rhymes: [
    { picture: '💧', lines: ['Да-да-да — в річці холодна вода.', 'Ду-ду-ду — я по ягоди іду.', 'Ді-ді-ді — пташечки в гнізді.'] },
    { picture: '👴', lines: ['Да-да-да — в діда сива борода.', 'Ду-ду-ду — дід працює в саду.'] },
    { picture: '🦆', lines: ['Ді-ді-ді — качки на воді.', 'Де-де-де — каченя за ними йде.'] },
    { picture: '🐻', lines: ['Ед-ед-ед — ведмедик любить мед.', 'Ід-ід-ід — він іде на обід.'] },
    { picture: '🍇', lines: ['Ад-ад-ад — у садку виноград.', 'Ди-ди-ди — ми підемо туди.'] },
  ] },
  { letter: 'З', rhymes: [
    { picture: '🐐', lines: ['За-за-за — в лузі паслася коза.', 'Зу-зу-зу — ми побачили козу.', 'Зі-зі-зі — ми катались на возі.'] },
    { picture: '🛷', lines: ['Зи-зи-зи — ти санчата вези.', 'Зу-зу-зу — з гірки їдемо донизу.'] },
    { picture: '🎃', lines: ['Уз-уз-уз — на баштані гарбуз.', 'Із-із-із — їде в полі віз.'] },
    { picture: '🐰', lines: ['Зі-зі-зі — зайчик у лозі.', 'Зу-зу-зу — він гризе лозу.'] },
    { picture: '⛸️', lines: ['Оз-оз-оз — у дворі мороз.', 'Аз-аз-аз — покатаймося ще раз!'] },
  ] },
  { letter: 'Б', rhymes: [
    { picture: '🍄', lines: ['Ба-ба-ба — біля хати є верба.', 'Бу-бу-бу — ми побачили трубу.', 'Би-би-би — у лісі є гриби.'] },
    { picture: '🎶', lines: ['Бі-бі-бі — пісню я співаю тобі.', 'Бе-бе-бе — небо голубе.'] },
    { picture: '🐿️', lines: ['Бу-бу-бу — білка спить в дубу.', 'Бі-бі-бі — горішки несе собі.'] },
    { picture: '🍞', lines: ['Іб-іб-іб — ось пахучий хліб.', 'Уб-уб-уб — ось міцний дуб.'] },
    { picture: '🐸', lines: ['Ба-ба-ба — у ставку сидить жаба.', 'Бе-бе-бе — кличе жабка тебе.'] },
  ] },
  { letter: 'Г', rhymes: [
    { picture: '🥟', lines: ['Га-га-га — мама в нас дорога.', 'Гу-гу-гу — гуси на лугу.', 'Ги-ги-ги — ми ліпили пироги.'] },
    { picture: '🏃', lines: ['Го-го-го — не боїмося нічого.', 'Гу-гу-гу — бігаю я на снігу.'] },
    { picture: '⛄', lines: ['Іг-іг-іг — випав білий сніг.', 'Уг-уг-уг — спить у полі плуг.'] },
    { picture: '🪿', lines: ['Ги-ги-ги — гуси вийшли на береги.', 'Го-го-го — гуска кличе малюка свого.'] },
    { picture: '🌈', lines: ['Ги-ги-ги — в небі райдужні дуги.', 'Го-го-го — кольорів багато, ого!'] },
  ] },
  { letter: 'Ч', rhymes: [
    { picture: '🕯️', lines: ['Ча-ча-ча — в нас горить свіча.', 'Чу-чу-чу — я до мами полечу.', 'Чі-чі-чі — ми пекли калачі.'] },
    { picture: '🐞', lines: ['Чу-чу-чу — сонечко я лоскочу.', 'Чи-чи-чи — ти літати навчи.'] },
    { picture: '🌃', lines: ['Іч-іч-іч — настає тиха ніч.', 'Чі-чі-чі — зорі світять уночі.'] },
    { picture: '🏀', lines: ['Яч-яч-яч — котиться м’яч.', 'Ча-ча-ча — ловимо м’яча.'] },
    { picture: '🍵', lines: ['Чу-чу-чу — я чаю хочу.', 'Ча-ча-ча — чай і шматок калача.'] },
  ] },
  { letter: 'Ж', rhymes: [
    { picture: '🐝', lines: ['Жу-жу-жу — я до тебе підбіжу.', 'Жи-жи-жи — ти мені вірш розкажи.'] },
    { picture: '🦔', lines: ['Жу-жу-жу — я їжачка покажу.', 'Жи-жи-жи — їжачку, не біжи!'] },
    { picture: '🪲', lines: ['Жу-жу-жу — я жука не ображу.', 'Жи-жи-жи — жуче, ти лети, кружи!'] },
    { picture: '🚗', lines: ['Аж-аж-аж — тато має гараж.', 'Іж-іж-іж — ну ж бо, швидше біж!'] },
    { picture: '👭', lines: ['Же-же-же — сонце світить вже.', 'Жу-жу-жу — я з подружкою дружу.'] },
  ] },
  { letter: 'Ш', rhymes: [
    { picture: '✉️', lines: ['Ша-ша-ша — радіє вся душа.', 'Шу-шу-шу — я листа тобі пишу.'] },
    { picture: '🥣', lines: ['Ша-ша-ша — ось смачна каша.', 'Ші-ші-ші — каша у ковші.'] },
    { picture: '✏️', lines: ['Аш-аш-аш — ось новий олівець наш.', 'Ши-ши-ши — гарно букви напиши.'] },
    { picture: '🌲', lines: ['Шу-шу-шу — шишку я знайшу.', 'Ша-ша-ша — шишка хороша.'] },
    { picture: '🚿', lines: ['Уш-уш-уш — я приймаю душ.', 'Ші-ші-ші — чисто стало на душі.'] },
  ] },
  { letter: 'Щ', rhymes: [
    { picture: '☔', lines: ['Щу-щу-щу — не боюся я дощу.', 'Щі-щі-щі — в дощик ходимо в плащі.'] },
    { picture: '🐟', lines: ['Щу-щу-щу — щуку я в ставок пущу.', 'Ща-ща-ща — щука не боїться ляща.'] },
    { picture: '🌧️', lines: ['Ощ-ощ-ощ — за вікном іде дощ.', 'Ущ-ущ-ущ — під вікном зелений кущ.'] },
    { picture: '🧥', lines: ['Ащ-ащ-ащ — ось мій новий плащ.', 'Ющ-ющ-ющ — по стіні в’ється плющ.'] },
    { picture: '🌤️', lines: ['Ще-ще-ще — сонечко вийде ще.', 'Щі-щі-щі — заховались ми в кущі.'] },
  ] },
  { letter: 'Ц', rhymes: [
    { picture: '🐑', lines: ['Ця-ця-ця — ось маленька вівця.', 'Ці-ці-ці — гриби у нас в руці.'] },
    { picture: '🥚', lines: ['Це-це-це — курка знесла яйце.', 'Ця-ця-ця — у кошику два яйця.'] },
    { picture: '🐦', lines: ['Ець-ець-ець — на гілці горобець.', 'Ця-ця-ця — в нього пісня без кінця.'] },
    { picture: '🥒', lines: ['Ець-ець-ець — на грядці огірець.', 'Ці-ці-ці — огірки у торбинці.'] },
    { picture: '🌞', lines: ['Це-це-це — сонце світить нам в лице.', 'Ці-ці-ці — синичка на гілці.'] },
  ] },
];

/** The letters with rhymes, in the order they are learned (NUSH); the letters without one are left out. */
const NUSH_ORDER = NUSH_LETTER_GROUPS.flatMap((g) => g.letters);
export const TWISTER_LETTERS = TONGUE_TWISTERS.map((g) => g.letter)
  .sort((a, b) => NUSH_ORDER.indexOf(a) - NUSH_ORDER.indexOf(b));

/**
 * All the rhymes one after another — the letters in NUSH order, each letter's rhymes in their own order:
 * { id: "М3", letter: "М", n: 3, count: 5, picture, lines }.
 */
export const TWISTERS = TWISTER_LETTERS.flatMap((letter) => {
  const { rhymes } = TONGUE_TWISTERS.find((g) => g.letter === letter);
  return rhymes.map((r, i) => ({ id: `${letter}${i + 1}`, letter, n: i + 1, count: rhymes.length, ...r }));
});

/** The rhymes of a letter (any case), in order; [] for a letter without them. */
export const rhymesOf = (letter) => TWISTERS.filter((t) => t.letter === String(letter || '').toUpperCase());

/** A rhyme by its id («М3», any case), or the first rhyme of a letter («м»); null when there is none. */
export function twisterOf(key) {
  const k = String(key || '').toUpperCase();
  return TWISTERS.find((t) => t.id === k) ?? rhymesOf(k)[0] ?? null;
}

/** The rhyme of a letter to open: the first one not done yet, or the first one when all are done. */
export function openRhymeOf(letter, isDone = () => false) {
  const all = rhymesOf(letter);
  return all.find((t) => !isDone(t.id)) ?? all[0] ?? null;
}

/**
 * What the voice says: the chant of syllables said one by one («Ма, ма, ма — в нас іде зима.»), the rest as it is
 * (so «з-за» stays one word).
 */
export function lineSpeech(line) {
  return line.replace(/^[^\s—]+/, (chant) => chant.split('-').join(', '));
}

/** The whole rhyme, line after line. */
export const wholeSpeech = (t) => t.lines.map(lineSpeech).join(' ');

/**
 * A line in parts, the letter marked: [{ text, mark }] — «Ма-ма-ма — в нас іде зима.» with «м» → the «М» and «м»
 * parts marked, so the child sees the sound the rhyme is about.
 */
export function markLetter(line, letter) {
  const up = letter.toUpperCase(), low = letter.toLowerCase();
  const parts = [];
  for (const ch of line) {
    const mark = ch === up || ch === low;
    const last = parts[parts.length - 1];
    if (last && last.mark === mark) last.text += ch;
    else parts.push({ text: ch, mark });
  }
  return parts;
}

/**
 * The next rhyme to do: after the one with `id`, the first one not done yet — the rest of the same letter first (round
 * the letter again), then the letters after it (round again); null when all are done.
 */
export function nextTwister(id, isDone = () => false) {
  const i = TWISTERS.findIndex((t) => t.id === id);
  const after = TWISTERS.map((_, k) => TWISTERS[(i + 1 + k + TWISTERS.length) % TWISTERS.length]);
  const letter = TWISTERS[i]?.letter;
  const order = [...after.filter((t) => t.letter === letter), ...after.filter((t) => t.letter !== letter)];
  return order.find((t) => !isDone(t.id)) ?? null;
}
