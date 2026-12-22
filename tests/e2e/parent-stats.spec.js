import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures.js';
import { stubSpeech } from './helpers.js';

/** What a child has done, in the stores the app keeps. */
async function seed(page) {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('abetka-progress-v1', JSON.stringify({
      А: { upper: 3, lower: 3, game: [0, 1, 2, 3], upperTimes: 4, lowerTimes: 3 },
      М: { upper: 3, lower: 2, game: [0, 1, 2, 3], upperTimes: 2, lowerTimes: 2 },
      О: { upper: 2, lower: 0, game: [] },
    }));
    localStorage.setItem('abetka-reading-v1', JSON.stringify({ blend: 64, ladder: 7, sentences: 0 }));
    localStorage.setItem('abetka-script-find-v1', JSON.stringify({ letters: { Д: { right: 0, wrong: 3 }, А: { right: 4, wrong: 0 } }, rounds: 1 }));
    localStorage.setItem('abetka-tongue-v1', JSON.stringify({ done: { М: 2 } }));
    localStorage.setItem('abetka-math-v1', JSON.stringify({
      digits: { 1: { stars: 3, times: 2 } }, line: 6,
      examples: { solved: 20, firstTry: 9, best: 4 }, compare: { solved: 0, firstTry: 0, best: 0 }, bonds: { solved: 0, firstTry: 0, best: 0 },
      schulte: { 4: { done: 3, best: 41500 } },
    }));
  });
}

const row = (page, section, name) => page.locator(`section[aria-labelledby="${section}"] .stats-list > div`, { has: page.locator('dt', { hasText: new RegExp(`^${name}$`, 'u') }) }).locator('dd');

test.describe('for parents: the child’s progress (#/stats)', () => {
  test.beforeEach(async ({ page }) => { await stubSpeech(page); });

  test('opens from «Батькам»; the «Батькам» tab stays current; back leads to «Батькам»', async ({ page }) => {
    await page.goto('/#/parents');
    await page.getByRole('link', { name: '📊 Відкрити' }).click();
    await expect(page).toHaveURL(/#\/stats$/);
    await expect(page.getByRole('heading', { name: 'Успіхи дитини', level: 1 })).toBeVisible();
    await expect(page).toHaveTitle('Успіхи дитини · Батькам · Першачок');
    await expect(page.locator('[data-nav="parents"]')).toHaveAttribute('aria-current', 'page');
    await page.getByRole('link', { name: 'До розділу «Батькам»' }).click();
    await expect(page).toHaveURL(/#\/parents$/);
  });

  test('opens from «Твої успіхи» too', async ({ page }) => {
    await page.goto('/#/');
    await page.locator('#progress-counter').click();
    await page.getByRole('link', { name: '📊 Для батьків' }).click();
    await expect(page).toHaveURL(/#\/stats$/);
    await expect(page.locator('#progress-modal')).toBeHidden();
  });

  test('nothing done yet: says so, with a way to start', async ({ page }) => {
    await page.goto('/#/stats');
    await expect(page.locator('.stats-empty')).toContainText('Поки що немає даних');
    await expect(page.locator('.stats-tips')).toHaveCount(0);
    await page.getByRole('link', { name: 'Почати з першої літери' }).click();
    await expect(page).toHaveURL(/#\/$/);
  });

  test('tips first, then the numbers of each section', async ({ page }) => {
    await seed(page);
    await page.goto('/#/stats');
    await expect(page.locator('.stats-tips li')).toHaveText([
      'Доучіть почате: О — ще не всі кроки пройдено (обвести велику й маленьку, гра).',
      'Писані літери, які дитина плутає: Д. Повторіть їх у «Писаних літерах».',
      'Завдання «Приклади» поки даються важко: з першої спроби — 45 %. Покажіть на числовому промені, як рахувати.',
      'Склади вже йдуть добре — переходьте до слів («Драбинка», «По складах»).',
    ]);
    // tips, then the big numbers, then each section
    expect(await page.locator('#stats-body > *').evaluateAll((els) => els.map((e) => e.querySelector('h2')?.textContent || e.className)))
      .toEqual(['Що варто зробити', 'stats-tiles', 'Літери', 'Читання', 'Писані літери', 'Математика', 'Ще не пробували']);
    await expect(page.locator('.stats-tile')).toHaveText(['2/33літер вивчено', '64склади прочитано', '7слів прочитано', '20задач з математики']);
    // the letters as on the home screen: status and count, and they open the letter
    const chips = page.locator('.stats-letters .letter-chip-btn');
    await expect(chips).toHaveCount(33);
    await expect(chips.first()).toHaveAccessibleName('Літера А, пройдено, написано 3 рази');
    await expect(page.locator('.stats-letters .progress-partial')).toHaveText(['О']);
    await expect(row(page, 'stats-reading-title', 'Склади')).toHaveText('64 склади');
    // what is not tried yet is named once under the list, not a row of «0» or «—»
    await expect(row(page, 'stats-reading-title', 'Речення')).toHaveCount(0);
    await expect(page.locator('section[aria-labelledby="stats-reading-title"] .stats-untried')).toHaveText('Ще не пробували: Речення.');
    await expect(row(page, 'stats-reading-title', 'Чистомовки')).toHaveText('1 з 90');
    await expect(row(page, 'stats-script-title', 'Знайдено з першої спроби')).toHaveText('4 рази');
    await expect(row(page, 'stats-script-title', 'Плутає')).toHaveText('Д');
    await expect(row(page, 'stats-math-title', 'Цифри написано')).toHaveText('1 з 10');
    await expect(row(page, 'stats-math-title', 'Числовий промінь')).toHaveText('6 прикладів');
    await expect(row(page, 'stats-math-title', 'Приклади')).toHaveText('розв’язано 20 · з першої спроби 45 % · підряд без помилок 4');
    await expect(row(page, 'stats-math-title', 'Порівняння')).toHaveCount(0);
    await expect(page.locator('section[aria-labelledby="stats-math-title"] .stats-untried')).toContainText('Порівняння');
    // a section with nothing done is not drawn; it is named at the end
    await expect(page.locator('section[aria-labelledby="stats-untried-title"]')).toContainText('Письмо — коли дитина спробує');
    await expect(page.locator('.stats-list dd', { hasText: /^—$/ })).toHaveCount(0);
    await expect(row(page, 'stats-math-title', 'Таблиця Шульте 1–16')).toHaveText('3 рази · найкраще 42 с');
    await chips.first().click();
    await expect(page).toHaveURL(/#\/letter\//);
  });

  test('shows what was done just now (not a stale page)', async ({ page }) => {
    await seed(page);
    await page.goto('/#/stats');
    await expect(row(page, 'stats-reading-title', 'Слова')).toHaveText('7 слів');
    await page.evaluate(() => localStorage.setItem('abetka-reading-v1', JSON.stringify({ blend: 64, ladder: 8, sentences: 0 })));
    await page.reload();
    await expect(row(page, 'stats-reading-title', 'Слова')).toHaveText('8 слів');
  });

  test('on a phone the big numbers are two by two, and nothing sticks out', async ({ page }) => {
    await seed(page);
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto('/#/stats');
    const tops = await page.locator('.stats-tile').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
    expect(tops[0]).toBe(tops[1]);
    expect(tops[2]).toBeGreaterThan(tops[0]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  });

  test('with data: no serious accessibility violations', async ({ page }) => {
    await seed(page);
    await page.goto('/#/stats');
    await expect(page.locator('.stats-tips li').first()).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => `${v.id} ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
  });
});
