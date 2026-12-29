/**
 * The app has sections, one for each tab: «Літери», «Читання», «Математика» and «Батькам» (what the grown-up sets up).
 * The header shows the section the child is in, with the tab's own name; a screen of no section shows the app name.
 */
export const APP_NAME = 'Першачок';

export const SECTIONS = {
  letters: { title: 'Літери', badge: 'Аа', tab: 'home' },
  reading: { title: 'Читання', badge: 'Ма', tab: 'reading' },
  math: { title: 'Математика', badge: '12', tab: 'math' },
  parents: { title: 'Батькам', badge: 'А1', tab: 'parents' },
  app: { title: APP_NAME, badge: 'А1', tab: null },
};

const SCREEN_SECTION = {
  home: 'letters', letter: 'letters', scriptfind: 'letters', similar: 'letters', write: 'letters', tongue: 'letters', speech: 'letters', speechmirror: 'letters', speechword: 'letters', speechcluster: 'letters', speechsound: 'letters',
  reading: 'reading', ladder: 'reading', sylwords: 'reading', pictures: 'reading', sentences: 'reading', dictation: 'reading', pick: 'reading', pickwords: 'reading', picksentences: 'reading',
  math: 'math', digits: 'math', digit: 'math', numline: 'math', count: 'math', neighbors: 'math', shapes: 'math', examples: 'math', compare: 'math', bonds: 'math', scales: 'math', schulte: 'math',
  parents: 'parents', own: 'parents', lessons: 'parents', settings: 'parents', stats: 'parents', voicecheck: 'parents', sounds: 'parents',
};

/** Section key for a router screen: 'letters', 'reading', 'math', 'parents' or 'app'. */
export function sectionOf(screen) {
  return SCREEN_SECTION[screen] || 'app';
}

/** Page title: "<what is open> · <section> · Першачок" without repeating the section. */
export function pageTitle(screen, detail = '') {
  const section = SECTIONS[sectionOf(screen)].title;
  const parts = [detail, section === APP_NAME ? '' : section, APP_NAME].filter(Boolean);
  return [...new Set(parts)].join(' · ');
}

/** The tab (its data-nav) that is current on a screen: the tab of the screen's section; none for a screen of no section. */
export function tabOf(screen) {
  return SECTIONS[sectionOf(screen)].tab;
}
