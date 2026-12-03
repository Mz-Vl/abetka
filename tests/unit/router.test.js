import { describe, expect, it } from 'vitest';
import { letterHref, parseHash, screenHref, STEPS } from '../../js/ui/router.js';

const known = (ch) => 'АБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЬЮЯ'.includes(ch);

describe('маршрути', () => {
  it.each([
    ['', { screen: 'home' }],
    ['#', { screen: 'home' }],
    ['#/', { screen: 'home' }],
    ['#/lessons', { screen: 'lessons' }],
    ['#/settings', { screen: 'settings' }],
    ['#grid=notebook', { screen: 'home' }],
    ['#/щось-невідоме', { screen: 'home' }],
  ])('%s → %o', (hash, expected) => {
    expect(parseHash(hash, known)).toEqual(expected);
  });

  it.each(STEPS)('крок %s розпізнається', (step) => {
    expect(parseHash(`#/letter/М/${step}`, known)).toEqual({ screen: 'letter', letter: 'М', step });
  });

  it('літера в адресі може бути закодована й маленька', () => {
    expect(parseHash(letterHref('ї', 'game'), known)).toEqual({ screen: 'letter', letter: 'Ї', step: 'game' });
    expect(parseHash('#/letter/%D0%AF/words', known)).toEqual({ screen: 'letter', letter: 'Я', step: 'words' });
  });

  it('невідомий крок → перший крок', () => {
    expect(parseHash('#/letter/А/xyz', known)).toEqual({ screen: 'letter', letter: 'А', step: 'upper' });
  });

  it('невідома літера → головна', () => {
    expect(parseHash('#/letter/Q/upper', known)).toEqual({ screen: 'home' });
  });

  it('посилання на екрани', () => {
    expect(screenHref('home')).toBe('#/');
    expect(screenHref('lessons')).toBe('#/lessons');
  });
});
