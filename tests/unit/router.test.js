import { describe, expect, it } from 'vitest';
import { digitHref, letterHref, parseHash, readWithHref, screenHref, STEPS } from '../../js/ui/router.js';

const known = (ch) => 'АБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЬЮЯ'.includes(ch);

describe('router', () => {
  it.each([
    ['', { screen: 'home' }],
    ['#', { screen: 'home' }],
    ['#/', { screen: 'home' }],
    ['#/lessons', { screen: 'lessons' }],
    ['#/settings', { screen: 'settings' }],
    ['#/voice-check', { screen: 'voicecheck' }],
    ['#/reading', { screen: 'reading' }],
    ['#/reading/ladder', { screen: 'ladder' }],
    ['#/reading/words', { screen: 'sylwords' }],
    ['#/reading/pictures', { screen: 'pictures' }],
    ['#/reading/dictation', { screen: 'dictation' }],
    ['#/reading/dictation/кіт', { screen: 'dictation' }],
    ['#/reading/dictation/with/м', { screen: 'dictation', letter: 'М' }],
    ['#/reading/pick', { screen: 'pick' }],
    ['#/reading/pick/words', { screen: 'pickwords' }],
    ['#/reading/pick/sentences', { screen: 'picksentences' }],
    ['#/reading/pick/other', { screen: 'pick' }],
    ['#/reading/sentences', { screen: 'sentences' }],
    ['#/reading/sentences/with/с', { screen: 'sentences', letter: 'С' }],
    ['#/reading/with/г', { screen: 'reading', letter: 'Г' }],
    ['#/reading/ladder/with/%D0%B3', { screen: 'ladder', letter: 'Г' }],
    ['#/reading/words/with/Г', { screen: 'sylwords', letter: 'Г' }],
    ['#/reading/pictures/with/г', { screen: 'pictures', letter: 'Г' }],
    ['#/reading/with/гг', { screen: 'reading' }],
    ['#/reading/ladder/with/', { screen: 'ladder' }],
    ['#/reading/one/ма', { screen: 'reading', item: 'ма' }],
    ['#/reading/one', { screen: 'reading' }],
    [`#/reading/words/${encodeURIComponent('мама')}`, { screen: 'sylwords', item: 'мама' }],
    ['#/reading/ladder/вовк', { screen: 'ladder', item: 'вовк' }],
    ['#/reading/pictures/кіт', { screen: 'pictures' }],
    ['#/reading/x', { screen: 'reading' }],
    ['#/math', { screen: 'math' }],
    ['#/math/', { screen: 'math' }],
    ['#/math/0', { screen: 'digit', digit: '0' }],
    ['#/math/7', { screen: 'digit', digit: '7' }],
    ['#/math/12', { screen: 'math' }],
    ['#/math/x', { screen: 'math' }],
    ['#/math/line', { screen: 'numline' }],
    ['#/math/examples', { screen: 'examples' }],
    ['#/math/compare', { screen: 'compare' }],
    ['#/math/count', { screen: 'count' }],
    ['#/math/neighbors', { screen: 'neighbors' }],
    ['#/math/shapes', { screen: 'shapes' }],
    ['#/math/bonds', { screen: 'bonds' }],
    ['#/math/scales', { screen: 'scales' }],
    ['#/script', { screen: 'scriptfind' }],
    ['#/speech', { screen: 'speech' }],
    ['#/speech/zz', { screen: 'speech' }],
    ['#/speech/mirror', { screen: 'speechmirror' }],
    ['#/speech/word', { screen: 'speechword' }],
    ['#/speech/cluster', { screen: 'speechcluster' }],
    ['#/speech/sound', { screen: 'speechsound' }],
    ['#/speech/sound/%D0%A8', { screen: 'speechsound', sound: 'ш' }],
    ['#/speech/cluster/%D0%A1%D0%A2', { screen: 'speechcluster', cluster: 'ст' }],
    ['#/speech/mirror/%D0%9A', { screen: 'speechmirror', sound: 'к' }],
    ['#/speech/mirror/lesson', { screen: 'speechmirror', lesson: true }],
    ['#/speech/mirror/%D1%88/lesson', { screen: 'speechmirror', sound: 'ш', lesson: true }],
    ['#/say', { screen: 'tongue' }],
    ['#/say/г', { screen: 'tongue', letter: 'Г' }],
    ['#/say/%D0%BC', { screen: 'tongue', letter: 'М' }],
    ['#/say/zz', { screen: 'tongue' }],
    ['#/say/м/3', { screen: 'tongue', letter: 'М', n: 3 }],
    ['#/say/%D0%BC/12', { screen: 'tongue', letter: 'М', n: 12 }],
    ['#/say/м/0', { screen: 'tongue', letter: 'М' }],
    ['#/say/м/x', { screen: 'tongue', letter: 'М' }],
    ['#/say/м/123', { screen: 'tongue', letter: 'М' }],
    ['#/math/schulte', { screen: 'schulte' }],
    ['#grid=notebook', { screen: 'home' }],
    ['#/щось-невідоме', { screen: 'home' }],
  ])('%s → %o', (hash, expected) => {
    expect(parseHash(hash, known)).toEqual(expected);
  });

  it.each(STEPS)('step %s is recognized', (step) => {
    expect(parseHash(`#/letter/М/${step}`, known)).toEqual({ screen: 'letter', letter: 'М', step });
  });

  it('the letter in the URL may be encoded and lowercase', () => {
    expect(parseHash(letterHref('ї', 'game'), known)).toEqual({ screen: 'letter', letter: 'Ї', step: 'game' });
    expect(parseHash('#/letter/%D0%AF/words', known)).toEqual({ screen: 'letter', letter: 'Я', step: 'words' });
  });

  it('unknown step → first step', () => {
    expect(parseHash('#/letter/А/xyz', known)).toEqual({ screen: 'letter', letter: 'А', step: 'upper' });
  });

  it('unknown letter → home', () => {
    expect(parseHash('#/letter/Q/upper', known)).toEqual({ screen: 'home' });
  });

  it('screen links', () => {
    expect(screenHref('home')).toBe('#/');
    expect(screenHref('lessons')).toBe('#/lessons');
    expect(screenHref('math')).toBe('#/math');
    expect(digitHref('3')).toBe('#/math/3');
    expect(parseHash(digitHref('3'), known)).toEqual({ screen: 'digit', digit: '3' });
  });
});

describe('reading with a letter: the links', () => {
  it('lead to each exercise with the letter (small, encoded)', () => {
    expect(readWithHref('Г')).toBe('#/reading/with/%D0%B3');
    expect(readWithHref('Г', 'ladder')).toBe('#/reading/ladder/with/%D0%B3');
    expect(readWithHref('Г', 'sylwords')).toBe('#/reading/words/with/%D0%B3');
    expect(readWithHref('Г', 'pictures')).toBe('#/reading/pictures/with/%D0%B3');
    expect(readWithHref('Г', 'sentences')).toBe('#/reading/sentences/with/%D0%B3');
    expect(readWithHref('Г', 'dictation')).toBe('#/reading/dictation/with/%D0%B3');
    for (const screen of ['reading', 'ladder', 'sylwords', 'pictures', 'sentences', 'dictation']) {
      expect(parseHash(readWithHref('Г', screen))).toEqual({ screen, letter: 'Г' });
    }
  });
});
