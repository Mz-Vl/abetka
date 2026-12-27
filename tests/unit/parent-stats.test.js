import { describe, expect, it } from 'vitest';
import { LOW_FIRST_TRY, MIN_SCRIPT_MISSES, MIN_SOLVED_FOR_TIP, joinUk, parentStats, percent } from '../../js/data/parent-stats.js';

const base = () => ({
  letters: {},
  reading: { syllables: 0, words: 0, sentences: 0 },
  script: { letters: {}, rounds: 0 },
  tongue: { done: 0, total: 18 },
  math: { digits: {}, line: 0, examples: {}, compare: {}, bonds: {}, schulte: {} },
});

describe('parent stats', () => {
  it('nothing done: empty, no tips', () => {
    const s = parentStats(base());
    expect(s.empty).toBe(true);
    expect(s.tips).toEqual([]);
    expect(s.letters).toHaveLength(33);
    expect(s.done).toEqual([]);
  });

  it('a missing or broken snapshot is read as nothing done', () => {
    expect(parentStats().empty).toBe(true);
    const s = parentStats({ letters: { А: { status: 'weird', times: -3 } }, reading: { syllables: 'x' }, math: { examples: { solved: 2.5 } } });
    expect(s.empty).toBe(true);
    expect(s.letters[0]).toEqual({ letter: 'А', status: 'none', times: 0 });
  });

  it('letters: done and started, in alphabet order', () => {
    const snap = base();
    snap.letters = { М: { status: 'done', times: 2 }, А: { status: 'done', times: 3 }, О: { status: 'partial', times: 0 } };
    const s = parentStats(snap);
    expect(s.empty).toBe(false);
    expect(s.done).toEqual(['А', 'М']);
    expect(s.partial).toEqual(['О']);
    expect(s.tips[0]).toBe('Доучіть почате: О — ще не всі кроки пройдено (обвести велику й маленьку, гра).');
  });

  it('many started letters: six are named, «та інші» for the rest', () => {
    const snap = base();
    for (const ch of ['А', 'Б', 'В', 'Г', 'Ґ', 'Д', 'Е']) snap.letters[ch] = { status: 'partial' };
    expect(parentStats(snap).tips[0]).toBe('Доучіть почате: А, Б, В, Г, Ґ і Д та інші — ще не всі кроки пройдено (обвести велику й маленьку, гра).');
  });

  it('script letters mixed up: missed at least twice and more often than found, most missed first, at most 5', () => {
    const snap = base();
    snap.script = {
      rounds: 1,
      letters: { Д: { right: 0, wrong: 3 }, Б: { right: 1, wrong: 2 }, А: { right: 4, wrong: 0 }, В: { right: 2, wrong: 2 }, Г: { right: 0, wrong: 1 }, Z: { wrong: 9 } },
    };
    const s = parentStats(snap);
    expect(MIN_SCRIPT_MISSES).toBe(2);
    expect(s.script.hard).toEqual(['Д', 'Б']);
    expect(s.script.found).toBe(7);
    expect(s.tips).toContain('Писані літери, які дитина плутає: Д і Б. Повторіть їх у «Писаних літерах».');
    for (const [i, ch] of ['Ж', 'З', 'И', 'І', 'Ї', 'Й'].entries()) snap.script.letters[ch] = { right: 0, wrong: 10 + i };
    expect(parentStats(snap).script.hard).toEqual(['Й', 'Ї', 'І', 'И', 'З']);
  });

  it('maths: a task is hard after enough solved with few at the first try', () => {
    const snap = base();
    snap.math.examples = { solved: 20, firstTry: 9, best: 4 };
    snap.math.compare = { solved: 12, firstTry: 11, best: 8 };
    snap.math.bonds = { solved: MIN_SOLVED_FOR_TIP - 1, firstTry: 0, best: 0 };
    const s = parentStats(snap);
    expect(LOW_FIRST_TRY).toBe(0.6);
    expect(s.math.tasks.map((t) => [t.name, t.solved, t.firstTryPct, t.best])).toEqual([['Лічба', 0, 0, 0], ['Сусіди числа', 0, 0, 0], ['Фігури', 0, 0, 0], ['Приклади', 20, 45, 4], ['Порівняння', 12, 92, 8], ['Склад числа', 4, 0, 0], ['Склад числа: терези', 0, 0, 0]]);
    expect(s.tips).toEqual(['Завдання «Приклади» поки даються важко: з першої спроби — 45 %. Покажіть на числовому промені, як рахувати.']);
    // exactly 60 % is not hard; bonds at the threshold of solved are
    snap.math.examples = { solved: 10, firstTry: 6 };
    snap.math.bonds = { solved: MIN_SOLVED_FOR_TIP, firstTry: 2 };
    expect(parentStats(snap).tips).toEqual(['Завдання «Склад числа» поки даються важко: з першої спроби — 40 %. Розв’язуйте разом і проговорюйте вголос.']);
    // the scales are a task of their own
    snap.math.bonds = { solved: 0, firstTry: 0 };
    snap.math.scales = { solved: 8, firstTry: 2, best: 1 };
    expect(parentStats(snap).tips).toEqual(['Завдання «Склад числа: терези» поки даються важко: з першої спроби — 25 %. Розв’язуйте разом і проговорюйте вголос.']);
    // counting has its own advice
    snap.math.scales = { solved: 0, firstTry: 0 };
    snap.math.count = { solved: 10, firstTry: 5, best: 2 };
    expect(parentStats(snap).tips).toEqual(['Завдання «Лічба» поки даються важко: з першої спроби — 50 %. Рахуйте разом, торкаючись кожного предмета.']);
  });

  it('maths: digits traced, number line, Schulte records with their labels', () => {
    const snap = base();
    snap.math.digits = { 1: 2, 2: 1, 3: 0, x: 5 };
    snap.math.line = 6;
    snap.math.schulte = { 4: { done: 3, best: 41500 }, '3-down': { done: 0, best: 0 }, '4-x10': { done: 1, best: 90000 } };
    const s = parentStats(snap);
    expect(s.math.digits).toBe(2);
    expect(s.math.line).toBe(6);
    expect(s.math.schulte).toEqual([{ key: '4', label: '1–16', done: 3, best: 41500 }, { key: '4-x10', label: '10–160', done: 1, best: 90000 }]);
  });

  it('reading: the next step is suggested', () => {
    const snap = base();
    for (const ch of ['А', 'М', 'О', 'У', 'Н']) snap.letters[ch] = { status: 'done' };
    expect(parentStats(snap).tips).toEqual(['Вивчено 5 літер — саме час читати склади («Склади»).']);
    snap.reading.syllables = 50;
    expect(parentStats(snap).tips).toEqual(['Склади вже йдуть добре — переходьте до слів («Драбинка», «По складах»).']);
    snap.reading.words = 30;
    expect(parentStats(snap).tips).toEqual(['Слова читаються — спробуйте речення («Речення»).']);
    snap.reading.sentences = 1;
    expect(parentStats(snap).tips).toEqual(['Усе йде добре! Продовжуйте в тому ж темпі — по кілька хвилин щодня.']);
  });

  it('чистомовки are suggested once ten letters are learned and none was said', () => {
    const snap = base();
    snap.reading = { syllables: 100, words: 100, sentences: 5 };
    for (const ch of ['А', 'Б', 'В', 'Г', 'Ґ', 'Д', 'Е', 'Є', 'Ж', 'З']) snap.letters[ch] = { status: 'done' };
    expect(parentStats(snap).tips).toEqual(['Спробуйте чистомовки — вони тренують вимову звуків.']);
    snap.tongue.done = 1;
    expect(parentStats(snap).tips).toEqual(['Усе йде добре! Продовжуйте в тому ж темпі — по кілька хвилин щодня.']);
  });

  it('helpers: percent and a list in Ukrainian', () => {
    expect(percent(9, 20)).toBe(45);
    expect(percent(1, 0)).toBe(0);
    expect(joinUk([])).toBe('');
    expect(joinUk(['Б'])).toBe('Б');
    expect(joinUk(['Б', 'В'])).toBe('Б і В');
    expect(joinUk(['Б', 'В', 'Г'])).toBe('Б, В і Г');
  });
});

describe('«Схожі літери» for the grown-up', () => {
  it('the pairs practised, the ones still mixed up, the ones mixed up elsewhere; a tip for each', () => {
    const s = parentStats({
      similar: {
        pairs: { ин: { right: 4, wrong: 3, rounds: 1 }, бд: { right: 9, wrong: 1, rounds: 1 }, шщ: { right: 0, wrong: 0, rounds: 0 }, xy: { right: 1 } },
        noticed: [{ id: 'ин', count: 4 }, { id: 'тш', count: 2 }, { id: 'zz', count: 2 }],
      },
    });
    expect(s.empty).toBe(false);
    expect(s.similar.pairs.map((e) => [e.label, e.hard])).toEqual([['и · н', true], ['б · д', false]]);
    expect(s.similar.hard).toEqual(['и · н']);
    expect(s.similar.noticed).toEqual([
      { id: 'ин', label: 'и · н', count: 4, trained: true },
      { id: 'тш', label: 'т · ш', count: 2, trained: false },
    ]);
    expect(s.tips).toContain('Дитина плутає літери «т · ш» у «Писаних літерах» чи «Письмі». Потренуйте їх у «Схожих літерах» — там ці пари позначено 🔎.');
    expect(s.tips).toContain('У «Схожих літерах» ще плутаються «и · н». Відкрийте «👀 Чим відрізняються» й покажіть «перетворення» разом.');
  });

  it('nothing in «Схожі літери» is no data and no tip', () => {
    const s = parentStats({ similar: { pairs: {}, noticed: [] } });
    expect(s.empty).toBe(true);
    expect(s.similar).toEqual({ pairs: [], hard: [], noticed: [] });
  });
});

describe('«Вимова» for the grown-up', () => {
  it('the child\'s sounds and the marks of each exercise, the most said first; a hard sound has a tip', () => {
    const stats = parentStats({
      speech: {
        on: true, picked: true, sounds: ['ш', 'л'],
        exercises: {
          mirror: { л: { clean: 2, again: 1 }, ш: { clean: 1, again: 5 } },
          backchain: { 'ка-пі-тан': { clean: 3, again: 0 } },
          cluster: { 'ст': { clean: 0, again: 0 }, '<b>': { clean: 9 } },
        },
      },
    });
    expect(stats.empty).toBe(false);
    expect(stats.speech.sounds).toEqual(['Ш', 'Л']);
    const by = Object.fromEntries(stats.speech.exercises.map((e) => [e.key, e.items.map((i) => [i.label, i.clean, i.again, i.hard])]));
    expect(by).toEqual({ mirror: [['Ш', 1, 5, true], ['Л', 2, 1, false]], sound: [], cluster: [], backchain: [['КАПІТАН', 3, 0, false]] });
    expect(stats.speech.hard).toEqual(['Ш']);
    expect(stats.tips.some((t) => t.includes('У «Вимові» поки важко: Ш'))).toBe(true);
  });

  it('in use with nothing said yet: shown, no tip; the default sounds are not named as picked', () => {
    const stats = parentStats({ speech: { on: true, picked: false, sounds: ['ш'], exercises: {} } });
    expect(stats.speech.on).toBe(true);
    expect(stats.speech.sounds).toEqual([]);
    expect(stats.empty).toBe(true);
    expect(parentStats({}).speech).toMatchObject({ on: false, hard: [] });
  });
});
