/**
 * The exercise's settings (what to write, which letters, the order…) are for the grown-up: they fold into one line,
 * «⚙️ Літери · А · А–Я · 👀 Бачу», so the task comes first on the child's screen. A tap on the line opens them.
 *
 * Markup: <details class="ex-settings"><summary>…<span data-settings-sum></span></summary> … the groups … </details>.
 * The line names the pressed button of every group that is shown (a group hidden for this mode is left out) and follows
 * every change, whoever makes it (a tap, a route, a lesson).
 */

/** Is the element shown, as far as the settings go (a closed <details> hides everything, so it does not count)? */
function shownIn(el, root) {
  for (let e = el; e && e !== root; e = e.parentElement) {
    if (e.hidden || getComputedStyle(e).display === 'none') return false;
  }
  return true;
}

/** The text of the line: the pressed button of each group that is shown. */
export function settingsSummary(root) {
  return [...root.querySelectorAll('[role="group"]')]
    .filter((g) => shownIn(g, root))
    .map((g) => g.querySelector('[aria-pressed="true"]')?.textContent.trim())
    .filter(Boolean)
    .join(' · ');
}

/** Keeps the line of each folded settings block up to date. */
export function setupSettingsFold(doc = document) {
  for (const details of doc.querySelectorAll('details.ex-settings')) {
    const sum = details.querySelector('[data-settings-sum]');
    const update = () => {
      const text = settingsSummary(details);
      if (sum.textContent !== text) sum.textContent = text;
    };
    update();
    // childList: buttons drawn again (the clusters of «Будуємо збіг»)
    new MutationObserver(update).observe(details, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed', 'hidden', 'class'] });
  }
}
