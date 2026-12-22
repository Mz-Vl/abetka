import { expect, settled, test } from './fixtures.js';
import { spoken, stubSpeech, settings } from './helpers.js';

const ABC = ['А', 'Б', 'В', 'Г', 'Ґ', 'Д', 'Е', 'Є', 'Ж', 'З', 'И', 'І', 'Ї', 'Й', 'К', 'Л', 'М', 'Н', 'О', 'П', 'Р', 'С', 'Т', 'У', 'Ф', 'Х', 'Ц', 'Ч', 'Ш', 'Щ', 'Ь', 'Ю', 'Я'];
const SF = '/#/script';

test.beforeEach(async ({ page }) => {
  await stubSpeech(page);
  // the pause before the next question is skipped with runFor
  await page.clock.install();
});

const tiles = (page) => page.locator('#sf-grid .sf-tile');
const tile = (page, l) => page.locator(`#sf-grid .sf-tile[data-letter="${l}"]`);
const hint = (page) => page.locator('#hint-text-sf');
const layout = (page) => tiles(page).evaluateAll((els) => els.map((el) => el.dataset.letter));
/** The asked letter (capital), read from the printed one shown. */
const asked = async (page) => (await page.locator('#sf-target').textContent())[0].toUpperCase();
const wrongFor = (l) => (l === 'П' ? 'Н' : 'П');
/** Finds the asked letter and waits for the next question. */
async function findAsked(page) {
  const l = await asked(page);
  await tile(page, l).click();
  await page.clock.runFor(1500);
  return l;
}

test.describe('Letters: find a script letter', () => {
  test('opens from the home screen: the script alphabet in pairs, a letter asked aloud', async ({ page }) => {
    await page.goto('/#/');
    await expect(page.locator('#sf-count-home')).toBeHidden();
    await page.locator('#btn-open-sf').click();
    await settled(page); // the exercise loads when its screen first opens
    await expect(page).toHaveURL(/#\/script$/);
    await expect(page.getByRole('heading', { name: 'Знайди писану літеру' })).toBeVisible();
    await expect(page.locator('[data-nav="home"]')).toHaveAttribute('aria-current', 'page');
    await expect(page).toHaveTitle('Писані літери · Літери · Першачок');
    await expect(tiles(page)).toHaveCount(33);
    expect(await layout(page)).toEqual(ABC);
    await expect(tile(page, 'Н').locator('svg')).toHaveCount(2);
    // the tiles do not tell the answer
    const labels = await tiles(page).evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')));
    expect(labels[17]).toBe('Писана літера 18');
    const l = await asked(page);
    await expect(page.locator('#sf-target')).toHaveText(`${l}${l.toLowerCase()}`);
    await expect(page.locator('#sf-count')).toHaveText('0 / 33');
    await expect(hint(page)).toHaveText(`Знайди писану «${l}${l.toLowerCase()}»`);
    await expect.poll(() => spoken(page)).toMatch(/Знайди (букву|знак)/);
  });

  test('a right tap: green, praised, counted; the next letter comes on its own', async ({ page }) => {
    await page.goto(SF);
    const l = await asked(page);
    await tile(page, l).click();
    await expect(tile(page, l)).toHaveClass(/right/);
    await expect(tile(page, l)).toHaveClass(/printed/); // it shows its printed form
    await expect(hint(page)).toHaveText(`Так! Це «${l}${l.toLowerCase()}» ⭐`);
    await expect.poll(() => spoken(page)).toContain('Так! | Це ');
    await expect(page.locator('#sf-count')).toHaveText('1 / 33');
    await page.clock.runFor(1500);
    await expect(tile(page, l)).not.toHaveClass(/right|printed/);
    const next = await asked(page);
    expect(next).not.toBe(l);
    await expect(hint(page)).toHaveText(new RegExp(`^Знайди писану «${next}`));
    await page.goto('/#/');
    await expect(page.locator('#sf-count-home')).toHaveText('⭐ 1');
  });

  test('what to find and the answer to a tap stay in sight at the bottom of the table; the question is not shown twice', async ({ page }) => {
    await page.goto(SF);
    const l = await asked(page);
    // the question is in the sticky row only: no second «Знайди писану …» under the table
    await expect(page.locator('#hint-sf')).toBeHidden();
    await expect(hint(page)).toHaveText(`Знайди писану «${l}${l.toLowerCase()}»`);
    const w = l === 'Я' ? 'Ю' : 'Я'; // the last tile: far down on a phone
    await tile(page, w).scrollIntoViewIfNeeded();
    await tile(page, w).click();
    const bar = page.locator('.sf-sticky');
    await expect(page.locator('#hint-sf')).toBeVisible();
    await expect(bar.locator('#hint-sf')).toContainText(`Шукай «${l}${l.toLowerCase()}»`);
    // the row is on the screen, right under the header, with the tapped tile
    const header = await page.locator('.app-bar').boundingBox();
    const box = await bar.boundingBox();
    const view = page.viewportSize();
    expect(box.y).toBeGreaterThanOrEqual(header.y + header.height - 1);
    expect(box.y + box.height).toBeLessThanOrEqual(view.height);
    await expect(page.locator('#sf-target')).toBeInViewport();
    await expect(tile(page, w)).toBeInViewport();
    // the next question hides the answer line again
    await tile(page, l).click();
    await page.clock.runFor(1500);
    await expect(page.locator('#hint-sf')).toBeHidden();
  });

  test('a wrong tap shows its printed form and says it; the asked letter pulses, then comes again later', async ({ page }) => {
    await page.goto(SF);
    const l = await asked(page);
    const w = wrongFor(l);
    await tile(page, w).click();
    await expect(tile(page, w)).toHaveClass(/wrong/);
    await expect(tile(page, w)).toHaveClass(/printed/);
    const color = await tile(page, w).locator('path').first().getAttribute('stroke');
    await expect(hint(page)).toHaveText(`Це «${w}${w.toLowerCase()}». Шукай «${l}${l.toLowerCase()}».`);
    await expect.poll(() => spoken(page)).toContain(`Це буква ${w === 'П' ? 'Пе' : 'Ен'}.`);
    await page.clock.runFor(800);
    expect(await tile(page, w).locator('path').first().getAttribute('stroke')).toBe('#334155'); // printed now
    await page.clock.runFor(1500);
    await expect(tile(page, w)).not.toHaveClass(/printed/); // and script again
    expect(await tile(page, w).locator('path').first().getAttribute('stroke')).toBe('#1d4ed8');
    expect(color).not.toBe('#334155');
    await expect(tile(page, l)).not.toHaveClass(/nudge/);
    await tile(page, w).click();
    await expect(tile(page, l)).toHaveClass(/nudge/);
    await tile(page, l).click();
    await page.clock.runFor(1500);
    await expect(page.locator('#sf-count')).toHaveText('1 / 33');
    // two more questions, then the missed letter again
    await findAsked(page);
    await findAsked(page);
    expect(await asked(page)).toBe(l);
    await page.goto('/#/');
    // the letters mixed up are told to the grown-up in «Успіхи дитини», after a few misses (tests/e2e/parent-stats.spec.js)
    await expect(page.locator('#sf-count-home')).toHaveText('⭐ 2');
  });

  test('only capitals or only small letters; the choice is kept', async ({ page }) => {
    await page.goto(SF);
    await (await settings(page)).getByRole('button', { name: 'А', exact: true }).click();
    await expect((await settings(page)).getByRole('button', { name: 'А', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(tile(page, 'Б').locator('svg')).toHaveCount(1);
    let l = await asked(page);
    await expect(page.locator('#sf-target')).toHaveText(l);
    await expect(hint(page)).toHaveText(`Знайди писану «${l}»`);
    if (l !== 'Ь') await expect.poll(() => spoken(page)).toContain('Знайди велику ');

    await (await settings(page)).getByRole('button', { name: 'а', exact: true }).click();
    l = await asked(page);
    await expect(page.locator('#sf-target')).toHaveText(l.toLowerCase());
    await tile(page, wrongFor(l)).click();
    await expect(hint(page)).toHaveText(`Це «${wrongFor(l).toLowerCase()}». Шукай «${l.toLowerCase()}».`);

    await page.reload();
    await expect((await settings(page)).getByRole('button', { name: 'а', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(tile(page, 'Б').locator('svg')).toHaveCount(1);
  });

  test('«🔀 Перемішати» shuffles the table again on every press; «А–Я» puts it in order', async ({ page }) => {
    await page.goto(SF);
    const l = await asked(page);
    await (await settings(page)).getByRole('button', { name: '🔀 Перемішати' }).click();
    await expect((await settings(page)).getByRole('button', { name: '🔀 Перемішати' })).toHaveAttribute('aria-pressed', 'true');
    const first = await layout(page);
    expect(first).not.toEqual(ABC);
    expect([...first].sort()).toEqual([...ABC].sort());
    await (await settings(page)).getByRole('button', { name: '🔀 Перемішати' }).click();
    const second = await layout(page);
    expect(second).not.toEqual(first);
    expect(await asked(page)).toBe(l); // the same question
    await page.reload();
    expect(await layout(page)).not.toEqual(ABC); // kept: shuffled again
    await (await settings(page)).getByRole('button', { name: 'А–Я' }).click();
    expect(await layout(page)).toEqual(ABC);
  });

  test('a whole round: all 33 letters, then «Ще раз» starts a new one', async ({ page }) => {
    await page.goto(SF);
    await expect(page.locator('#btn-next-sf')).toBeHidden();
    const seen = new Set();
    for (let i = 0; i < 33; i++) seen.add(await findAsked(page));
    expect(seen.size).toBe(33);
    await expect(page.locator('#sf-target')).toHaveText('🎉');
    await expect(hint(page)).toHaveText('Усі 33 літери знайдено з першого разу! 🏆');
    await expect.poll(() => spoken(page)).toContain('Усі літери з першого разу!');
    await expect(page.locator('#btn-next-sf')).toBeVisible();
    await page.locator('#btn-next-sf').click();
    await expect(page.locator('#sf-count')).toHaveText('0 / 33');
    await expect(hint(page)).toHaveText(/^Знайди писану «/);
    await expect(page.locator('#btn-next-sf')).toBeHidden();
    await page.goto('/#/');
    await expect(page.locator('#sf-count-home')).toHaveText('⭐ 33');
  });

  test('leaving right after a find: back again, the next letter is there at once', async ({ page }) => {
    await page.goto(SF);
    const l = await asked(page);
    await tile(page, l).click();
    await page.locator('.letter-bar a[href="#/"]').filter({ visible: true }).click();
    await expect(page).toHaveURL(/#\/$/);
    await page.locator('#btn-open-sf').click();
    await settled(page); // the exercise loads when its screen first opens
    await expect(page.locator('#sf-count')).toHaveText('1 / 33');
    expect(await asked(page)).not.toBe(l);
    await expect(tile(page, l)).not.toHaveClass(/right|printed/);
    // and it answers taps
    const next = await asked(page);
    await tile(page, next).click();
    await expect(page.locator('#sf-count')).toHaveText('2 / 33');
  });
});

test('a stroke only one form has is hidden in the other (no stray dots)', async ({ page }) => {
  await stubSpeech(page);
  await page.clock.install();
  await page.goto(SF);
  const hidden = (l) => tile(page, l).locator('path[opacity="0"]');
  // «Д» has a printed stroke the script one does not: hidden while script
  await expect(hidden('Д')).not.toHaveCount(0);
  // small printed «і» has one stroke less than the script one: hidden while printed
  await expect(hidden('І')).toHaveCount(0);
  const l = await asked(page);
  const w = l === 'І' ? 'Ї' : 'І';
  await tile(page, w).click();
  await page.clock.runFor(800);
  await expect(hidden(w)).not.toHaveCount(0);
});

test('with reduced motion the printed form shows at once', async ({ page }) => {
  await stubSpeech(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(SF);
  const l = await asked(page);
  const w = wrongFor(l);
  await tile(page, w).click();
  expect(await tile(page, w).locator('path').first().getAttribute('stroke')).toBe('#334155');
});
