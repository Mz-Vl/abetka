import { expect, test } from './fixtures.js';
import { letterUrl, stubSpeech } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

const css = (loc, prop) => loc.evaluate((el, p) => getComputedStyle(el)[p], prop);
const theme = (page) => page.locator('html');
const BOARD_LIGHT = 'rgb(247, 248, 246)';
const BOARD_GREEN = 'rgb(29, 59, 47)';
const choice = (page, name) => page.getByRole('group', { name: 'Тема' }).getByRole('button', { name });

test.describe('dark theme: the green chalkboard', () => {
  test('follows the system by default: light stays the white board, dark is the green board', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    await expect(theme(page)).toHaveAttribute('data-theme', 'light');
    expect(await css(page.locator('body'), 'backgroundColor')).toBe(BOARD_LIGHT);
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#f7f8f6');
    // the system switches while the app is open: the board follows
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(theme(page)).toHaveAttribute('data-theme', 'dark');
    await expect.poll(() => css(page.locator('body'), 'backgroundColor')).toBe(BOARD_GREEN);
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#1d3b2f');
  });

  test('set before the first paint: no white flash on a dark system', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    // what <html> says at the moment the page's own module starts — before it has done anything
    await page.addInitScript(() => {
      document.addEventListener('readystatechange', () => {
        if (document.readyState === 'interactive') window.__themeAtParse = document.documentElement.dataset.theme;
      });
    });
    await page.goto('/');
    expect(await page.evaluate(() => window.__themeAtParse)).toBe('dark');
  });

  test('the settings: «Темна» and «Світла» win over the system and are kept; «Як у системі» follows it again', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/#/settings');
    await expect(choice(page, '🌗 Як у системі')).toHaveAttribute('aria-pressed', 'true');
    await choice(page, '🌙 Темна').click();
    await expect(choice(page, '🌙 Темна')).toHaveAttribute('aria-pressed', 'true');
    await expect(choice(page, '🌗 Як у системі')).toHaveAttribute('aria-pressed', 'false');
    await expect(theme(page)).toHaveAttribute('data-theme', 'dark');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('abetka-settings-v1')).theme)).toBe('dark');
    await page.reload();
    await expect(theme(page)).toHaveAttribute('data-theme', 'dark');
    await expect(choice(page, '🌙 Темна')).toHaveAttribute('aria-pressed', 'true');

    await page.emulateMedia({ colorScheme: 'dark' });
    await choice(page, '☀️ Світла').click();
    await expect(theme(page)).toHaveAttribute('data-theme', 'light');
    await page.reload();
    await expect(theme(page)).toHaveAttribute('data-theme', 'light');

    await choice(page, '🌗 Як у системі').click();
    await expect(theme(page)).toHaveAttribute('data-theme', 'dark');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(theme(page)).toHaveAttribute('data-theme', 'light');
  });

  test('on the green board: chalk text and outlines, a wooden frame, magnets keep their colours', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    expect(await css(page.locator('body'), 'color')).toBe('rgb(241, 245, 239)');
    const card = page.locator('#home-letters');
    expect(await css(card, 'backgroundColor')).toBe('rgb(36, 71, 58)');
    expect(await css(card, 'borderTopColor')).toBe('rgb(228, 236, 228)');
    expect(await css(page.locator('.app-bar'), 'borderBottomColor')).toBe('rgb(138, 101, 65)');
    expect(await css(page.locator('.tab-bar'), 'borderTopColor')).toBe('rgb(138, 101, 65)');
    // a blue button stays the blue magnet with white text («Далі» of a letter: on the homes today's session is the big
    // button for a new pupil)
    await page.goto(letterUrl('А', 'upper'));
    const btn = page.locator('#btn-next-stage-1');
    expect(await css(btn, 'backgroundColor')).toBe('rgb(30, 91, 184)');
    expect(await css(btn, 'color')).toBe('rgb(255, 255, 255)');
  });

  test('the paper stays light with dark ink: tracing, the forms, the game, script letters, picture cards', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    const PAPER = 'rgb(241, 238, 228)';
    await page.goto(letterUrl('А', 'upper'));
    expect(await css(page.locator('#screen-letter .canvas-wrapper').first(), 'backgroundColor')).toBe(PAPER);
    await page.goto(letterUrl('А', 'forms'));
    const form = page.locator('.form-card').first();
    expect(await css(form, 'backgroundColor')).toBe(PAPER);
    expect(await css(form.locator('.form-label'), 'color')).toBe('rgb(34, 40, 49)');
    await page.goto(letterUrl('А', 'game'));
    expect(await css(page.locator('.option-btn').first(), 'backgroundColor')).toBe(PAPER);
    await page.goto('/#/script');
    expect(await css(page.locator('.sf-tile').first(), 'backgroundColor')).toBe(PAPER);
    await page.goto('/#/math/line');
    expect(await css(page.locator('.line-canvas'), 'backgroundColor')).toBe('rgb(238, 241, 236)');
  });

  test('the paper keeps light tints when hovered, speaking, right or wrong: the dark letter stays readable', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    const lum = (rgb) => {
      const [r, g, b] = rgb.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((v) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const readable = async (loc, what, text = loc) => {
      const bg = lum(await css(loc, 'backgroundColor'));
      const ink = lum(await css(text, 'color'));
      expect(bg, `${what}: a light sheet`).toBeGreaterThan(0.6);
      expect((bg + 0.05) / (ink + 0.05), `${what}: ink on it`).toBeGreaterThan(4.5);
    };
    await page.goto(letterUrl('А', 'forms'));
    const form = page.locator('.form-card').nth(2);
    await form.hover();
    await readable(form, 'a hovered form card');
    await readable(form, 'the label on a hovered form card', form.locator('.form-label'));
    await form.evaluate((el) => el.classList.add('speaking-card'));
    await readable(form, 'a speaking form card');
    await page.goto(letterUrl('А', 'game'));
    const option = page.locator('.option-btn').first();
    await option.hover();
    await readable(option, 'a hovered game card');
    await option.evaluate((el) => el.classList.add('correct'));
    await readable(option, 'a right game card');
    await option.evaluate((el) => { el.classList.remove('correct'); el.classList.add('wrong'); });
    await readable(option, 'a wrong game card');
  });

  test('the light board is not changed by any of it', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    const card = page.locator('#home-letters');
    expect(await css(card, 'backgroundColor')).toBe('rgb(255, 255, 255)');
    expect(await css(card, 'borderTopColor')).toBe('rgb(34, 40, 49)');
    expect(await css(page.locator('.app-bar'), 'borderBottomColor')).toBe('rgb(197, 203, 209)');
    expect(await css(page.locator('.screen-title').first(), 'color')).toBe('rgb(30, 91, 184)');
    await page.goto(letterUrl('А', 'forms'));
    expect(await css(page.locator('.form-card').first(), 'backgroundColor')).toBe('rgb(255, 253, 248)');
    // the cards with a drawing stay white
    await page.goto(letterUrl('А', 'game'));
    expect(await css(page.locator('.option-btn').first(), 'backgroundColor')).toBe('rgb(255, 255, 255)');
    await page.goto('/#/script');
    expect(await css(page.locator('.sf-tile').first(), 'backgroundColor')).toBe('rgb(255, 255, 255)');
  });
});
