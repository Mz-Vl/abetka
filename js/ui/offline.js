/**
 * Work without the internet: registers the service worker (sw.js) and shows its state in the settings.
 *
 * Only the published site registers it: scripts/build-site.mjs adds ?v=<commit> to every module URL, and the worker
 * gets the list of files to keep. In development (no ?v=) nothing is registered, so a cache never hides a change.
 */
export const OFFLINE_TEXT = {
  saving: '⏳ Зберігаю застосунок на пристрій…',
  ready: '✅ Збережено на пристрої: працює й без інтернету.',
  unsupported: 'Цей браузер не вміє працювати без інтернету.',
  dev: 'Без інтернету працює опублікована версія сайту.',
  error: 'Не вдалося зберегти. Відкрийте застосунок ще раз, коли буде інтернет.',
};

/** The published build: its modules are loaded with ?v=<version>. */
export const isPublished = (moduleUrl) => /[?&]v=[^&]+/.test(moduleUrl);

/** What the settings say before the worker answers. */
export function initialOfflineState({ hasServiceWorker, published }) {
  if (!hasServiceWorker) return 'unsupported';
  if (!published) return 'dev';
  return 'saving';
}

export function setupOffline(statusEl, { moduleUrl = import.meta.url, nav = navigator } = {}) {
  const show = (state) => {
    if (!statusEl) return;
    statusEl.textContent = OFFLINE_TEXT[state];
    statusEl.dataset.state = state;
  };
  const state = initialOfflineState({ hasServiceWorker: 'serviceWorker' in nav, published: isPublished(moduleUrl) });
  show(state);
  if (state !== 'saving') return;
  // the worker becomes active only after every file is saved (install waits for them all)
  nav.serviceWorker.register('sw.js').catch(() => show('error'));
  nav.serviceWorker.ready.then(() => show('ready'));
}
