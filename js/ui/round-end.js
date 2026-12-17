/**
 * The end of a round of a reading exercise: not a new round by itself, but the choice of what next, in place of
 * «Далі» — «🔁 Ще склади» (or «Прочитати ще раз» when the round had all there are), «✏️ Вибрати свої…» and
 * «✔ Завершити». Above it the child says how it went: «😊 Легко» or «💪 Ще тренуюся» (one answer a round, which
 * can be changed). Made once per exercise, right before its «Далі» bar.
 */

/** The child's answers: [answer, the button's text]. */
const RATE_ANSWERS = [['easy', '😊 Легко'], ['practice', '💪 Ще тренуюся']];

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
 * @param {(answer: 'easy'|'practice', previous: string|null) => void} [o.onRate] — the child's answer to «Як тобі
 *   було?»; previous — the answer it replaces in this round
 */
export function createRoundEnd({ id, nextBtn, more, pick, pickHref = null, onAgain, onPick, onRate }) {
  const controls = nextBtn.closest('.controls-bar');
  const box = document.createElement('div');
  box.className = 'round-end';
  box.id = `${id}-end`;
  box.hidden = true;
  box.setAttribute('role', 'group');
  box.setAttribute('aria-labelledby', `${id}-end-title`);
  // «Як тобі було?»: the child's own answer
  const rate = document.createElement('div');
  rate.className = 'round-rate';
  rate.setAttribute('role', 'group');
  rate.setAttribute('aria-labelledby', `${id}-rate-title`);
  const rateTitle = document.createElement('p');
  rateTitle.className = 'round-end-title';
  rateTitle.id = `${id}-rate-title`;
  rateTitle.textContent = 'Як тобі було?';
  const rateActions = document.createElement('div');
  rateActions.className = 'round-end-actions round-rate-actions';
  let rated = null;
  const rateBtns = RATE_ANSWERS.map(([answer, text]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ctrl-btn btn-secondary rate-btn';
    b.id = `${id}-rate-${answer}`;
    b.textContent = text;
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => {
      if (rated === answer) return;
      const previous = rated;
      rated = answer;
      for (const x of rateBtns) x.setAttribute('aria-pressed', String(x === b));
      onRate?.(answer, previous);
    });
    return b;
  });
  rateActions.append(...rateBtns);
  rate.append(rateTitle, rateActions);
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
  box.append(rate, title, actions);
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
      // a new round: no answer yet
      rated = null;
      for (const x of rateBtns) x.setAttribute('aria-pressed', 'false');
      show(true);
      keepVisible(box);
    },
    hide: () => show(false),
    get shown() { return !box.hidden; },
  };
}
