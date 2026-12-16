import { NUSH_LETTER_GROUPS } from './alphabet.js';

/**
 * Чистомовки: short rhymes that train one sound — a chant of syllables and a line that rhymes with it
 * («Ма-ма-ма — в нас іде зима.»). The voice says a line, the child says it after it; then the whole rhyme.
 * Our own texts. Pure helpers — easy to unit test.
 */
export const TONGUE_TWISTERS = [
  { letter: 'М', picture: '❄️', lines: ['Ма-ма-ма — в нас іде зима.', 'Му-му-му — молочка кому?', 'Ми-ми-ми — руки миємо ми.'] },
  { letter: 'Н', picture: '☀️', lines: ['На-на-на — ось і новина!', 'Но-но-но — подивись у вікно.', 'Ні-ні-ні — сонце у вікні.'] },
  { letter: 'Л', picture: '🐦', lines: ['Ла-ла-ла — ластівка мала.', 'Ло-ло-ло — сонечко зійшло.', 'Лі-лі-лі — липи у селі.'] },
  { letter: 'С', picture: '🌿', lines: ['Са-са-са — на траві роса.', 'Со-со-со — котиться колесо.', 'Си-си-си — сала принеси.'] },
  { letter: 'К', picture: '🥛', lines: ['Ка-ка-ка — вже біжить ріка.', 'Ко-ко-ко — п’ємо молоко.', 'Ку-ку-ку — зозуля на суку.'] },
  { letter: 'П', picture: '🌾', lines: ['Па-па-па — кури біля снопа.', 'Пу-пу-пу — ми зварили крупу.'] },
  { letter: 'Р', picture: '🎒', lines: ['Ра-ра-ра — нам до школи вже пора.', 'Ро-ро-ро — у Петра відро.', 'Ри-ри-ри — сонце з-за гори.'] },
  { letter: 'Т', picture: '🌷', lines: ['Та-та-та — ось хатина золота.', 'То-то-то — одягни пальто.', 'Ти-ти-ти — квіти треба полити.'] },
  { letter: 'В', picture: '🌱', lines: ['Ва-ва-ва — зеленіє вже трава.', 'Ву-ву-ву — я в садочку живу.', 'Ві-ві-ві — квіти на траві.'] },
  { letter: 'Д', picture: '💧', lines: ['Да-да-да — в річці холодна вода.', 'Ду-ду-ду — я по ягоди іду.', 'Ді-ді-ді — пташечки в гнізді.'] },
  { letter: 'З', picture: '🐐', lines: ['За-за-за — в лузі паслася коза.', 'Зу-зу-зу — ми побачили козу.', 'Зі-зі-зі — ми катались на возі.'] },
  { letter: 'Б', picture: '🍄', lines: ['Ба-ба-ба — біля хати є верба.', 'Бу-бу-бу — ми побачили трубу.', 'Би-би-би — у лісі є гриби.'] },
  { letter: 'Г', picture: '🥟', lines: ['Га-га-га — мама в нас дорога.', 'Гу-гу-гу — гуси на лугу.', 'Ги-ги-ги — ми ліпили пироги.'] },
  { letter: 'Ч', picture: '🕯️', lines: ['Ча-ча-ча — в нас горить свіча.', 'Чу-чу-чу — я до мами полечу.', 'Чі-чі-чі — ми пекли калачі.'] },
  { letter: 'Ж', picture: '🐝', lines: ['Жу-жу-жу — я до тебе підбіжу.', 'Жи-жи-жи — ти мені вірш розкажи.'] },
  { letter: 'Ш', picture: '✉️', lines: ['Ша-ша-ша — радіє вся душа.', 'Шу-шу-шу — я листа тобі пишу.'] },
  { letter: 'Щ', picture: '☔', lines: ['Щу-щу-щу — не боюся я дощу.', 'Щі-щі-щі — в дощик ходимо в плащі.'] },
  { letter: 'Ц', picture: '🐑', lines: ['Ця-ця-ця — ось маленька вівця.', 'Ці-ці-ці — гриби у нас в руці.'] },
];

/** The rhymes in the order the letters are learned (NUSH); the letters without one are left out. */
const NUSH_ORDER = NUSH_LETTER_GROUPS.flatMap((g) => g.letters);
export const TWISTERS = [...TONGUE_TWISTERS].sort((a, b) => NUSH_ORDER.indexOf(a.letter) - NUSH_ORDER.indexOf(b.letter));

/** The rhyme of a letter (any case), or null. */
export const twisterOf = (letter) => TWISTERS.find((t) => t.letter === String(letter || '').toUpperCase()) ?? null;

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

/** The next rhyme to do: after `letter`, the first one not done yet (in order, round again); null when all are done. */
export function nextTwister(letter, isDone = () => false) {
  const i = TWISTERS.findIndex((t) => t.letter === letter);
  for (let k = 1; k <= TWISTERS.length; k++) {
    const t = TWISTERS[(i + k + TWISTERS.length) % TWISTERS.length];
    if (!isDone(t.letter)) return t;
  }
  return null;
}
