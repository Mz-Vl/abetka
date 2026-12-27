import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LESSON_PARTS, LESSON_PARTS, OLD_LESSON_PARTS, READING_PARTS, lessonParts, lessonPlan, lessonProgressText,
  lessonReadingHref, nextStep, nextStepLabel, stepOfRoute,
} from '../../js/data/lesson-plan.js';
import { lessonSource, letterSource } from '../../js/data/letter-reading.js';
import { parseHash } from '../../js/ui/router.js';
import { fitsDictation } from '../../js/data/dictation.js';

const lesson = (extra = {}) => ({ id: 'l1', name: 'Літери М, А', letters: ['М', 'А'], words: ['ма', 'мама'], ...extra });

describe('lessonParts', () => {
  it('a lesson saved before it had parts: its letters and words, as before', () => {
    expect(lessonParts(lesson())).toEqual(OLD_LESSON_PARTS);
    expect(OLD_LESSON_PARTS).toEqual(['letters', 'words']);
  });

  it('the saved parts in the fixed order, unknown ones left out', () => {
    expect(lessonParts(lesson({ parts: ['dictation', 'letters', 'cooking', 'reading'] }))).toEqual(['letters', 'reading', 'dictation']);
    expect(lessonParts(lesson({ parts: [] }))).toEqual([]);
  });

  it('a new lesson: letters, words, writing them, syllables, pictures, the dictation', () => {
    expect(DEFAULT_LESSON_PARTS).toEqual(['letters', 'words', 'write', 'reading', 'pictures', 'dictation']);
    expect(READING_PARTS).toEqual(['reading', 'ladder', 'sylwords', 'pictures', 'sentences', 'dictation']);
    expect(LESSON_PARTS.map((p) => p.id)).toEqual(['letters', 'words', 'write', ...READING_PARTS, 'tongue', 'speech']);
  });
});

describe('lessonPlan', () => {
  it('a step for each part, with where it opens', () => {
    const plan = lessonPlan(lesson({ parts: ['letters', 'words', 'reading', 'pictures', 'dictation', 'tongue'] }), { twisterLetter: 'М' });
    expect(plan.map((s) => [s.id, s.name, s.href])).toEqual([
      ['letters', 'Літери', '#/letter/%D0%9C/upper'],
      ['words', 'Слова уроку', '#/letter/%D0%90/words'],
      ['reading', 'Склади', '#/reading/lesson'],
      ['pictures', 'Картинки', '#/reading/pictures/lesson'],
      ['dictation', 'Диктант', '#/reading/dictation/lesson'],
      ['tongue', 'Чистомовка', '#/say/%D0%BC/lesson'],
    ]);
    for (const s of plan) expect(s.icon).toBeTruthy();
  });

  it('no words — no words step; no letter with a чистомовка — no чистомовка; no letters — no plan', () => {
    const plan = lessonPlan(lesson({ words: [], parts: ['letters', 'words', 'tongue', 'sentences'] }));
    expect(plan.map((s) => s.id)).toEqual(['letters', 'sentences']);
    expect(lessonPlan({ letters: [], parts: ['letters'] })).toEqual([]);
    expect(lessonPlan(null)).toEqual([]);
  });

  it('«Напиши» opens «Письмо» as a lesson step', () => {
    const plan = lessonPlan(lesson({ parts: ['letters', 'write', 'dictation'] }));
    expect(plan.map((s) => [s.id, s.name, s.href])).toEqual([
      ['letters', 'Літери', '#/letter/%D0%9C/upper'],
      ['write', 'Напиши', '#/write/lesson'],
      ['dictation', 'Диктант', '#/reading/dictation/lesson'],
    ]);
    expect(parseHash('#/write/lesson')).toEqual({ screen: 'write', lesson: true });
    expect(parseHash('#/write')).toEqual({ screen: 'write' });
    expect(stepOfRoute(plan, parseHash('#/write/lesson'))).toBe(1);
    expect(stepOfRoute(plan, parseHash('#/write'))).toBe(-1);
  });

  it('«Вимова» opens «Туди й назад» as a lesson step, with any sound in the address', () => {
    const plan = lessonPlan(lesson({ parts: ['letters', 'speech'] }));
    expect(plan.map((s) => [s.id, s.name, s.href])).toEqual([
      ['letters', 'Літери', '#/letter/%D0%9C/upper'],
      ['speech', 'Вимова', '#/speech/mirror/lesson'],
    ]);
    expect(stepOfRoute(plan, parseHash('#/speech/mirror/lesson'))).toBe(1);
    expect(stepOfRoute(plan, parseHash('#/speech/mirror/%D1%88/lesson'))).toBe(1);
    expect(stepOfRoute(plan, parseHash('#/speech/mirror'))).toBe(-1);
    expect(stepOfRoute(plan, parseHash('#/speech/sound/lesson'))).toBe(-1);
    expect(nextStepLabel(plan, 0)).toBe('Далі в уроці: Вимова');
  });

  it('every reading part opens its screen as a lesson step', () => {
    for (const id of READING_PARTS) {
      const route = parseHash(lessonReadingHref(id));
      expect(route.lesson).toBe(true);
      expect(route.screen).toBe(id);
    }
  });
});

describe('stepOfRoute, nextStep and the labels', () => {
  const plan = lessonPlan(lesson({ parts: ['letters', 'words', 'pictures', 'tongue'] }), { twisterLetter: 'М' });
  const at = (hash) => stepOfRoute(plan, parseHash(hash), ['М', 'А']);

  it('a letter of the lesson is «Літери», its «Слова» step — «Слова уроку»', () => {
    expect(at('#/letter/А/game')).toBe(0);
    expect(at('#/letter/М/words')).toBe(1);
    // not a letter of the lesson, or the usual exercise: not a step
    expect(at('#/letter/Б/upper')).toBe(-1);
    expect(at('#/reading/pictures')).toBe(-1);
    expect(at('#/reading/pictures/lesson')).toBe(2);
    expect(at('#/say/м/lesson')).toBe(3);
    expect(at('#/say/м')).toBe(-1);
    // a reading screen the lesson has not
    expect(at('#/reading/dictation/lesson')).toBe(-1);
  });

  it('without the words step, the «Слова» step of a letter is still the letters', () => {
    const noWords = lessonPlan(lesson({ parts: ['letters', 'pictures'] }));
    expect(stepOfRoute(noWords, parseHash('#/letter/А/words'), ['М', 'А'])).toBe(0);
  });

  it('the next step, its label, and the end', () => {
    expect(nextStep(plan, 1).id).toBe('pictures');
    expect(nextStep(plan, 3)).toBeNull();
    expect(nextStep(plan, -1)).toBeNull();
    expect(nextStepLabel(plan, 2)).toBe('Далі в уроці: Чистомовка');
    expect(nextStepLabel(plan, 3)).toBe('Завершити урок');
    expect(lessonProgressText(plan, 1)).toBe('Урок: 2 з 4');
    expect(lessonProgressText(plan, -1)).toBe('Урок: 4 кроки');
    expect(lessonProgressText(plan.slice(0, 1), -1)).toBe('Урок: 1 крок');
  });
});

describe('the router: a lesson step', () => {
  it('#/reading/…/lesson and #/say/<letter>/lesson are the exercise with lesson: true', () => {
    expect(parseHash('#/reading/lesson')).toEqual({ screen: 'reading', lesson: true });
    expect(parseHash('#/reading/words/lesson')).toEqual({ screen: 'sylwords', lesson: true });
    expect(parseHash('#/say/%D0%BC/lesson')).toEqual({ screen: 'tongue', letter: 'М', lesson: true });
    expect(parseHash('#/reading/pictures')).toEqual({ screen: 'pictures' });
    // «lesson» elsewhere is not a lesson step
    expect(parseHash('#/letter/М/lesson')).toEqual({ screen: 'letter', letter: 'М', step: 'upper' });
  });
});

describe('lessonSource', () => {
  it('the material of every lesson letter, each item once, every one with a lesson letter', () => {
    const src = lessonSource(['М', 'А']);
    expect(src.own).toBe(true);
    expect(src.letter).toBe('ма');
    for (const list of ['syllables', 'ladder', 'sylwords', 'pictures', 'dictation', 'sentences']) {
      const items = src[list];
      expect(items.length, list).toBeGreaterThan(0);
      const keys = items.map((it) => it.text ?? it.word);
      expect(new Set(keys).size, list).toBe(keys.length);
      for (const k of keys) expect(/[мМаА]/u.test(k), `${list}: ${k}`).toBe(true);
    }
    for (const w of src.dictation) expect(fitsDictation(w.word)).toBe(true);
  });

  it('the first letter first; the second adds what the first has not', () => {
    const m = letterSource('М', ['М', 'А']);
    const src = lessonSource(['М', 'А']);
    expect(src.syllables.slice(0, m.syllables.length).map((s) => s.text)).toEqual(m.syllables.map((s) => s.text));
    expect(src.syllables.length).toBeGreaterThan(m.syllables.length);
  });

  it('the lesson letters count as learned: their words are read', () => {
    const src = lessonSource(['Б'], ['А', 'О', 'У', 'И', 'І', 'М', 'Н', 'В', 'Л', 'С', 'К', 'П', 'Р', 'Т', 'Е']);
    expect(src.pictures.every((w) => w.word.includes('б'))).toBe(true);
  });
});
