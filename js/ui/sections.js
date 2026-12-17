/**
 * The app has sections («Абетка», «Математика»); the header shows the section the child is in.
 * Screens that belong to no section (settings, the first load) show the general app name.
 */
export const APP_NAME = 'Першачок';

export const SECTIONS = {
  letters: { title: 'Абетка', badge: 'Аа', label: 'Абетка' },
  math: { title: 'Математика', badge: '12', label: 'Математика' },
  app: { title: APP_NAME, badge: 'А1', label: APP_NAME },
};

const SCREEN_SECTION = {
  home: 'letters', letter: 'letters', lessons: 'letters', reading: 'letters', ladder: 'letters', sylwords: 'letters', pictures: 'letters', sentences: 'letters', dictation: 'letters', pick: 'letters', pickwords: 'letters', picksentences: 'letters', scriptfind: 'letters', tongue: 'letters',
  math: 'math', digit: 'math', numline: 'math', count: 'math', neighbors: 'math', shapes: 'math', examples: 'math', compare: 'math', bonds: 'math', scales: 'math', schulte: 'math',
};

/** Section key for a router screen: 'letters', 'math' or 'app'. */
export function sectionOf(screen) {
  return SCREEN_SECTION[screen] || 'app';
}

/** Page title: "<what is open> · <section> · Першачок" without repeating the section. */
export function pageTitle(screen, detail = '') {
  const section = SECTIONS[sectionOf(screen)].title;
  const parts = [detail, section === APP_NAME ? '' : section, APP_NAME].filter(Boolean);
  return [...new Set(parts)].join(' · ');
}
