import { expect, test } from './fixtures.js';
import { stubSpeech } from './helpers.js';

// «Заняття на 5 хвилин» and the current lesson are for the day, not for one section: their cards stand on the homes of
// «Літери» and «Математика»; «Читання», whose tab opens an exercise, has two small buttons for them.
test.beforeEach(async ({ page }) => {
  await stubSpeech(page);
  await page.clock.install();
});

const card = (page) => page.locator('#home-daily');
const pill = (page) => page.getByRole('button', { name: /^☀️/ });
const lessonPill = (page) => page.getByRole('button', { name: /^📚 Урок/ });
const top = async (page, sel) => (await page.locator(sel).boundingBox()).y;

async function withLesson(page) {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    const lesson = { id: 'l1', name: 'Літери М, А', letters: ['М', 'А'], words: ['ма', 'мама'], parts: ['letters', 'pictures'] };
    localStorage.setItem('abetka-lessons-v1', JSON.stringify({ lessons: [lesson], activeId: 'l1', customWords: [] }));
  });
}

test('«Математика» has the card of the session too, as the one big button; back on «Літери» it is there again', async ({ page }) => {
  await page.goto('/#/math');
  await expect(page.locator('#screen-math').locator('#home-daily')).toBeVisible();
  await expect(card(page).locator('.daily-step b')).toHaveText(['Нова літера А', 'Лічба']);
  await expect(page.locator('#screen-math')).toHaveClass(/daily-first/);
  expect(await top(page, '#btn-daily-start')).toBeLessThan(await top(page, '#btn-math-continue'));
  await page.goto('/#/');
  await expect(page.locator('#screen-home').locator('#home-daily')).toBeVisible();
  await expect(page.locator('#screen-home')).toHaveClass(/daily-first/);
  await expect(page.locator('#screen-math')).not.toHaveClass(/daily-first/);
});

test('«Читання»: «☀️ Заняття на 5 хвилин» beside «Що читаємо» starts the session', async ({ page }) => {
  await page.goto('/#/reading/ladder');
  await expect(page.locator('#screen-ladder .letter-bar').getByRole('button', { name: '☀️ Заняття на 5 хвилин' })).toBeVisible();
  await expect(lessonPill(page)).toBeHidden();
  await pill(page).click();
  // the first step: the new letter, with the bar of the session
  await expect(page).toHaveURL(/#\/letter\/%D0%90\/upper$/);
  await expect(page.locator('#daily-bar')).toBeVisible();
  // another reading exercise, out of the session's steps: the button says how far the session is
  await page.goto('/#/reading/words');
  await expect(page.locator('#screen-sylwords').getByRole('button', { name: '☀️ Заняття на 5 хвилин' })).toBeVisible();
});

test('a step of the session open on «Читання»: its bar, no button', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    const date = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    localStorage.setItem('abetka-daily-v1', JSON.stringify({
      day: { date, started: true, baseline: { 'read:syllables': 0 }, steps: [{ id: 'read', icon: '🧲', title: 'Читаємо склади', why: 'З літер, які вже вивчили', href: '#/reading', key: 'read:syllables', more: 5 }] },
    }));
  });
  await page.goto('/#/reading');
  await expect(page.locator('#daily-bar')).toContainText('1 з 1 · Читаємо склади');
  await expect(pill(page)).toBeHidden();
  // another exercise is no step of it: the button is back
  await page.goto('/#/reading/ladder');
  await expect(page.locator('#daily-bar')).toBeHidden();
  await expect(pill(page)).toBeVisible();
});

test('a current lesson: its card on «Математика»; on «Читання» «📚 Урок «…»» goes on with the lesson', async ({ page }) => {
  await withLesson(page);
  await page.goto('/#/math');
  await expect(page.locator('#screen-math #home-lesson')).toBeVisible();
  await expect(page.locator('#home-lesson-title')).toHaveText('📚 Урок «Літери М, А»');
  // the maths «Продовжити» stays: the lesson is not about maths
  await expect(page.locator('#btn-math-continue')).toBeVisible();
  await page.goto('/#/reading/sentences');
  await expect(page.locator('#screen-sentences .letter-bar').getByRole('button', { name: '📚 Урок «Літери М, А»' })).toBeVisible();
  await lessonPill(page).click();
  await expect(page).toHaveURL(/#\/letter\//);
});
