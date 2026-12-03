/** Дрібні помічники для роботи з DOM. */

export const $ = (id) => document.getElementById(id);

/** Кнопка-іконка: підпис живе в aria-label (для екранного читача) і title (спливна підказка). */
export function setButtonLabel(btn, label) {
  if (!btn) return;
  btn.setAttribute('aria-label', label);
  btn.setAttribute('title', label);
}

/** Позначає активну кнопку в групі-перемикачі через aria-pressed. */
export function setPressed(buttons, isActive) {
  buttons.forEach((b) => b.setAttribute('aria-pressed', String(isActive(b))));
}
