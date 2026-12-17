import { describe, expect, it } from 'vitest';
import { APP_NAME, SECTIONS, pageTitle, sectionOf } from '../../js/ui/sections.js';

describe('sections in the header', () => {
  it('letter screens belong to «Абетка», maths screens to «Математика»', () => {
    for (const screen of ['home', 'letter', 'lessons', 'reading', 'ladder', 'sylwords', 'pictures', 'sentences', 'dictation', 'pick', 'scriptfind', 'tongue']) expect(sectionOf(screen)).toBe('letters');
    for (const screen of ['math', 'digit', 'numline', 'examples', 'compare', 'bonds', 'schulte']) expect(sectionOf(screen)).toBe('math');
    expect(SECTIONS[sectionOf('math')].title).toBe('Математика');
  });

  it('settings and unknown screens show the general app name', () => {
    expect(sectionOf('settings')).toBe('app');
    expect(sectionOf(undefined)).toBe('app');
    expect(SECTIONS.app.title).toBe(APP_NAME);
  });

  it('page titles name what is open, the section and the app without repeats', () => {
    expect(pageTitle('digit', 'Цифра 3')).toBe('Цифра 3 · Математика · Першачок');
    expect(pageTitle('math')).toBe('Математика · Першачок');
    expect(pageTitle('home', 'Літери')).toBe('Літери · Абетка · Першачок');
    expect(pageTitle('settings', 'Налаштування')).toBe('Налаштування · Першачок');
  });
});
