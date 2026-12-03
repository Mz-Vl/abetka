/** Small DOM helpers. */

export const $ = (id) => document.getElementById(id);

/** Icon button: the label lives in aria-label (screen readers) and title (tooltip). */
export function setButtonLabel(btn, label) {
  if (!btn) return;
  btn.setAttribute('aria-label', label);
  btn.setAttribute('title', label);
}

/** Marks the active button of a toggle group via aria-pressed. */
export function setPressed(buttons, isActive) {
  buttons.forEach((b) => b.setAttribute('aria-pressed', String(isActive(b))));
}
