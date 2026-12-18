import { test, expect } from './fixtures.js';
import { stubSpeech } from './helpers.js';

const tip = (page) => page.locator('#swipe-tip');

test.describe('the tip about swiping to a neighbour letter', () => {
  test.beforeEach(async ({ page }) => { await stubSpeech(page); });

  test('stands under the task on the letter screen until «Зрозуміло», then never again', async ({ page }) => {
    await page.goto('/#/letter/М/upper');
    await expect(tip(page)).toBeVisible();
    await expect(tip(page)).toContainText('Проведи пальцем ліворуч або праворуч');
    await expect(tip(page)).toBeInViewport();
    await page.getByRole('button', { name: 'Зрозуміло' }).click();
    await expect(tip(page)).toBeHidden();
    await page.reload();
    await expect(page.locator('#screen-letter')).toBeVisible();
    await expect(tip(page)).toBeHidden();
  });

  test('the first move to a neighbour letter by a key hides it for good', async ({ page }) => {
    await page.goto('/#/letter/М/upper');
    await expect(tip(page)).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(tip(page)).toBeHidden();
    await page.goto('/#/letter/А/upper');
    await expect(page.locator('#screen-letter')).toBeVisible();
    await expect(tip(page)).toBeHidden();
  });

  test('the settings no longer carry it', async ({ page }) => {
    await page.goto('/#/settings');
    await expect(page.locator('#screen-settings')).not.toContainText('Проведи пальцем');
  });
});
