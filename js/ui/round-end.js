/**
 * The end of a round of a reading exercise: not a new round by itself, but the choice of what next, in place of
 * «Далі» — «🔁 Ще склади» (or «Прочитати ще раз» when the round had all there are), «✏️ Вибрати свої…» and
 * «✔ Завершити». Made once per exercise, right before its «Далі» bar.
 */

/** Scrolls the page just enough for `el` to be seen above the tab bar. */
function keepVisible(el) {
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const tabH = document.querySelector('.tab-bar')?.offsetHeight || 0;
  const over = el.getBoundingClientRect().bottom - (window.innerHeight - tabH - 12);
  if (over > 0) window.scrollBy({ top: over, behavior: still ? 'auto' : 'smooth' });
}

/**
 * @param {object} o
 * @param {string} o.id — the prefix of the ids: `${id}-end`, `btn-${id}-again`, `${id}-end-pick`, `${id}-end-exit`
 * @param {HTMLElement} o.nextBtn — the exercise's «Далі»: its bar is hidden while the choice is shown
 * @param {string} o.more — «🔁 Ще склади»
 * @param {string} o.pick — «✏️ Вибрати свої склади»
 * @param {string|null} o.pickHref — where «pick» leads (null: it is a button, see onPick)
 * @param {() => void} o.onAgain — a new round
 * @param {() => void} [o.onPick] — «pick» as a button
 */
export function createRoundEnd({ id, nextBtn, more, pick, pickHref = null, onAgain, onPick }) {
  const controls = nextBtn.closest('.controls-bar');
  const box = document.createElement('div');
  box.className = 'round-end';
  box.id = `${id}-end`;
  box.hidden = true;
  box.setAttribute('role', 'group');
  box.setAttribute('aria-labelledby', `${id}-end-title`);
  const title = document.createElement('p');
  title.className = 'round-end-title';
  title.id = `${id}-end-title`;
  title.textContent = 'Що далі?';
  const actions = document.createElement('div');
  actions.className = 'round-end-actions';
  const again = document.createElement('button');
  again.type = 'button';
  again.className = 'ctrl-btn btn-next';
  again.id = `btn-${id}-again`;
  again.append(document.createElement('span'));
  const other = document.createElement(pickHref ? 'a' : 'button');
  other.className = 'ctrl-btn btn-secondary';
  other.id = `${id}-end-pick`;
  other.textContent = pick;
  if (pickHref) other.href = pickHref;
  else {
    other.type = 'button';
    other.addEventListener('click', () => onPick?.());
  }
  const exit = document.createElement('a');
  exit.className = 'ctrl-btn btn-secondary';
  exit.id = `${id}-end-exit`;
  exit.textContent = '✔ Завершити';
  exit.href = '#/';
  actions.append(again, other, exit);
  box.append(title, actions);
  controls.before(box);

  const show = (on) => {
    box.hidden = !on;
    controls.hidden = on;
  };
  again.addEventListener('click', () => {
    show(false);
    onAgain();
  });

  return {
    el: box,
    /** Shows the choice: allInRound — the round had all there are; exitHref — where «✔ Завершити» leads. */
    show({ allInRound = false, exitHref = '#/' } = {}) {
      again.querySelector('span').textContent = allInRound ? '🔁 Прочитати ще раз' : more;
      exit.href = exitHref;
      show(true);
      keepVisible(box);
    },
    hide: () => show(false),
    get shown() { return !box.hidden; },
  };
}
