import { expect, test } from './fixtures.js';
import { letterUrl, stubSpeech, watchWordAndOpenTrace, toLetterBar } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

test.describe('Navigation', () => {
  test('home shows all 33 letters grouped by NUSH and alphabetically', async ({ page }) => {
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

  test('walks through the steps with the stepper and the Next button', async ({ page }) => {
    await page.clock.install();
    await page.goto('/');
    await page.getByRole('link', { name: 'Літера М', exact: true }).click();
    await expect(page).toHaveURL(/#\/letter\/(М|%D0%9C)\/upper$/);
    await expect(page.locator('#active-letter-badge')).toHaveText('Мм');
    await expect(page.locator('#stepper .step[aria-current="step"]')).toHaveAttribute('data-step', 'upper');

    // the letter steps are guided (morph → strokes → trace, see guided-order.spec.js): "Next" stays in the step
    await expect(page.locator('#text-next-stage-1')).toHaveText('Далі: Штрихи');
    await page.locator('#stepper .step[data-step="lower"]').click();
    await expect(page).toHaveURL(/\/lower$/);
    await expect(page.locator('#heading-stage-2')).toHaveText('Маленька літера «м»');
    await page.locator('#stepper .step[data-step="forms"]').click();
    await expect(page).toHaveURL(/\/forms$/);
    await expect(page.locator('#heading-stage-3')).toHaveText('Усі 4 форми літери «Мм»');

    const flow = [
      ['#btn-next-forms', 'game', '#heading-game', 'Гра «Знайди пару»'],
      ['#btn-next-letter-game', 'words', '#heading-stage-4', /^Слово «/],
    ];
    for (const [button, step, heading, title] of flow) {
      await page.locator(button).click();
      await expect(page).toHaveURL(new RegExp(`/${step}$`));
      await expect(page.locator(heading)).toHaveText(title);
      await expect(page.locator(`.stage-panel[data-step="${step}"]`)).toBeVisible();
    }
    // The words step is guided too: watch the word, then trace; after the last word the next letter in NUSH order (М → Н)
    await expect(page.locator('#text-next-letter-words')).toHaveText('Далі: Обведи');
    await page.locator('#word-picker .word-chip').last().click();
    await watchWordAndOpenTrace(page);
    await expect(page.locator('#text-next-letter-words')).toHaveText('Наступна літера: Н');
    await page.locator('#btn-next-letter-words').click();
    await expect(page.locator('#active-letter-badge')).toHaveText('Нн');
    await expect(page).toHaveURL(/\/upper$/);
  });

  test('steps open via deep link and browser Back returns to the previous step', async ({ page }) => {
    await page.goto(letterUrl('Ш', 'forms'));
    await expect(page.locator('#active-letter-badge')).toHaveText('Шш');
    await expect(page.locator('#reference-grid .form-card')).toHaveCount(4);
    await page.locator('#stepper .step[data-step="game"]').click();
    await expect(page.locator('#heading-game')).toBeVisible();
    await page.goBack();
    await expect(page.locator('#panel-stage-3')).toBeVisible();
  });

  test('◀ ▶ buttons and arrow keys change the letter and keep the step', async ({ page }) => {
    await page.goto(letterUrl('А', 'lower'));
    await toLetterBar(page);
    await page.locator('#btn-next-letter').click();
    await expect(page.locator('#active-letter-badge')).toHaveText('Оо');
    await expect(page).toHaveURL(/\/lower$/);
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#active-letter-badge')).toHaveText('Аа');
    await toLetterBar(page);
    await page.locator('#btn-prev-letter').click();
    await expect(page.locator('#active-letter-badge')).toHaveText('ь'); // wraps from the first letter to the last one (Ь)
  });

  test('an unknown letter in the URL leads home', async ({ page }) => {
    await page.goto('/#/letter/Q/upper');
    await expect(page.locator('#screen-home')).toBeVisible();
  });

  test('Continue on home returns to the last letter and step', async ({ page }) => {
    await page.goto(letterUrl('К', 'game'));
    await expect(page.locator('#heading-game')).toBeVisible();
    await toLetterBar(page);
    await page.getByRole('link', { name: 'Усі літери' }).click();
    const cont = page.locator('#btn-continue');
    await expect(cont).toContainText('літера «К»');
    await cont.click();
    await expect(page).toHaveURL(/\/game$/);
    await expect(page.locator('#active-letter-badge')).toHaveText('Кк');
  });
});

test.describe('Tab bar', () => {
  test('four tabs: three for the child and «Батькам»; switches sections and marks the current tab', async ({ page }) => {
    await page.goto('/#/');
    const tabs = page.getByRole('navigation', { name: 'Розділи' });
    await expect(tabs.getByRole('link')).toHaveText(['Літери', 'Читання', 'Математика', 'Батькам']);
    await expect(tabs.getByRole('link', { name: 'Літери' })).toHaveAttribute('aria-current', 'page');

    await tabs.getByRole('link', { name: 'Читання' }).click();
    await expect(page).toHaveURL(/#\/reading$/);
    await expect(tabs.getByRole('link', { name: 'Читання' })).toHaveAttribute('aria-current', 'page');
    // every reading exercise keeps the reading tab current
    await page.locator('.screen:not([hidden]) .reading-mode', { hasText: 'Драбинка' }).click();
    await expect(page).toHaveURL(/#\/reading\/ladder$/);
    await expect(tabs.getByRole('link', { name: 'Читання' })).toHaveAttribute('aria-current', 'page');
    await expect(tabs.getByRole('link', { name: 'Літери' })).not.toHaveAttribute('aria-current', 'page');

    await tabs.getByRole('link', { name: 'Батькам' }).click();
    await expect(page).toHaveURL(/#\/parents$/);
    await expect(page.getByRole('heading', { name: 'Батькам', level: 1 })).toBeVisible();
    await expect(tabs.getByRole('link', { name: 'Батькам' })).toHaveAttribute('aria-current', 'page');
  });

  test('«Батькам» leads to the progress, the own lists, the sounds of «Вимова», the lessons, the settings and the voice check; the tab stays current there and «Назад» leads back', async ({ page }) => {
    await page.goto('/#/parents');
    const tabs = page.getByRole('navigation', { name: 'Розділи' });
    for (const [link, url, heading] of [
      ['📊 Відкрити', /#\/stats$/, 'Успіхи дитини'],
      ['✏️ Додати', /#\/own$/, 'Свої склади й слова'],
      ['🗣 Обрати', /#\/sounds$/, 'Звуки для «Вимови»'],
      ['📚 Уроки', /#\/lessons$/, 'Уроки'],
      ['⚙️ Змінити', /#\/settings$/, 'Налаштування'],
      ['🔊 Перевірити', /#\/voice-check$/, null],
    ]) {
      await page.goto('/#/parents');
      await page.getByRole('link', { name: link }).click();
      await expect(page).toHaveURL(url);
      if (heading) await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
      await expect(tabs.getByRole('link', { name: 'Батькам' })).toHaveAttribute('aria-current', 'page');
      if (!heading) continue;
      await page.locator('.screen:not([hidden])').getByRole('link', { name: 'До розділу «Батькам»' }).click();
      await expect(page).toHaveURL(/#\/parents$/);
    }
  });

  test('the settings hold only what is set once: no progress, no own lists, no tips', async ({ page }) => {
    await page.goto('/#/settings');
    const settings = page.locator('#screen-settings');
    await expect(settings.locator('.setting-name')).toHaveText(['Озвучення', 'Швидкість анімації', 'Порядок літер', 'Тема', 'Без інтернету', 'Перевірка письма', 'Зразки письма', 'Прогрес']);
    await expect(settings.getByRole('textbox')).toHaveCount(0);
    await expect(settings.getByRole('link', { name: '📊 Відкрити' })).toHaveCount(0);
  });

  test('the reading screens have no button back to the letters: the reading tab is their home', async ({ page }) => {
    for (const url of ['/#/reading', '/#/reading/ladder', '/#/reading/words', '/#/reading/pictures', '/#/reading/sentences', '/#/reading/dictation']) {
      await page.goto(url);
      await expect(page.locator('.screen:not([hidden]) .letter-bar a[href="#/"]')).toHaveCount(0);
    }
  });

  test('keeps "Letters" highlighted while a letter is open', async ({ page }) => {
    await page.goto('/#/letter/М/upper');
    const tabs = page.getByRole('navigation', { name: 'Розділи' });
    await expect(tabs.getByRole('link', { name: 'Літери' })).toHaveAttribute('aria-current', 'page');
  });

  test('settings no longer offer a grid style', async ({ page }) => {
    await page.goto('/#/settings');
    await expect(page.locator('[data-grid]')).toHaveCount(0);
  });
});

test.describe('App shell: section name and the tab bar', () => {
  test('the header names the section as its tab does, with the app name under it', async ({ page }) => {
    await page.goto('/');
    const title = page.locator('#brand-title');
    await expect(title).toHaveText('Літери');
    await expect(page.locator('.brand-subtitle')).toHaveText('Першачок');
    await page.locator('[data-nav="math"]').click();
    await expect(title).toHaveText('Математика');
    await expect(page.locator('#brand-badge')).toHaveText('12');
    await page.getByRole('link', { name: 'Цифри', exact: true }).click();
    await expect(title).toHaveText('Математика');
    await page.getByRole('link', { name: 'Цифра 3, три' }).click();
    await expect(title).toHaveText('Математика');
    await page.locator('[data-nav="reading"]').click();
    await expect(title).toHaveText('Читання');
    await expect(page).toHaveTitle('Склади · Читання · Першачок');
    // the letter counter belongs to «Літери» only
    await expect(page.locator('#progress-counter')).toBeHidden();
    await page.locator('[data-nav="parents"]').click();
    await expect(title).toHaveText('Батькам');
    await page.getByRole('link', { name: '⚙️ Змінити' }).click();
    await expect(title).toHaveText('Батькам');
    await expect(page).toHaveTitle('Налаштування · Батькам · Першачок');
  });

  for (const width of [320, 375, 390]) {
    test(`all tabs fit in one row at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 });
      await page.goto('/');
      const tabs = page.locator('.tab-bar [data-nav]');
      await expect(tabs).toHaveCount(4);
      const boxes = await tabs.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));
      for (const box of boxes) expect(box.top).toBe(boxes[0].top);
      // every label is shown in full, not cut with an ellipsis
      const cut = await tabs.evaluateAll((els) => els.filter((el) => {
        const span = el.querySelector('span');
        return span.scrollWidth > span.clientWidth;
      }).length);
      expect(cut).toBe(0);
    });
  }
});
