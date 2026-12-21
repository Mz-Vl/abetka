import { expect, settled, test } from './fixtures.js';
import { spoken, stubSpeech } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

const URL = '/#/math/shapes';
const KIND_OF = {
  круги: 'circle', квадрати: 'square', трикутники: 'triangle', прямокутники: 'rectangle', овали: 'oval', ромби: 'rhombus',
  трапеції: 'trapezoid', паралелограми: 'parallelogram', 'п’ятикутники': 'pentagon', шестикутники: 'hexagon',
  куби: 'cube', паралелепіпеди: 'cuboid', кулі: 'ball', циліндри: 'cylinder', конуси: 'cone', піраміди: 'pyramid',
};
const SOLID = ['cube', 'cuboid', 'ball', 'cylinder', 'cone', 'pyramid'];
const hint = (page) => page.locator('#hint-text-shapes');
const shapes = (page) => page.locator('#shapes-field .shape-btn');
const next = (page) => page.locator('#btn-next-shapes');

/** The kind asked (from the heading) and the kinds of the shapes in order. */
async function readTask(page) {
  const heading = (await page.locator('#heading-shapes').textContent()).trim();
  const kind = KIND_OF[heading.split(' ').pop()];
  const kinds = await shapes(page).evaluateAll((els) => els.map((e) => e.dataset.kind));
  return { kind, kinds, targets: kinds.map((k, i) => (k === kind ? i : -1)).filter((i) => i >= 0) };
}

test.describe('Maths: shapes («Фігури»)', () => {
  test('opens from the maths screen; eight shapes, the kind asked aloud, how many is not shown', async ({ page }) => {
    await page.goto('/#/math');
    await expect(page.locator('#shapes-solved-count')).toBeHidden();
    await page.locator('#btn-open-shapes').click();
    await settled(page); // the exercise loads when its screen first opens
    await expect(page).toHaveURL(/#\/math\/shapes$/);
    await expect(page).toHaveTitle('Фігури · Математика · Першачок');
    await expect(shapes(page)).toHaveCount(8);
    const t = await readTask(page);
    expect(t.kind).toBeTruthy();
    expect(t.targets.length).toBeGreaterThanOrEqual(2);
    expect(t.targets.length).toBeLessThanOrEqual(4);
    await expect(hint(page)).toHaveText(/^Знайди всі (круги|квадрати|трикутники|прямокутники)\.$/);
    await expect.poll(() => spoken(page)).toMatch(/Знайди всі [а-яі]+\.$/);
    await expect(hint(page)).not.toContainText(String(t.targets.length));
    // each shape is drawn, and only its shape tells it: not its label
    await expect(page.locator('#shapes-field svg').first()).toBeVisible();
    await expect(shapes(page).first()).toHaveAttribute('aria-label', 'Фігура 1');
  });

  test('a wrong shape is named and red for a moment; the right ones are marked; the last one ends the task', async ({ page }) => {
    await page.goto(URL);
    const t = await readTask(page);
    const wrongAt = t.kinds.findIndex((k) => k !== t.kind);
    const names = { circle: 'круг', square: 'квадрат', triangle: 'трикутник', rectangle: 'прямокутник' };
    await shapes(page).nth(wrongAt).click();
    await expect(hint(page)).toHaveText(new RegExp(`^Ні, це ${names[t.kinds[wrongAt]]}\\. Знайди всі`));
    await expect.poll(() => spoken(page)).toContain(`Ні, | це ${names[t.kinds[wrongAt]]}.`); // said phrase by phrase
    await expect(shapes(page).nth(wrongAt)).not.toHaveClass(/found/);
    await expect(shapes(page).nth(wrongAt)).not.toHaveClass(/wrong/); // only for a moment
    await next(page).click();
    await expect(hint(page)).toHaveText('Спершу знайди всі.');
    for (const [k, i] of t.targets.entries()) {
      await shapes(page).nth(i).click();
      await expect(shapes(page).nth(i)).toHaveClass(/found/);
      await expect(shapes(page).nth(i)).toHaveAttribute('aria-pressed', 'true');
      if (k < t.targets.length - 1) await expect(next(page)).not.toHaveClass(/ready/);
    }
    const many = Object.keys(KIND_OF).find((w) => KIND_OF[w] === t.kind);
    await expect(hint(page)).toHaveText(`Молодець! Усі ${many} знайдено. ⭐`);
    await expect(next(page)).toHaveClass(/ready/);
    // a tap on another shape now changes nothing
    await shapes(page).nth(wrongAt).click();
    await expect(hint(page)).toHaveText(`Молодець! Усі ${many} знайдено. ⭐`);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('abetka-math-v1')).shapes);
    expect(saved).toEqual({ solved: 1, firstTry: 0, best: 0 });
    await next(page).click();
    const t2 = await readTask(page);
    expect(t2.kind).not.toBe(t.kind);
    await expect(page.locator('#shapes-field .found')).toHaveCount(0);
    await page.goto('/#/math');
    await expect(page.locator('#shapes-solved-count')).toBeVisible();
    await expect(page.locator('#shapes-solved-count')).toHaveText('⭐ 1');
  });

  test('the next task asks another kind, even when the shapes come out the same way', async ({ page }) => {
    await page.addInitScript(() => { Math.random = () => 0.3; }); // every draw alike
    await page.goto(URL);
    const seen = [];
    for (let n = 0; n < 3; n++) {
      const t = await readTask(page);
      seen.push(t.kind);
      for (const i of t.targets) await shapes(page).nth(i).click();
      await next(page).click();
    }
    expect(seen[1]).not.toBe(seen[0]);
    expect(seen[2]).not.toBe(seen[1]);
  });

  test('two clean tasks: a streak, and the parent sees «Фігури»', async ({ page }) => {
    await page.goto(URL);
    for (let n = 0; n < 2; n++) {
      const t = await readTask(page);
      for (const i of t.targets) await shapes(page).nth(i).click();
      if (n === 0) await next(page).click();
    }
    await expect(page.locator('#shapes-streak')).toHaveText('Поспіль без помилок: 2 ⭐');
    await page.goto('/#/stats');
    const row = page.locator('section[aria-labelledby="stats-math-title"] .stats-list > div', { has: page.locator('dt', { hasText: /^Фігури$/ }) }).locator('dd');
    await expect(row).toHaveText('розв’язано 2 · з першої спроби 100 % · підряд без помилок 2');
  });

  test('«Прості · Більше · Об’ємні»: the set picks the shapes, solids are drawn in faces; the choice is kept', async ({ page }) => {
    await page.goto(URL);
    const group = page.getByRole('group', { name: 'Які фігури' });
    await expect(group.getByRole('button', { name: 'Прості' })).toHaveAttribute('aria-pressed', 'true');
    let t = await readTask(page);
    for (const k of t.kinds) expect(['circle', 'square', 'triangle', 'rectangle']).toContain(k);

    await group.getByRole('button', { name: 'Об’ємні' }).click();
    await expect(group.getByRole('button', { name: 'Об’ємні' })).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => spoken(page)).toMatch(/Знайди всі (куби|паралелепіпеди|кулі|циліндри|конуси|піраміди)\.$/);
    t = await readTask(page);
    expect(SOLID).toContain(t.kind);
    for (const k of t.kinds) expect(SOLID).toContain(k);
    // a solid is its faces: more than one shape in each picture
    expect(await page.locator('#shapes-field .shape-btn svg').first().locator('> *').count()).toBeGreaterThan(1);
    // and it is solved as before
    for (const i of t.targets) await shapes(page).nth(i).click();
    await expect(hint(page)).toHaveText(/^Молодець! Усі [а-яі’]+ знайдено\. ⭐$/);

    await page.reload();
    await expect(group.getByRole('button', { name: 'Об’ємні' })).toHaveAttribute('aria-pressed', 'true');
    await group.getByRole('button', { name: 'Більше' }).click();
    t = await readTask(page);
    expect(t.kind).toBeTruthy();
    expect(SOLID).not.toContain(t.kind);
  });
});
