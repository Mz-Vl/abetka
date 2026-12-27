import { joinUk } from '../data/parent-stats.js';
import { timeText } from '../data/schulte.js';
import { numberUk, pluralUk } from '../utils/plural.js';

/**
 * «Успіхи дитини» (#/stats): draws parentStats() — tips first, then the numbers by section. letterChip(ch) makes a
 * letter chip (with its status and count, as on the home screen) that opens the letter.
 */
export function renderParentStats(root, stats, { letterChip }) {
  root.innerHTML = '';
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const section = (title, id) => {
    const s = el('section', 'stats-section');
    s.setAttribute('aria-labelledby', id);
    const h = el('h2', 'stats-title', title);
    h.id = id;
    s.append(h);
    root.append(s);
    return s;
  };
  // A row's value: text to show; null — the exercise is not tried yet (named once, under the list, not a row of «—»);
  // false — nothing to tell (no letter mixed up, no record yet), the row is left out. A section with nothing to show
  // is not drawn at all; its name goes to «Ще не пробували» at the end of the page.
  const untriedSections = [];
  const list = (s, rows) => {
    const shown = rows.filter(([, value]) => value);
    const untried = rows.filter(([, value]) => value === null).map(([name]) => name);
    if (!shown.length) {
      untriedSections.push(s.querySelector('.stats-title').textContent);
      s.remove();
      return;
    }
    const dl = el('dl', 'stat-list stats-list');
    for (const [name, value] of shown) {
      const row = el('div');
      row.append(el('dt', '', name), el('dd', '', value));
      dl.append(row);
    }
    s.append(dl);
    if (untried.length) s.append(el('p', 'stats-note stats-untried', `Ще не пробували: ${untried.join(', ')}.`));
  };
  const n = (x, forms) => `${numberUk(x)} ${pluralUk(x, forms)}`;
  /** A count: null (not tried) while it is 0. */
  const tried = (x, forms) => (x ? n(x, forms) : null);
  /** A count that is only worth a row once it is there (a round finished, a letter found). */
  const some = (x, forms) => (x ? n(x, forms) : false);

  if (stats.empty) {
    const p = el('p', 'stats-empty', 'Поки що немає даних: дитина ще не пройшла жодної вправи. ');
    const a = el('a', '', 'Почати з першої літери');
    a.href = '#/';
    p.append(a);
    root.append(p);
    return;
  }

  // the most useful first: what to do next
  const tips = section('Що варто зробити', 'stats-tips-title');
  const ul = el('ul', 'stats-tips');
  for (const t of stats.tips) ul.append(el('li', '', t));
  tips.append(ul);

  // the big numbers
  const tiles = el('div', 'stats-tiles');
  const tile = (value, label) => {
    const t = el('div', 'stats-tile');
    t.append(el('b', 'stats-num', value), el('span', 'stats-label', label));
    tiles.append(t);
  };
  tile(`${stats.done.length}/${stats.letters.length}`, 'літер вивчено');
  tile(String(stats.reading.syllables), pluralUk(stats.reading.syllables, ['склад прочитано', 'склади прочитано', 'складів прочитано']));
  tile(String(stats.reading.words), pluralUk(stats.reading.words, ['слово прочитано', 'слова прочитано', 'слів прочитано']));
  const solved = stats.math.tasks.reduce((sum, t) => sum + t.solved, 0);
  tile(String(solved), pluralUk(solved, ['задача з математики', 'задачі з математики', 'задач з математики']));
  tips.after(tiles);

  const letters = section('Літери', 'stats-letters-title');
  letters.append(el('p', 'stats-note', `Вивчено ${stats.done.length}, почато ${stats.partial.length}. ✓ — пройдено, крапка — почато; число внизу — скільки разів написали обидві форми.`));
  const grid = el('div', 'letter-chips-row stats-letters');
  for (const { letter } of stats.letters) grid.append(letterChip(letter));
  letters.append(grid);

  const reading = section('Читання', 'stats-reading-title');
  list(reading, [
    ['Склади', tried(stats.reading.syllables, ['склад', 'склади', 'складів'])],
    ['Слова', tried(stats.reading.words, ['слово', 'слова', 'слів'])],
    ['Речення', tried(stats.reading.sentences, ['речення', 'речення', 'речень'])],
    ['Чистомовки', stats.tongue.done ? `${stats.tongue.done} з ${stats.tongue.total}` : null],
  ]);

  if (stats.selfCheck.length) {
    const self = section('Як дитина оцінює себе', 'stats-self-title');
    self.append(el('p', 'stats-note', 'Після кожного раунду читання дитина сама відповідає, як їй було: 😊 — «Легко», 💪 — «Ще тренуюся».'));
    list(self, stats.selfCheck.map((e) => [e.name, `😊 ${e.easy} · 💪 ${e.practice}`]));
  }

  const script = section('Писані літери', 'stats-script-title');
  const scriptTried = stats.script.found || stats.script.rounds || stats.script.hard.length;
  list(script, scriptTried ? [
    ['Знайдено з першої спроби', n(stats.script.found, ['раз', 'рази', 'разів'])],
    ['Усі 33 літери пройдено', some(stats.script.rounds, ['раз', 'рази', 'разів'])],
    ['Плутає', stats.script.hard.length && joinUk(stats.script.hard)],
  ] : []);

  const write = section('Письмо', 'stats-write-title');
  const w = stats.write;
  const writeTried = w.tried || w.written || w.rounds || w.hard.length || w.mirrored.length;
  list(write, writeTried ? [
    ['Написано з першої спроби', w.triedLetters ? n(w.written, ['раз', 'рази', 'разів']) : null],
    ['Склади з першої спроби', w.triedSyllables ? n(w.syllables, ['склад', 'склади', 'складів']) : null],
    ['Слова з першої спроби', w.triedWords ? n(w.words, ['слово', 'слова', 'слів']) : null],
    ['Усі літери пройдено', some(w.rounds, ['раз', 'рази', 'разів'])],
    ['Важко написати', w.hard.length && joinUk(w.hard)],
    ['Пише дзеркально', w.mirrored.length && joinUk(w.mirrored)],
  ] : []);

  if (stats.similar.pairs.length || stats.similar.noticed.length) {
    const similar = section('Схожі літери', 'stats-similar-title');
    similar.append(el('p', 'stats-note', '⚠️ — пара ще плутається; «В інших вправах» — літери, які дитина взяла одну за одну в «Писаних літерах» чи «Письмі».'));
    list(similar, [
      ...stats.similar.pairs.map((e) => [e.label, `правильно ${e.right} · помилок ${e.wrong} · ${n(e.rounds, ['раунд', 'раунди', 'раундів'])}${e.hard ? ' ⚠️' : ''}`]),
      ['В інших вправах', stats.similar.noticed.length && stats.similar.noticed.map((e) => `${e.label} (${e.count})`).join(', ')],
    ]);
  }

  if (stats.speech.on) {
    const speech = section('Вимова', 'stats-speech-title');
    speech.append(el('p', 'stats-note', '✓ — сказав чисто, ✗ — «Ще раз» (позначає дорослий; застосунок дитину не чує). ⚠️ — поки важко.'));
    const marks = (items) => items.slice(0, 8).map((i) => `${i.label} ✓${i.clean} ✗${i.again}${i.hard ? ' ⚠️' : ''}`).join(' · ');
    list(speech, [
      ['Звуки дитини', stats.speech.sounds.length ? stats.speech.sounds.join(', ') : false],
      ...stats.speech.exercises.map((e) => [e.name, e.items.length ? marks(e.items) : null]),
    ]);
  }

  const math = section('Математика', 'stats-math-title');
  list(math, [
    ['Цифри написано', stats.math.digits ? `${stats.math.digits} з 10` : null],
    ['Числовий промінь', tried(stats.math.line, ['приклад', 'приклади', 'прикладів'])],
    ...stats.math.tasks.map((t) => [t.name, t.solved
      ? `розв’язано ${t.solved} · з першої спроби ${t.firstTryPct} % · підряд без помилок ${t.best}`
      : null]),
    ...stats.math.schulte.map((s) => [`Таблиця Шульте ${s.label}`, `${n(s.done, ['раз', 'рази', 'разів'])} · найкраще ${timeText(s.best)}`]),
  ]);

  if (untriedSections.length) {
    const rest = section('Ще не пробували', 'stats-untried-title');
    rest.append(el('p', 'stats-note', `${untriedSections.join(', ')} — коли дитина спробує, тут з’являться її успіхи.`));
  }
}
