import { expect, test } from '@playwright/test';
import { letterUrl, stubSpeech } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

test.describe('Навігація', () => {
  test('головна показує всі 33 літери, згруповані за НУШ і за алфавітом', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Обери літеру' })).toBeVisible();
    const chips = page.locator('#letter-groups-container .letter-chip-btn');
    await expect(chips).toHaveCount(33);
    await expect(page.locator('.letter-group-box')).toHaveCount(4);
    await page.locator('#screen-home [data-grouping="alphabet"]').click();
    await expect(page.locator('.letter-group-box')).toHaveCount(1);
    await expect(chips.first()).toHaveText('А');
    await expect(chips.last()).toHaveText('Я');
  });

  test('проходження всіх 5 кроків кнопкою «Далі»', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Літера М', exact: true }).click();
    await expect(page).toHaveURL(/#\/letter\/(М|%D0%9C)\/upper$/);
    await expect(page.locator('#active-letter-badge')).toHaveText('Мм');
    await expect(page.locator('#stepper .step[aria-current="step"]')).toHaveAttribute('data-step', 'upper');

    const flow = [
      ['#btn-next-stage-1', 'lower', '#heading-stage-2', 'Маленька літера «м»'],
      ['#btn-next-stage-2', 'forms', '#heading-stage-3', 'Усі 4 форми літери «Мм»'],
      ['#btn-next-forms', 'game', '#heading-game', 'Гра «Знайди пару»'],
      ['#btn-next-letter-game', 'words', '#heading-stage-4', /^Слово «/],
    ];
    for (const [button, step, heading, title] of flow) {
      await page.locator(button).click();
      await expect(page).toHaveURL(new RegExp(`/${step}$`));
      await expect(page.locator(heading)).toHaveText(title);
      await expect(page.locator(`.stage-panel[data-step="${step}"]`)).toBeVisible();
    }
    // Останній крок веде до наступної літери за програмою НУШ (М → Н)
    await expect(page.locator('#text-next-letter-words')).toHaveText('Наступна літера: Н');
    await page.locator('#btn-next-letter-words').click();
    await expect(page.locator('#active-letter-badge')).toHaveText('Нн');
    await expect(page).toHaveURL(/\/upper$/);
  });

  test('кроки можна відкрити напряму, а «Назад» у браузері повертає попередній крок', async ({ page }) => {
    await page.goto(letterUrl('Ш', 'forms'));
    await expect(page.locator('#active-letter-badge')).toHaveText('Шш');
    await expect(page.locator('#reference-grid .form-card')).toHaveCount(4);
    await page.locator('#stepper .step[data-step="game"]').click();
    await expect(page.locator('#heading-game')).toBeVisible();
    await page.goBack();
    await expect(page.locator('#panel-stage-3')).toBeVisible();
  });

  test('стрілки ◀ ▶ і клавіатура змінюють літеру, залишаючись на тому ж кроці', async ({ page }) => {
    await page.goto(letterUrl('А', 'lower'));
    await page.locator('#btn-next-letter').click();
    await expect(page.locator('#active-letter-badge')).toHaveText('Оо');
    await expect(page).toHaveURL(/\/lower$/);
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#active-letter-badge')).toHaveText('Аа');
    await page.locator('#btn-prev-letter').click();
    await expect(page.locator('#active-letter-badge')).toHaveText('ь'); // з першої літери — на останню (Ь)
  });

  test('невідома літера в адресі веде на головну', async ({ page }) => {
    await page.goto('/#/letter/Q/upper');
    await expect(page.locator('#screen-home')).toBeVisible();
  });

  test('«Продовжити» на головній повертає до останньої літери й кроку', async ({ page }) => {
    await page.goto(letterUrl('К', 'game'));
    await expect(page.locator('#heading-game')).toBeVisible();
    await page.getByRole('link', { name: 'Усі літери' }).click();
    const cont = page.locator('#btn-continue');
    await expect(cont).toContainText('літера «К»');
    await cont.click();
    await expect(page).toHaveURL(/\/game$/);
    await expect(page.locator('#active-letter-badge')).toHaveText('Кк');
  });
});
