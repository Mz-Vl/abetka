/** Small DOM helpers. */

export const $ = (id) => document.getElementById(id);

/** Icon button: the label lives in aria-label (screen readers) and title (tooltip). */
export function setButtonLabel(btn, label) {
  if (!btn) return;
  // a button with a visible caption under its icon: the caption is its name (WCAG 2.5.3 «Label in Name»)
  const caption = btn.querySelector('.tool-label');
  if (caption) {
    caption.textContent = label;
    btn.removeAttribute('aria-label');
    btn.setAttribute('title', label);
    return;
  }
  btn.setAttribute('aria-label', label);
  btn.setAttribute('title', label);
}

/** Marks the active button of a toggle group via aria-pressed. */
export function setPressed(buttons, isActive) {
  buttons.forEach((b) => b.setAttribute('aria-pressed', String(isActive(b))));
}

/** How long a wrong answer stays red: about the length of its shake. */
export const WRONG_FLASH_MS = 450;
const wrongTimers = new WeakMap();

/**
 * A wrong answer: it shakes and goes red for a moment, then is a button like the others — the answers are not crossed
 * out one by one, so they cannot be guessed by elimination. A timer, not the end of the shake: with reduced motion
 * there is no animation to end.
 */
export function flashWrong(btn) {
  clearTimeout(wrongTimers.get(btn));
  btn.classList.remove('shake');
  void btn.offsetWidth; // restart the shake
  btn.classList.add('wrong', 'shake');
  wrongTimers.set(btn, setTimeout(() => btn.classList.remove('wrong', 'shake'), WRONG_FLASH_MS));
}
