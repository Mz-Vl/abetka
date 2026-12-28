import { describe, it, expect } from 'vitest';
import { WR_MODEL_AFTER, makeTasks, shown, wrCase, wrFeedback, wrOrder, wrLessonDone, wrQuestion, wrRight, wrRoundDone, wrShow, makeLessonTasks, WR_LESSON_WORDS } from '../../js/data/write.js';
import { UKRAINIAN_ALPHABET_ORDER as ABC } from '../../js/data/alphabet.js';
import { parentStats } from '../../js/data/parent-stats.js';

const A = { letter: 'А', caseKey: 'upper' };
const b = { letter: 'Б', caseKey: 'lower' };
const REASONS = ['empty', 'mirror', 'other', 'unsure', 'missing', 'extra', 'small', 'big'];

describe('«Письмо» data', () => {
  it('cleans the modes', () => {
    expect([wrCase('lower'), wrCase('x'), wrOrder('mixed'), wrOrder(null), wrShow('ear'), wrShow('?')]).toEqual(['lower', 'upper', 'mixed', 'alpha', 'ear', 'see']);
  });

  it('makes a round: every letter once in a case, both cases by turns', () => {
    expect(makeTasks('upper', 'alpha').map((t) => t.letter)).toEqual(ABC);
    const both = makeTasks('both', 'alpha');
    expect(both).toHaveLength(66);
    expect(both.slice(0, 2)).toEqual([A, { letter: 'А', caseKey: 'lower' }]);
    let seed = 3;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const mixed = makeTasks('lower', 'mixed', rnd).map((t) => t.letter);
    expect([...mixed].sort()).toEqual([...ABC].sort());
    expect(mixed).not.toEqual(ABC);
  });

  it('says the task: the letter on the screen, its name aloud; by ear the screen does not tell it', () => {
    expect(shown(b)).toBe('б');
    expect(wrQuestion(A)).toEqual({ text: 'Напиши «А»', speech: 'Напиши велику букву А.' });
    expect(wrQuestion(b, { hidden: true }).text).toBe('Послухай і напиши маленьку літеру');
    expect(wrQuestion(b, { hidden: true }).speech).toBe(wrQuestion(b).speech);
    expect(wrQuestion({ letter: 'Ь', caseKey: 'lower' }, { hidden: true }).text).toBe('Послухай і напиши літеру');
    expect(wrRight(A).text).toBe('Так! Це «А» ⭐');
  });

  it('tells what is wrong, never how the letter goes; by ear never which letter it was', () => {
    for (const reason of REASONS) {
      const f = wrFeedback(reason, b, 1, { hidden: true });
      expect(f.text, reason).not.toMatch(/«б»|«Б»|бе/i);
      expect(f.model).toBe(false);
    }
    expect(wrFeedback('other', b).text).toBe('Не схоже на «б». Спробуй ще раз.');
    expect(wrFeedback('mirror', b).text).toBe('Літера дивиться в інший бік. Спробуй ще раз.');
    expect(wrFeedback('small', b).text).toBe('Напиши більшою — від лінії до лінії.');
  });

  it(`shows the model after ${WR_MODEL_AFTER} wrong tries, not for an empty sheet`, () => {
    expect(wrFeedback('other', A, WR_MODEL_AFTER - 1).model).toBe(false);
    expect(wrFeedback('other', A, WR_MODEL_AFTER)).toMatchObject({ model: true, text: 'Не схоже на «А». Спробуй ще раз. Подивись, як її пишуть.' });
    expect(wrFeedback('empty', A, 5).model).toBe(false);
  });

  it('ends a round', () => {
    expect(wrRoundDone(33, 33).text).toBe('Усі літери написано з першого разу! 🏆');
    expect(wrRoundDone(20, 33).text).toBe('Усі літери написано! З першого разу — 20 з 33 ⭐');
  });
});

describe('«Письмо» for the grown-up', () => {
  it('counts the letters written at the first try; lists the hard and the mirrored ones', () => {
    const s = parentStats({ write: { rounds: 1, letters: { А: { right: 3, wrong: 0, mirror: 0 }, Б: { right: 0, wrong: 3, mirror: 0 }, я: { right: 1, wrong: 2, mirror: 2 }, Q: { right: 9 } } } });
    expect(s.write).toMatchObject({ rounds: 1, written: 4, hard: ['Б', 'я'], mirrored: ['я'], tried: true });
    expect(s.empty).toBe(false);
    expect(s.tips.join(' ')).toContain('Літери я дитина пише дзеркально');
    expect(s.tips.join(' ')).toContain('важко написати: Б і я');
  });

  it('a try that went wrong is something done too', () => {
    expect(parentStats({ write: { letters: { А: { right: 0, wrong: 1 } } } }).empty).toBe(false);
    expect(parentStats({}).empty).toBe(true);
  });
});

describe('«Письмо»: syllables and words', () => {
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  it('picks five different syllables of the letters started, small letters, a cell for each', async () => {
    const { makeItemTasks, WR_ITEMS_ROUND } = await import('../../js/data/write.js');
    const tasks = makeItemTasks('syllables', ['М', 'А', 'О', 'Л'], rnd);
    expect(tasks).toHaveLength(WR_ITEMS_ROUND);
    expect(new Set(tasks.map((t) => t.text)).size).toBe(WR_ITEMS_ROUND);
    for (const t of tasks) {
      expect(t.kind).toBe('syllables');
      expect([...t.text].every((ch) => 'мало'.includes(ch))).toBe(true);
      expect(t.cells).toEqual([...t.text].map((ch) => ({ letter: ch.toUpperCase(), caseKey: 'lower' })));
    }
  });

  it('words: 3–5 letters of the letters started; the first NUSH ones while they make too few', async () => {
    const { makeItemTasks } = await import('../../js/data/write.js');
    for (const t of makeItemTasks('words', [], rnd)) {
      expect([...t.text].length).toBeGreaterThanOrEqual(3);
      expect([...t.text].length).toBeLessThanOrEqual(5);
      expect(t.text).toMatch(/^[а-щьюяєіїґ]+$/);
    }
  });

  it('the child\'s sounds («Вимова»): three of five syllables or words have one, all different', async () => {
    const { makeItemTasks, WR_ITEMS_ROUND } = await import('../../js/data/write.js');
    const letters = ['М', 'А', 'О', 'Л', 'С', 'Н', 'У', 'Ш', 'К', 'И', 'Т', 'Р', 'І', 'В', 'Е'];
    for (let r = 0; r < 10; r++) {
      const syl = makeItemTasks('syllables', letters, rnd, ['ш']);
      expect(syl).toHaveLength(WR_ITEMS_ROUND);
      expect(new Set(syl.map((t) => t.text)).size).toBe(WR_ITEMS_ROUND);
      expect(syl.filter((t) => t.text.includes('ш'))).toHaveLength(3);
      const words = makeItemTasks('words', letters, rnd, ['ш', 'р']);
      expect(words.filter((t) => /[шр]/.test(t.text)).length).toBeGreaterThanOrEqual(3);
    }
  });

  it('a sound the letters do not make: the round as without it', async () => {
    const { makeItemTasks } = await import('../../js/data/write.js');
    const tasks = makeItemTasks('syllables', ['М', 'А', 'О', 'Л'], rnd, ['ж']);
    expect(tasks).toHaveLength(5);
    expect(tasks.every((t) => [...t.text].every((ch) => 'мало'.includes(ch)))).toBe(true);
  });

  it('says the task; by ear only «a syllable» or «a word»', async () => {
    const { wrItemQuestion, wrItemRight } = await import('../../js/data/write.js');
    const word = { kind: 'words', text: 'мама' };
    expect(wrItemQuestion(word)).toEqual({ text: 'Напиши «мама»', speech: 'Напиши слово: мама.' });
    expect(wrItemQuestion({ kind: 'syllables', text: 'ма' }, { hidden: true })).toEqual({ text: 'Послухай і напиши склад', speech: 'Напиши склад: ма.' });
    expect(wrItemRight(word).text).toBe('Так! «мама» ⭐');
  });

  it('tells what to do with the marked cells, never how a letter goes', async () => {
    const { wrItemFeedback, wrItemsDone } = await import('../../js/data/write.js');
    expect(wrItemFeedback(['empty', 'empty']).text).toBe('Напиши кожну літеру у своїй клітинці.');
    expect(wrItemFeedback(['ok', 'empty', 'ok']).text).toBe('Не всі клітинки заповнені: одна літера — одна клітинка.');
    expect(wrItemFeedback(['ok', 'other']).text).toBe('Одна літера не вийшла — вона позначена. Перепиши її.');
    expect(wrItemFeedback(['missing', 'other', 'ok']).text).toBe('Не вийшло літер: 2. Вони позначені — перепиши їх.');
    expect(wrItemFeedback(['mirror', 'ok']).text).toBe('Позначена літера дивиться в інший бік. Перепиши її.');
    expect(wrItemFeedback(['small', 'small']).text).toBe('Позначені літери напиши більшими.');
    expect(wrItemFeedback(['ok', 'other'], 2)).toMatchObject({ model: true, text: 'Одна літера не вийшла — вона позначена. Перепиши її. Подивись, як її пишуть.' });
    expect(wrItemFeedback(['empty', 'empty'], 3).model).toBe(false);
    expect(wrItemsDone('words', 5, 5).text).toBe('Усі слова написано з першого разу! 🏆');
    expect(wrItemsDone('syllables', 3, 5).text).toBe('Усі склади написано! З першого разу — 3 з 5 ⭐');
  });

  it('the grown-up sees the syllables and words written at the first try', () => {
    const s = parentStats({ write: { items: { syllables: { right: 4, wrong: 1 }, words: { right: 2, wrong: 0 } } } });
    expect(s.write).toMatchObject({ syllables: 4, words: 2, tried: true, triedLetters: false, triedSyllables: true, triedWords: true });
    expect(s.empty).toBe(false);
  });

  it('a word written, but never at the first try, is tried (0 at the first try), not «not tried»', () => {
    const s = parentStats({ write: { items: { words: { right: 0, wrong: 2 } } } });
    expect(s.write).toMatchObject({ words: 0, triedWords: true, triedSyllables: false, triedLetters: false });
  });
});

describe('«Письмо»: the grown-up\'s own words', () => {
  it('parses words by spaces, commas and lines; small letters, no repeats; tells what does not fit', async () => {
    const { parseWriteWords } = await import('../../js/data/write.js');
    const { words, skipped } = parseWriteWords('Мак, кіт\nсом; мак  лампа. м\'яч олівець cat ла');
    expect(words).toEqual(['мак', 'кіт', 'сом', 'лампа', 'ла']);
    expect(skipped).toEqual([
      { entry: 'м\'яч', reason: 'лише українські літери, без апострофа' },
      { entry: 'олівець', reason: 'не довше 6 літер' },
      { entry: 'cat', reason: 'лише українські літери, без апострофа' },
    ]);
    expect(parseWriteWords('').words).toEqual([]);
  });

  it('keeps at most WR_OWN_MAX words', async () => {
    const { parseWriteWords, WR_OWN_MAX } = await import('../../js/data/write.js');
    const many = Array.from({ length: WR_OWN_MAX + 3 }, (_, i) => 'мак'.slice(0, 1) + 'абвгдежзиклмнопрстуфхцчшщ'[i % 25] + 'абвгд'[Math.floor(i / 25)]);
    const { words, skipped } = parseWriteWords(many.join(' '));
    expect(words).toHaveLength(WR_OWN_MAX);
    expect(skipped.at(-1).reason).toBe(`не більше ${WR_OWN_MAX} слів`);
  });

  it('a round of own words: five of them (all when fewer), a small-letter cell for each letter', async () => {
    const { makeOwnTasks, WR_ITEMS_ROUND } = await import('../../js/data/write.js');
    const tasks = makeOwnTasks(['мак', 'кіт', 'сом', 'лампа', 'ла', 'рука', 'ніс'], () => 0.3);
    expect(tasks).toHaveLength(WR_ITEMS_ROUND);
    expect(new Set(tasks.map((t) => t.text)).size).toBe(WR_ITEMS_ROUND);
    for (const t of tasks) {
      expect(t).toMatchObject({ kind: 'words', own: true });
      expect(t.cells).toEqual([...t.text].map((ch) => ({ letter: ch.toUpperCase(), caseKey: 'lower' })));
    }
    expect(makeOwnTasks(['кіт', 'Кіт', 'x1']).map((t) => t.text)).toEqual(['кіт']);
    expect(makeOwnTasks(null)).toEqual([]);
  });

  it('the end of a round of own words speaks of words', async () => {
    const { wrItemsDone } = await import('../../js/data/write.js');
    expect(wrItemsDone('own', 5, 5).text).toBe('Усі слова написано з першого разу! 🏆');
    expect(wrItemsDone('syllables', 5, 5).text).toBe('Усі склади написано з першого разу! 🏆');
  });
});

describe('«Письмо» as a lesson step («Напиши»)', () => {
  it('each lesson letter as a capital and a small one, then its first words that fit', () => {
    const tasks = makeLessonTasks(['М', 'а'], ['ма', 'мама', "м'ята", 'мамамама', 'ам', 'мама', 'мак']);
    expect(tasks.slice(0, 4)).toEqual([
      { kind: 'letters', cells: [{ letter: 'М', caseKey: 'upper' }] },
      { kind: 'letters', cells: [{ letter: 'М', caseKey: 'lower' }] },
      { kind: 'letters', cells: [{ letter: 'А', caseKey: 'upper' }] },
      { kind: 'letters', cells: [{ letter: 'А', caseKey: 'lower' }] },
    ]);
    const words = tasks.slice(4);
    expect(words).toHaveLength(WR_LESSON_WORDS);
    expect(words.map((t) => t.text)).toEqual(['ма', 'мама', 'ам']);
    expect(words[1]).toEqual({ kind: 'words', text: 'мама', cells: [...'МАМА'].map((letter) => ({ letter, caseKey: 'lower' })) });
  });

  it('no words — only the letters; nothing that is not a letter', () => {
    expect(makeLessonTasks(['Б'], [])).toHaveLength(2);
    expect(makeLessonTasks(['Б', '1', 'Q'], undefined)).toHaveLength(2);
    expect(makeLessonTasks()).toEqual([]);
  });

  it('the end of the step: all on the first try, or how many', () => {
    expect(wrLessonDone(7, 7).text).toContain('з першого разу');
    expect(wrLessonDone(5, 7).text).toContain('5 з 7');
  });
});
