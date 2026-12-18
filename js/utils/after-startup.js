/**
 * Work that can wait until the page is up: it runs at the first tap, click or key, or a moment after
 * the page has loaded, whichever comes first.
 *
 * The reading screen loads its letter sounds this way. Started at once, those requests and their
 * decoding come before the screen is painted, and Lighthouse counts them in the time to the main
 * content (LCP); the child cannot slide before seeing the screen anyway.
 */
export const STARTUP_DELAY_MS = 1000;

let done = false;
let armed = false;
const waiting = [];

function finish() {
  if (done) return;
  done = true;
  for (const fn of waiting.splice(0)) fn();
}

function arm() {
  if (armed) return;
  armed = true;
  for (const type of ['pointerdown', 'keydown', 'touchstart']) {
    window.addEventListener(type, finish, { capture: true, once: true, passive: true });
  }
  const later = () => setTimeout(finish, STARTUP_DELAY_MS);
  if (document.readyState === 'complete') later();
  else window.addEventListener('load', later, { once: true });
}

/** Runs fn after startup (at once when it is over, or outside a browser). */
export function afterStartup(fn) {
  if (done || typeof window === 'undefined' || typeof document === 'undefined') { fn(); return; }
  waiting.push(fn);
  arm();
}
