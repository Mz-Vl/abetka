import { expect, test } from './fixtures.js';
import { stubSpeech } from './helpers.js';

// «Заняття на 5 хвилин»: a short session for the day, made of what the child mixes up and what was not practised.
test.beforeEach(async ({ page }) => {
  await stubSpeech(page);
  // the pause between tasks and the look at the counters (once a second) are moved on with runFor
  await page.clock.install();
});

const card = (page) => page.locator('#home-daily');
const bar = (page) => page.locator('#daily-bar');
const steps = (page) => card(page).locator('.daily-step b');
const top = async (page, sel) => (await page.locator(sel).boundingBox()).y;

/** Letters А and М learned, О started; И and Н mixed up in «Писані літери» twice. */
async function seed(page) {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('abetka-progress-v1', JSON.stringify({
      А: { upper: 3, lower: 3, game: [0, 1, 2, 3], upperTimes: 2, lowerTimes: 2 },
      М: { upper: 3, lower: 3, game: [0, 1, 2, 3], upperTimes: 1, lowerTimes: 1 },
      О: { upper: 1, lower: 0, game: [], upperTimes: 1 },
    }));
    localStorage.setItem('abetka-confusions-v1', JSON.stringify({ pairs: { ин: { script: 2, write: 0 } } }));
  });
}

/** Answers a task of «Схожі літери»: the first letter, and the other one if that was wrong; then the next task. */
async function answerSimilar(page) {
  const btns = page.locator('#sim-answers .sim-answer');
  await btns.first().click();
  if (!(await page.locator('#sim-answers .sim-answer.right').count())) await btns.nth(1).click();
  await expect(page.locator('#sim-answers .sim-answer.right')).toHaveCount(1);
  await page.clock.runFor(2500);
}

test.describe('«Заняття на 5 хвилин»', () => {
  test('a child who has done nothing: the first letter and counting; no bar before «Почати»', async ({ page }) => {
    await page.goto('/#/');
    await expect(card(page).getByRole('heading')).toHaveText('☀️ Заняття на 5 хвилин');
    await expect(page.locator('#home-daily-progress')).toHaveText('2 короткі вправи');
    await expect(steps(page)).toHaveText(['Нова літера А', 'Лічба']);
    // one big button: the session waits, so it goes first and «Почати з літери А» under it is a quiet one
    await expect(page.locator('#screen-home')).toHaveClass(/daily-first/);
    expect(await top(page, '#btn-daily-start')).toBeLessThan(await top(page, '#btn-continue'));
    await page.goto('/#/math/count');
    await expect(bar(page)).toBeHidden();
  });

  test('made of what the child mixes up and has not finished; «Почати» opens the first step with its bar', async ({ page }) => {
    await seed(page);
    await page.goto('/#/');
    await expect(steps(page)).toHaveText(['Схожі літери: И і Н', 'Доучимо літеру О', 'Читаємо склади', 'Лічба']);
    await expect(card(page).locator('.daily-step small').first()).toHaveText('Плутає їх в інших вправах');
    await page.getByRole('button', { name: '▶ Почати заняття' }).click();
    await expect(page).toHaveURL(/#\/similar\/(%D0%B8%D0%BD|ин)$/);
    await expect(bar(page)).toBeVisible();
    await expect(bar(page)).toContainText('☀️ Заняття 1 з 4 · Схожі літери: И і Н');
    await expect(page.locator('#btn-daily-next')).toBeHidden();
    // five answers: the step is done, the bar offers the next one
    for (let i = 0; i < 5; i++) await answerSimilar(page);
    await page.clock.runFor(1100);
    const next = page.getByRole('button', { name: 'Далі: Доучимо літеру О ▸' });
    await expect(next).toBeVisible();
    await next.click();
    await expect(page).toHaveURL(/#\/letter\/(%D0%9E|О)\/upper$/);
    await expect(bar(page)).toContainText('2 з 4 · Доучимо літеру О');
    // the bar stays on every screen of the letter
    await page.goto('/#/letter/%D0%9E/lower');
    await expect(bar(page)).toBeVisible();
    // the home card shows what is done
    await page.goto('/#/');
    await expect(page.locator('#home-daily-progress')).toHaveText('1 з 4');
    await expect(card(page).locator('.daily-step').first()).toHaveClass(/is-done/);
    await expect(card(page).locator('.daily-step').first()).toContainText('зроблено');
    await expect(page.getByRole('button', { name: '▶ Продовжити · 1 з 4' })).toBeVisible();
  });

  test('✕ leaves the session: no bar; the plan of the day stays the same after a reload', async ({ page }) => {
    await seed(page);
    await page.goto('/#/');
    await page.getByRole('button', { name: '▶ Почати заняття' }).click();
    await expect(bar(page)).toBeVisible();
    await page.getByRole('button', { name: 'Вийти із заняття' }).click();
    await expect(bar(page)).toBeHidden();
    await page.goto('/#/reading');
    await expect(bar(page)).toBeHidden();
    await page.goto('/#/');
    await page.reload();
    await expect(steps(page)).toHaveText(['Схожі літери: И і Н', 'Доучимо літеру О', 'Читаємо склади', 'Лічба']);
  });

  test('the last step done: «🎉 На сьогодні все!» leads home, where the card says so', async ({ page }) => {
    // today's session of one step, begun with no syllables read; five are read now
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      const d = new Date();
      const p = (n) => String(n).padStart(2, '0');
      const date = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
      localStorage.setItem('abetka-reading-v1', JSON.stringify({ blend: 5, ladder: 0, sentences: 0 }));
      localStorage.setItem('abetka-daily-v1', JSON.stringify({
        day: { date, started: true, baseline: { 'read:syllables': 0 }, steps: [{ id: 'read', icon: '🧲', title: 'Читаємо склади', why: 'З літер, які вже вивчили', href: '#/reading', key: 'read:syllables', more: 5 }] },
      }));
    });
    await page.goto('/#/reading');
    await expect(bar(page)).toContainText('1 з 1 · Читаємо склади');
    await page.getByRole('button', { name: '🎉 На сьогодні все!' }).click();
    await expect(page).toHaveURL(/#\/$/);
    await expect(page.locator('#home-daily-progress')).toHaveText('🎉 На сьогодні все!');
    await expect(page.locator('#btn-daily-start')).toBeHidden();
    await expect(card(page).locator('.daily-step')).toHaveClass([/is-done/]);
    // done for today: «Продовжити» is the big button again, on top
    await expect(page.locator('#screen-home')).not.toHaveClass(/daily-first/);
    expect(await top(page, '#btn-continue')).toBeLessThan(await top(page, '#home-daily'));
  });
});
