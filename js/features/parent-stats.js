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
  const list = (rows) => {
    const dl = el('dl', 'stat-list stats-list');
    for (const [name, value] of rows) {
      const row = el('div');
      row.append(el('dt', '', name), el('dd', '', value));
      dl.append(row);
    }
    return dl;
  };
  const n = (x, forms) => `${numberUk(x)} ${pluralUk(x, forms)}`;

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
  reading.append(list([
    ['Склади', n(stats.reading.syllables, ['склад', 'склади', 'складів'])],
    ['Слова', n(stats.reading.words, ['слово', 'слова', 'слів'])],
    ['Речення', n(stats.reading.sentences, ['речення', 'речення', 'речень'])],
    ['Чистомовки', `${stats.tongue.done} з ${stats.tongue.total}`],
  ]));

  if (stats.selfCheck.length) {
    const self = section('Як дитина оцінює себе', 'stats-self-title');
    self.append(el('p', 'stats-note', 'Після кожного раунду читання дитина сама відповідає, як їй було: 😊 — «Легко», 💪 — «Ще тренуюся».'));
    self.append(list(stats.selfCheck.map((e) => [e.name, `😊 ${e.easy} · 💪 ${e.practice}`])));
  }

  const script = section('Писані літери', 'stats-script-title');
  script.append(list([
    ['Знайдено з першої спроби', n(stats.script.found, ['раз', 'рази', 'разів'])],
    ['Усі 33 літери пройдено', n(stats.script.rounds, ['раз', 'рази', 'разів'])],
    ['Плутає', stats.script.hard.length ? joinUk(stats.script.hard) : '—'],
  ]));

  const write = section('Письмо', 'stats-write-title');
  write.append(list([
    ['Написано з першої спроби', n(stats.write.written, ['раз', 'рази', 'разів'])],
    ['Склади з першої спроби', n(stats.write.syllables, ['склад', 'склади', 'складів'])],
    ['Слова з першої спроби', n(stats.write.words, ['слово', 'слова', 'слів'])],
    ['Усі літери пройдено', n(stats.write.rounds, ['раз', 'рази', 'разів'])],
    ['Важко написати', stats.write.hard.length ? joinUk(stats.write.hard) : '—'],
    ['Пише дзеркально', stats.write.mirrored.length ? joinUk(stats.write.mirrored) : '—'],
  ]));

  if (stats.similar.pairs.length || stats.similar.noticed.length) {
    const similar = section('Схожі літери', 'stats-similar-title');
    similar.append(el('p', 'stats-note', '⚠️ — пара ще плутається; «В інших вправах» — літери, які дитина взяла одну за одну в «Писаних літерах» чи «Письмі».'));
    similar.append(list([
      ...stats.similar.pairs.map((e) => [e.label, `правильно ${e.right} · помилок ${e.wrong} · ${n(e.rounds, ['раунд', 'раунди', 'раундів'])}${e.hard ? ' ⚠️' : ''}`]),
      ['В інших вправах', stats.similar.noticed.length ? stats.similar.noticed.map((e) => `${e.label} (${e.count})`).join(', ') : '—'],
    ]));
  }

  const math = section('Математика', 'stats-math-title');
  math.append(list([
    ['Цифри написано', `${stats.math.digits} з 10`],
    ['Числовий промінь', n(stats.math.line, ['приклад', 'приклади', 'прикладів'])],
    ...stats.math.tasks.map((t) => [t.name, t.solved
      ? `розв’язано ${t.solved} · з першої спроби ${t.firstTryPct} % · підряд без помилок ${t.best}`
      : '—']),
    ...stats.math.schulte.map((s) => [`Таблиця Шульте ${s.label}`, `${n(s.done, ['раз', 'рази', 'разів'])} · найкраще ${timeText(s.best)}`]),
  ]));
}
