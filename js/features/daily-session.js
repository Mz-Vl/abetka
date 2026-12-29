/**
 * «Заняття на 5 хвилин» on the page: the card on the home screen («☀️ Заняття на 5 хвилин», its steps and
 * «▶ Почати») and, while the session runs, its bar above an exercise that is one of its steps («☀️ Заняття · 1 з 4»).
 * When the step is done the bar offers the next one; after the last — «🎉 На сьогодні все!».
 *
 * The plan and «done» come from state/daily-session.js; this file only draws them and follows the route.
 */
import { DailySession } from '../state/daily-session.js';
import { dayKey, sessionProgressText } from '../data/daily-session.js';
import { pluralUk } from '../utils/plural.js';

const decode = (h) => { try { return decodeURIComponent(h); } catch { return h; } };

/** Is the route (a hash) the step's exercise? A letter's step is any of its screens («Велика», «Маленька», гра…). */
export function routeIsStep(hash, step) {
  const h = decode(hash);
  const href = decode(step.href);
  if (step.id === 'letter') return h.startsWith(href.replace(/upper$/, ''));
  // «Вимова»: its sound or cluster may follow in the address (#/speech/mirror/ш)
  if (step.id === 'speech') return h === href || h.startsWith(`${href}/`);
  return h === href;
}

/**
 * @param {object} o
 * @param {() => object} o.snapshot — the stores as data/daily-session.js wants them
 * @param {(href: string) => void} o.navigate
 * @param {() => Date} [o.now]
 */
export function createDailySession({ snapshot, navigate, now = () => new Date() }) {
  const $ = (id) => document.getElementById(id);
  const card = $('home-daily');
  const bar = $('daily-bar');
  let timer = null;

  const session = () => DailySession.today(snapshot(), dayKey(now()));

  function drawCard(s) {
    if (!card) return;
    card.hidden = !s.steps.length;
    $('home-daily-progress').textContent = s.finished ? '🎉 На сьогодні все!' : s.doneCount ? sessionProgressText(s.doneCount, s.steps.length) : `${s.steps.length} ${pluralUk(s.steps.length, ['коротка вправа', 'короткі вправи', 'коротких вправ'])}`;
    const list = $('home-daily-steps');
    list.replaceChildren(...s.steps.map((st) => {
      const li = document.createElement('li');
      li.className = `daily-step${st.done ? ' is-done' : ''}`;
      const icon = document.createElement('span');
      icon.className = 'daily-step-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = st.done ? '✅' : st.icon;
      const text = document.createElement('span');
      text.className = 'daily-step-text';
      const b = document.createElement('b');
      b.textContent = st.title;
      const why = document.createElement('small');
      why.textContent = st.why;
      text.append(b, why);
      li.append(icon, text);
      if (st.done) li.append(Object.assign(document.createElement('span'), { className: 'visually-hidden', textContent: ' — зроблено' }));
      return li;
    }));
    const btn = $('btn-daily-start');
    btn.hidden = s.finished;
    // while the session waits, it is the one big button of the home it stands on (see .daily-first)
    document.querySelectorAll('.section-home').forEach((home) => home.classList.toggle('daily-first', home.contains(card) && !card.hidden && !s.finished));
    btn.textContent = s.doneCount ? `▶ Продовжити · ${sessionProgressText(s.doneCount, s.steps.length)}` : '▶ Почати заняття';
  }

  function drawBar(s, hash) {
    const step = s.started ? s.steps.find((st) => routeIsStep(hash, st)) : null;
    bar.hidden = !step;
    clearInterval(timer);
    timer = null;
    if (!step) return;
    const index = s.steps.indexOf(step);
    $('daily-bar-progress').textContent = `${index + 1} з ${s.steps.length}`;
    $('daily-bar-title').textContent = step.title;
    bar.classList.toggle('is-done', step.done);
    const next = $('btn-daily-next');
    if (step.done) {
      next.hidden = false;
      next.textContent = s.current ? `Далі: ${s.current.title} ▸` : '🎉 На сьогодні все!';
      next.dataset.href = s.current ? s.current.href : '#/';
    } else {
      next.hidden = true;
      // the exercise counts as the child works: look again now and then while the step is not done
      timer = setInterval(() => {
        const again = session();
        if (again.steps[index]?.done) drawBar(again, location.hash);
      }, 1000);
    }
  }

  /** The small button of the session on «Читання»: while it waits and no step of it is open. */
  function drawPill(s) {
    const pill = $('btn-daily-pill');
    if (!pill) return;
    pill.hidden = !s.steps.length || s.finished || !bar.hidden;
    pill.textContent = s.doneCount ? `☀️ Продовжити заняття · ${sessionProgressText(s.doneCount, s.steps.length)}` : '☀️ Заняття на 5 хвилин';
  }

  function update(hash = location.hash, screen = '') {
    const s = session();
    if (screen === 'home' || screen === 'math') drawCard(s);
    drawBar(s, hash);
    drawPill(s);
  }

  const start = () => {
    DailySession.start();
    const s = session();
    if (s.current) navigate(s.current.href);
  };
  $('btn-daily-start')?.addEventListener('click', start);
  $('btn-daily-pill')?.addEventListener('click', start);
  $('btn-daily-next').addEventListener('click', (e) => {
    const href = e.currentTarget.dataset.href || '#/';
    if (href === '#/') DailySession.stop();
    navigate(href);
  });
  $('btn-daily-exit').addEventListener('click', () => {
    DailySession.stop();
    update();
  });

  return { update, reset: () => { DailySession.reset(); update(); } };
}
