/**
 * The light or dark board. The choice ('auto' — as the system, 'light', 'dark') is a setting; what is shown is set as
 * data-theme="light|dark" on <html>, so the CSS needs one rule set per theme. index.html sets it before the first paint
 * (no light flash); this module keeps it in step with the setting and, on 'auto', with the system.
 */
export const THEMES = ['auto', 'light', 'dark'];
/** The bar colour of the browser on a phone, the same as the board. */
export const THEME_COLOR = { light: '#f7f8f6', dark: '#1d3b2f' };

const darkQuery = () => window.matchMedia?.('(prefers-color-scheme: dark)');

/** What is shown for a choice: 'light' or 'dark'. */
export function resolveTheme(choice, systemDark = false) {
  if (choice === 'light' || choice === 'dark') return choice;
  return systemDark ? 'dark' : 'light';
}

let current = 'auto';
let listening = false;

function paint() {
  const theme = resolveTheme(current, Boolean(darkQuery()?.matches));
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme]);
  return theme;
}

/** Shows the chosen theme and follows the system while the choice is 'auto'. Returns 'light' or 'dark'. */
export function applyTheme(choice) {
  current = THEMES.includes(choice) ? choice : 'auto';
  if (!listening) {
    darkQuery()?.addEventListener?.('change', () => paint());
    listening = true;
  }
  return paint();
}
