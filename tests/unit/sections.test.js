import { describe, expect, it } from 'vitest';
import { APP_NAME, SECTIONS, pageTitle, sectionOf, tabOf } from '../../js/ui/sections.js';

describe('sections: one for each tab', () => {
  it('every screen belongs to the section of its tab: «Літери», «Читання», «Математика» or «Батькам»', () => {
    for (const screen of ['home', 'letter', 'scriptfind', 'tongue', 'speech', 'speechmirror', 'speechword', 'speechcluster', 'speechsound']) expect(sectionOf(screen)).toBe('letters');
    for (const screen of ['reading', 'ladder', 'sylwords', 'pictures', 'sentences', 'dictation', 'pick', 'pickwords', 'picksentences']) expect(sectionOf(screen)).toBe('reading');
    for (const screen of ['math', 'digit', 'numline', 'count', 'neighbors', 'shapes', 'examples', 'compare', 'bonds', 'scales', 'schulte']) expect(sectionOf(screen)).toBe('math');
    // what the grown-up sets up
    for (const screen of ['parents', 'own', 'lessons', 'settings', 'stats', 'voicecheck']) expect(sectionOf(screen)).toBe('parents');
  });

  it('the header names a section exactly as its tab does', () => {
    expect([SECTIONS.letters, SECTIONS.reading, SECTIONS.math, SECTIONS.parents].map((s) => s.title))
      .toEqual(['Літери', 'Читання', 'Математика', 'Батькам']);
  });

  it('the current tab is the tab of the screen’s section; a screen of no section has none', () => {
    expect(tabOf('letter')).toBe('home');
    expect(tabOf('dictation')).toBe('reading');
    expect(tabOf('schulte')).toBe('math');
    expect(tabOf('stats')).toBe('parents');
    expect(tabOf(undefined)).toBeNull();
    expect(sectionOf(undefined)).toBe('app');
    expect(SECTIONS.app.title).toBe(APP_NAME);
  });

  it('page titles name what is open, the section and the app without repeats', () => {
    expect(pageTitle('digit', 'Цифра 3')).toBe('Цифра 3 · Математика · Першачок');
    expect(pageTitle('math')).toBe('Математика · Першачок');
    expect(pageTitle('home', 'Літери')).toBe('Літери · Першачок');
    expect(pageTitle('settings', 'Налаштування')).toBe('Налаштування · Батькам · Першачок');
    expect(pageTitle(undefined, 'Щось')).toBe('Щось · Першачок');
  });
});
