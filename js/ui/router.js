/**
 * Маршрути застосунку (через # в адресі — працює на GitHub Pages без налаштувань сервера):
 *   #/                       — головна, вибір літери
 *   #/letter/<літера>/<крок> — екран літери; крок: upper | lower | forms | game | words
 *   #/lessons                — уроки
 *   #/settings               — налаштування
 */
export const STEPS = ['upper', 'lower', 'forms', 'game', 'words'];

export function parseHash(hash, isKnownLetter = () => true) {
  const raw = String(hash || '').replace(/^#/, '');
  let path = raw;
  try { path = decodeURIComponent(raw); } catch { /* залишаємо як є */ }
  const parts = path.split('/').filter(Boolean);
  if (parts[0] === 'lessons') return { screen: 'lessons' };
  if (parts[0] === 'settings') return { screen: 'settings' };
  if (parts[0] === 'letter' && parts[1]) {
    const letter = parts[1].toUpperCase();
    if (!isKnownLetter(letter)) return { screen: 'home' };
    const step = STEPS.includes(parts[2]) ? parts[2] : 'upper';
    return { screen: 'letter', letter, step };
  }
  return { screen: 'home' };
}

export function letterHref(letter, step = 'upper') {
  return `#/letter/${encodeURIComponent(letter)}/${step}`;
}

export function screenHref(screen) {
  return screen === 'home' ? '#/' : `#/${screen}`;
}

/** Перехід за адресою. replace — без нового запису в історії (свайп, стрілки). */
export function navigate(href, { replace = false } = {}) {
  if (location.hash === href) return false;
  if (replace) {
    history.replaceState(null, '', href);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    location.hash = href;
  }
  return true;
}
