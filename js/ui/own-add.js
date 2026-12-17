/**
 * «✏️ Свої» on a reading exercise: a field to add an own syllable, word or sentence right there (it is read first),
 * and the way to the picker of all of them. The button `#btn-${id}-own` is in the exercise's top bar; the form goes
 * under the bar. onAdd(text) → { item, added } or { error }.
 */
export function createOwnAdd({ id, label, placeholder, pickHref, onAdd }) {
  const btn = document.getElementById(`btn-${id}-own`);
  const form = document.createElement('form');
  form.className = 'pick-form own-add-form';
  form.id = `${id}-own-form`;
  form.hidden = true;
  const labelEl = document.createElement('label');
  labelEl.className = 'own-label';
  labelEl.htmlFor = `${id}-own-input`;
  labelEl.textContent = label;
  const row = document.createElement('div');
  row.className = 'pick-form-row';
  const input = document.createElement('input');
  Object.assign(input, { id: `${id}-own-input`, type: 'text', placeholder, autocomplete: 'off', spellcheck: false });
  input.setAttribute('autocapitalize', 'off');
  input.setAttribute('enterkeyhint', 'done');
  const add = document.createElement('button');
  add.type = 'submit';
  add.className = 'ctrl-btn btn-secondary small';
  add.textContent = 'Додати';
  row.append(input, add);
  const status = document.createElement('div');
  status.className = 'own-status';
  status.id = `${id}-own-status`;
  status.setAttribute('role', 'status');
  status.hidden = true;
  const pick = document.createElement('a');
  pick.className = 'own-add-pick';
  pick.id = `${id}-own-pick`;
  pick.href = pickHref;
  pick.textContent = '📋 Вибрати зі списку';
  form.append(labelEl, row, status, pick);
  btn.closest('.trainer-top-bar').after(form);

  /** Opens (or closes) the field. */
  function toggle(open = form.hidden) {
    form.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    if (!open) status.hidden = true;
    if (open) input.focus();
  }

  btn.addEventListener('click', () => toggle());
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    const { item, added, error } = onAdd(text);
    status.hidden = false;
    status.classList.toggle('is-error', Boolean(error));
    if (error) {
      status.textContent = error;
      return;
    }
    input.value = '';
    status.textContent = added ? `Додано «${item}» — читаємо першим.` : `«${item}» уже є у твоїх — читаємо першим.`;
  });

  return {
    form,
    toggle,
    /** Out of a lesson, a letter or a single item there is nothing to add to: the button goes. */
    setAvailable(on) {
      btn.hidden = !on;
      if (!on && !form.hidden) toggle(false);
    },
  };
}
