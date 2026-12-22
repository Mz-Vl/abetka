import { describe, expect, it } from 'vitest';
import {
  SESSION_STEPS, STALE_DAYS, dailyPlan, dayKey, daysBetween, practiceCounters, sessionProgressText, stepDone, trackPractice,
} from '../../js/data/daily-session.js';

const ORDER = ['А', 'М', 'О', 'Л'];
const letters = (o) => Object.fromEntries(ORDER.map((ch) => [ch, { status: 'none', traces: 0, ...(o[ch] || {}) }]));
const snap = (o = {}) => ({ order: ORDER, letters: letters(o.letters || {}), reading: o.reading || {}, similar: o.similar || {}, math: o.math || {} });

describe('«Заняття на 5 хвилин»: days and counters', () => {
  it('a day key in local time; days between two keys', () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
    expect(daysBetween('2026-02-27', '2026-03-02')).toBe(3);
    expect(daysBetween('2026-12-22', '2026-12-22')).toBe(0);
  });

  it('one number per thing: letter traces, reading, answers of a pair, maths solved; junk is 0', () => {
    const c = practiceCounters(snap({
      letters: { А: { traces: 4 } }, reading: { syllables: 12, words: -3 },
      similar: { pairs: { ин: { right: 7, wrong: 2, rounds: 1 } } }, math: { examples: { solved: 9, firstTry: 5 } },
    }));
    expect(c).toMatchObject({ 'letter:А': 4, 'letter:М': 0, 'read:syllables': 12, 'read:words': 0, 'pair:ин': 9, 'math:examples': 9, 'math:count': 0 });
  });

  it('the day a number grew is the day it was practised; the first time nothing is dated', () => {
    const first = trackPractice(undefined, { a: 2, b: 0 }, '2026-12-20');
    expect(first.last).toEqual({});
    const next = trackPractice(first, { a: 2, b: 1 }, '2026-12-21');
    expect(next.last).toEqual({ b: '2026-12-21' });
    expect(trackPractice(next, { a: 3, b: 1 }, '2026-12-22').last).toEqual({ a: '2026-12-22', b: '2026-12-21' });
  });
});

describe('«Заняття на 5 хвилин»: the plan of the day', () => {
  it('a child who has done nothing: the first letter and counting', () => {
    const plan = dailyPlan(snap(), {}, '2026-12-22');
    expect(plan.map((s) => [s.id, s.title, s.href])).toEqual([
      ['letter', 'Нова літера А', '#/letter/%D0%90/upper'],
      ['math', 'Лічба', '#/math/count'],
    ]);
  });

  it('a started letter comes first; reading once two letters are learned, at the child\'s level', () => {
    const s = snap({ letters: { А: { status: 'done' }, М: { status: 'done' }, О: { status: 'partial' } }, reading: { syllables: 60, words: 4 } });
    const plan = dailyPlan(s, {}, '2026-12-22');
    expect(plan.find((x) => x.id === 'letter')).toMatchObject({ title: 'Доучимо літеру О', why: 'Її почали, але не пройшли до кінця' });
    expect(plan.find((x) => x.id === 'read')).toMatchObject({ title: 'Драбинка: читаємо слова', href: '#/reading/ladder', key: 'read:words' });
  });

  it('a learned letter not practised for STALE_DAYS is repeated, the oldest first; practised lately — the next new one', () => {
    const s = snap({ letters: { А: { status: 'done' }, М: { status: 'done' } } });
    const last = { 'letter:А': '2026-12-21', 'letter:М': '2026-12-10' };
    expect(dailyPlan(s, last, '2026-12-22').find((x) => x.id === 'letter').title).toBe('Повторимо літеру М');
    const fresh = { 'letter:А': '2026-12-21', 'letter:М': '2026-12-21' };
    expect(dailyPlan(s, fresh, '2026-12-22').find((x) => x.id === 'letter').title).toBe('Нова літера О');
    expect(STALE_DAYS).toBe(3);
  });

  it('two letters mixed up elsewhere come first; then a pair still mixed up in «Схожі літери»; own pairs are left out', () => {
    const noticed = snap({ similar: { noticed: [{ id: 'xy', count: 9 }, { id: 'ин', count: 3 }] } });
    expect(dailyPlan(noticed, {}, '2026-12-22')[0]).toMatchObject({ id: 'pair', title: 'Схожі літери: И і Н', href: '#/similar/ин', key: 'pair:ин', why: 'Плутає їх в інших вправах' });
    const hard = snap({ similar: { pairs: { бд: { right: 5, wrong: 4, rounds: 1 }, шщ: { right: 20, wrong: 3 } } } });
    expect(dailyPlan(hard, {}, '2026-12-22')[0]).toMatchObject({ title: 'Схожі літери: Б і Д', why: 'Ця пара ще плутається' });
    expect(dailyPlan(snap({ similar: { pairs: { шщ: { right: 20, wrong: 3 } } } }), {}, '2026-12-22')[0].id).not.toBe('pair');
  });

  it('maths: a hard task first; else the one not practised for the longest', () => {
    const math = { count: { solved: 20, firstTry: 18 }, examples: { solved: 10, firstTry: 4 }, compare: { solved: 6, firstTry: 6 } };
    expect(dailyPlan(snap({ math }), {}, '2026-12-22').find((x) => x.id === 'math')).toMatchObject({ title: 'Приклади', why: 'Поки дається важко' });
    const easy = { count: { solved: 20, firstTry: 18 }, compare: { solved: 6, firstTry: 6 } };
    const last = { 'math:count': '2026-12-21', 'math:compare': '2026-12-12' };
    expect(dailyPlan(snap({ math: easy }), last, '2026-12-22').find((x) => x.id === 'math')).toMatchObject({ title: 'Порівняння', why: 'Давно не повторювали' });
  });

  it('never more than SESSION_STEPS; a step is done when its number grew by `more`', () => {
    const s = snap({ letters: { А: { status: 'done' }, М: { status: 'done' } }, similar: { noticed: [{ id: 'ин', count: 2 }] } });
    const plan = dailyPlan(s, {}, '2026-12-22');
    expect(plan.map((x) => x.id)).toEqual(['pair', 'letter', 'read', 'math']);
    expect(plan.length).toBeLessThanOrEqual(SESSION_STEPS);
    const read = plan.find((x) => x.id === 'read');
    expect(stepDone(read, { 'read:syllables': 3 }, { 'read:syllables': 7 })).toBe(false);
    expect(stepDone(read, { 'read:syllables': 3 }, { 'read:syllables': 8 })).toBe(true);
    expect(sessionProgressText(2, 4)).toBe('2 з 4');
  });
});
