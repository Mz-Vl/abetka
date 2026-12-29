import { expect, test } from './fixtures.js';
import { spoken, stubSpeech, statsRow } from './helpers.js';

test.beforeEach(async ({ page }) => stubSpeech(page));

const SCALES = '/#/math/scales';
const hint = (page) => page.locator('#hint-text-scales');
const next = (page) => page.locator('#btn-next-scales');
const tray = (page) => page.locator('#scales-tray .weight');
const pan = (page) => page.locator('#scales-right .weight');
const target = async (page) => Number(await page.locator('#scales-target .weight-num').textContent());
const values = (loc) => loc.evaluateAll((els) => els.map((el) => Number(el.dataset.w)));
const tilt = (page) => page.locator('#scales').evaluate((el) => parseFloat(el.style.getPropertyValue('--tilt')));
/** The beam as drawn: its angle in degrees, from the transform it has at the end of its swing. */
const beamAngle = (page) => page.locator('#scales-beam').evaluate((el) => {
  const m = new DOMMatrix(getComputedStyle(el).transform);
  return Math.round((Math.atan2(m.b, m.a) * 180) / Math.PI);
});

/** Indexes (in the tray as it is now) of weights that make exactly n. */
function subsetFor(n, ws) {
  const best = new Map([[0, []]]);
  ws.forEach((w, i) => {
    for (const [s, idx] of [...best]) if (s + w <= n && !best.has(s + w)) best.set(s + w, [...idx, i]);
  });
  return best.get(n);
}

/** Puts on the pan weights that make n, tapping them (the last first, so the indexes stay right). */
async function balance(page) {
  const n = await target(page);
  const pick = subsetFor(n, await values(tray(page)));
  expect(pick, 'the weights can make the number').toBeTruthy();
  for (const i of [...pick].reverse()) await tray(page).nth(i).click();
  return n;
}

/**
 * The page has stopped moving: it glides to the task when the exercise loads, and the browser shifts it a little when
 * a weight moves between the tray and the pan (scroll anchoring). A box measured before that would be missed.
 */
async function pageStill(page) {
  let y = -1;
  await expect.poll(async () => {
    const now = await page.evaluate(() => window.scrollY);
    const still = now === y;
    y = now;
    return still;
  }, { intervals: [150] }).toBe(true);
}

test.describe('Maths: number bonds on the scales', () => {
  test('opens from «Склад числа»: the number on the left pan, more weights of 1 than needed, the beam down on the left', async ({ page }) => {
    await page.goto('/#/math/bonds');
    const modes = page.getByRole('navigation', { name: 'Як складати число' });
    await expect(modes.getByRole('link', { name: '🏠 Будиночок' })).toHaveAttribute('aria-current', 'page');
    await modes.getByRole('link', { name: '⚖️ Терези' }).click();
    await expect(page).toHaveURL(/#\/math\/scales$/);
    await expect(page.getByRole('heading', { name: 'Врівноваж терези' })).toBeVisible();
    await expect(page.locator('#screen-scales').getByRole('link', { name: '⚖️ Терези' })).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('[data-nav="math"]')).toHaveAttribute('aria-current', 'page');
    await expect(page).toHaveTitle('Склад числа: терези · Математика · Першачок');
    const n = await target(page);
    expect(n).toBeGreaterThanOrEqual(2);
    expect(n).toBeLessThanOrEqual(10);
    await expect(page.getByRole('img', { name: `Ліва шалька: гиря ${n}` })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Гирі по 1' })).toHaveAttribute('aria-pressed', 'true');
    const ws = await values(tray(page));
    expect(ws.every((w) => w === 1)).toBe(true);
    expect(ws.length - n).toBeGreaterThanOrEqual(1);
    expect(ws.length - n).toBeLessThanOrEqual(3);
    await expect(pan(page)).toHaveCount(0);
    await expect(tray(page).first()).toHaveAttribute('aria-label', 'Гиря 1 — покласти на терези');
    await expect(hint(page)).toHaveText(`Перетягни гирі на праву шальку, щоб вийшло ${n}.`);
    await expect.poll(() => spoken(page)).toContain('Врівноваж терези!');
    // empty on the right: down on the left, 4° for each unit, 16° at most
    expect(await tilt(page)).toBe(Math.max(-16, -4 * n));
    await expect.poll(() => beamAngle(page)).toBe(Math.max(-16, -4 * n));
    await expect(next(page)).not.toHaveClass(/ready/);
  });

  test('a tap puts a weight on the pan, a tap on the pan takes it back to its place; the beam follows', async ({ page }) => {
    await page.goto(SCALES);
    const n = await target(page);
    const count = await tray(page).count();
    await tray(page).nth(1).click();
    await expect(pan(page)).toHaveCount(1);
    await expect(tray(page)).toHaveCount(count - 1);
    await expect(pan(page).first()).toHaveAttribute('aria-label', 'Гиря 1 на терезах — зняти');
    await expect(page.getByRole('group', { name: 'Права шалька: 1' })).toBeVisible();
    expect(await tilt(page)).toBe(Math.max(-16, (1 - n) * 4));
    await expect(hint(page)).toHaveText(`На шальці 1, а треба ${n}. Додай ще.`);
    await pan(page).first().click();
    await expect(pan(page)).toHaveCount(0);
    // back between the first and the third
    expect(await tray(page).evaluateAll((els) => els.map((el) => Number(el.dataset.i)))).toEqual([...Array(count).keys()]);
    expect(await tilt(page)).toBe(Math.max(-16, -4 * n));
  });

  test('balanced: the beam is level and green, the bond is shown and said, counted; «Далі» gives a new number', async ({ page }) => {
    await page.goto(SCALES);
    await expect(next(page)).toBeVisible();
    // not before it is balanced
    await next(page).click();
    await expect(hint(page)).toHaveText('Спершу врівноваж терези: поклади на праву шальку стільки, скільки на лівій.');
    const n = await balance(page);
    await expect(page.locator('#scales')).toHaveClass(/balanced/);
    expect(await tilt(page)).toBe(0);
    await expect.poll(() => beamAngle(page)).toBe(0);
    const ones = Array(n).fill(1).join(' + ');
    await expect(hint(page)).toHaveText(`Рівновага! ${n} = ${ones} ⭐`);
    await expect(page.locator('#hint-scales')).toHaveClass(/success-banner/);
    await expect(page.getByRole('group', { name: `Терези врівноважено: ${n} = ${ones}` })).toBeVisible();
    await expect.poll(() => spoken(page)).toContain('Рівновага!');
    await expect(next(page)).toHaveClass(/ready/);
    // nothing moves any more
    await expect(tray(page).first()).toHaveAttribute('aria-disabled', 'true');
    await tray(page).first().click({ force: true });
    await expect(pan(page)).toHaveCount(n);
    // not by dragging either
    const w = await tray(page).first().boundingBox();
    const dish = await page.locator('#scales-hanger-right').boundingBox();
    await page.mouse.move(w.x + w.width / 2, w.y + w.height / 2);
    await page.mouse.down();
    await page.mouse.move(dish.x + dish.width / 2, dish.y + dish.height - 30, { steps: 6 });
    await page.mouse.up();
    await expect(pan(page)).toHaveCount(n);
    await expect(page.locator('#scales')).toHaveClass(/balanced/);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('abetka-math-v1')).scales)).toEqual({ solved: 1, firstTry: 1, best: 1 });

    await next(page).click();
    await expect(page.locator('#scales')).not.toHaveClass(/balanced/);
    await expect(pan(page)).toHaveCount(0);
    expect(await target(page)).not.toBe(n);
    await expect(page.getByRole('group', { name: 'Терези' })).toBeVisible();
    await page.goto('/#/math');
    // the scales are counted on the «Склад числа» tile, together with the houses
    await expect(page.locator('#bonds-solved-count')).toHaveText('⭐ 1');
    await expect(await statsRow(page, 'Математика', 'Склад числа: терези')).toContainText('розв’язано 1');
  });

  test('too much on the pan: the beam goes down on the right, «Забагато!», and the run without mistakes starts again', async ({ page }) => {
    await page.goto(SCALES);
    // two balanced at the first try: a run of two
    await balance(page);
    await next(page).click();
    await balance(page);
    await expect(page.locator('#scales-streak')).toHaveText('Поспіль без помилок: 2 ⭐');
    await next(page).click();
    // with weights of 1 the scales balance before there is too much; with 1, 2, 3 there can be
    await page.getByRole('button', { name: 'Гирі 1, 2, 3' }).click();
    let solved = 2;
    for (let tries = 0; tries < 20; tries++) {
      const n = await target(page);
      const ws = await values(tray(page));
      // heavier first, never exactly n
      const order = ws.map((w, i) => [w, i]).sort((x, y) => y[0] - x[0]);
      const put = [];
      let sum = 0;
      for (const [w, i] of order) {
        if (sum > n) break;
        if (sum + w !== n) { put.push(i); sum += w; }
      }
      if (sum <= n) {
        // no way past n without balancing first: balance it and take the next
        await balance(page);
        solved += 1;
        await next(page).click();
        continue;
      }
      for (const i of [...put].sort((x, y) => y - x)) await tray(page).nth(i).click();
      expect(await tilt(page)).toBe(Math.min(16, (sum - n) * 4));
      await expect.poll(() => beamAngle(page)).toBe(Math.min(16, (sum - n) * 4));
      await expect(hint(page)).toHaveText(`На шальці ${sum} — це більше, ніж ${n}. Зніми якусь гирю.`);
      await expect.poll(() => spoken(page)).toContain('Забагато!');
      await expect(page.locator('#scales-streak')).toBeHidden();
      await expect(page.locator('#scales')).not.toHaveClass(/balanced/);
      // all off, then balanced
      while (await pan(page).count()) await pan(page).first().click();
      await balance(page);
      await expect(page.locator('#scales')).toHaveClass(/balanced/);
      await expect(page.locator('#scales-streak')).toBeHidden();
      const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('abetka-math-v1')).scales);
      expect(stored).toEqual({ solved: solved + 1, firstTry: solved, best: solved });
      return;
    }
    throw new Error('no task let the pan get too heavy');
  });

  test('a weight can be dragged onto the pan; dropped anywhere else it goes back', async ({ page }) => {
    await page.goto(SCALES);
    const n = await target(page);
    const first = tray(page).first();
    // dropped on the empty board: back to the tray
    await pageStill(page);
    const box = await first.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 10, box.y - 30, { steps: 4 });
    await expect(first).toHaveClass(/dragging/);
    await page.mouse.up();
    await expect(pan(page)).toHaveCount(0);
    await expect(first).not.toHaveClass(/dragging/);
    // onto the right pan: on it, and the dish lights up while it is over it
    await pageStill(page);
    const dish = await page.locator('#scales-hanger-right').boundingBox();
    const b2 = await first.boundingBox();
    await page.mouse.move(b2.x + b2.width / 2, b2.y + b2.height / 2);
    await page.mouse.down();
    await page.mouse.move(dish.x + dish.width / 2, dish.y + dish.height - 30, { steps: 8 });
    await expect(page.locator('#scales-hanger-right')).toHaveClass(/over/);
    await page.mouse.up();
    await expect(page.locator('#scales-hanger-right')).not.toHaveClass(/over/);
    await expect(pan(page)).toHaveCount(1);
    expect(await tilt(page)).toBe(Math.max(-16, (1 - n) * 4));
    // and off the pan by dragging it away
    await pageStill(page);
    const b3 = await pan(page).first().boundingBox();
    await page.mouse.move(b3.x + b3.width / 2, b3.y + b3.height / 2);
    await page.mouse.down();
    await page.mouse.move(b3.x + b3.width / 2, b3.y + 260, { steps: 8 });
    await page.mouse.up();
    await expect(pan(page)).toHaveCount(0);
  });

  test('weights of 1, 2 and 3: the choice is kept; some weights are left over', async ({ page }) => {
    await page.goto(SCALES);
    await page.getByRole('button', { name: 'Гирі 1, 2, 3' }).click();
    await expect(page.getByRole('button', { name: 'Гирі 1, 2, 3' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: 'Гирі по 1' })).toHaveAttribute('aria-pressed', 'false');
    const n = await target(page);
    const ws = await values(tray(page));
    expect(ws.every((w) => w >= 1 && w <= 3)).toBe(true);
    expect(ws.reduce((s, w) => s + w, 0)).toBeGreaterThan(n);
    expect(subsetFor(n, ws)).toBeTruthy();
    // a heavier weight is bigger
    const big = ws.indexOf(Math.max(...ws)), small = ws.indexOf(Math.min(...ws));
    if (ws[big] > ws[small]) {
      expect((await tray(page).nth(big).boundingBox()).width).toBeGreaterThan((await tray(page).nth(small).boundingBox()).width);
    }
    await expect.poll(() => spoken(page)).toContain('Врівноваж терези!');
    await balance(page);
    await expect(page.locator('#scales')).toHaveClass(/balanced/);
    await expect(hint(page)).toHaveText(new RegExp(`^Рівновага! ${n} = [123]( \\+ [123])* ⭐$`));
    await page.reload();
    await expect(page.getByRole('button', { name: 'Гирі 1, 2, 3' })).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('abetka-settings-v1')).scalesWeights)).toBe('mixed');
  });

  test('the look: kettlebells blue, green and purple by weight, the number dark; the dish goes green when balanced', async ({ page }) => {
    await page.goto(SCALES);
    await page.getByRole('button', { name: 'Гирі 1, 2, 3' }).click();
    const fill = (loc) => loc.locator('.weight-body').evaluate((el) => getComputedStyle(el).fill);
    expect(await fill(page.locator('#scales-target'))).toBe('rgb(74, 85, 99)');
    const colours = { 1: 'rgb(30, 91, 184)', 2: 'rgb(26, 122, 66)', 3: 'rgb(122, 79, 196)' };
    // a set with every weight in it
    for (let i = 0; i < 30 && new Set(await values(tray(page))).size < 3; i++) {
      await balance(page);
      await next(page).click();
    }
    const ws = await values(tray(page));
    expect(new Set(ws).size).toBe(3);
    const sizes = { 1: 34, 2: 41, 3: 48 };
    for (const [i, w] of ws.entries()) {
      expect(await fill(tray(page).nth(i)), `weight ${w}`).toBe(colours[w]);
      expect(Math.round((await tray(page).nth(i).boundingBox()).width), `weight ${w}`).toBe(sizes[w]);
    }
    expect(Math.round((await page.locator('#scales-target').boundingBox()).width)).toBe(70);
    const dish = page.locator('#scales-hanger-right .scales-dish');
    // a new task after a balanced one: the green of the dish fades back (a CSS transition)
    await expect.poll(() => dish.evaluate((el) => getComputedStyle(el).borderTopColor)).toBe('rgb(34, 40, 49)');
    await balance(page);
    // on the pan they are a little smaller than in the tray
    const onPan = await values(pan(page));
    for (const [i, w] of onPan.entries()) expect(Math.round((await pan(page).nth(i).boundingBox()).width), `weight ${w}`).toBe({ 1: 30, 2: 37, 3: 44 }[w]);
    await expect.poll(() => dish.evaluate((el) => getComputedStyle(el).borderTopColor)).toBe('rgb(26, 122, 66)');
    await expect.poll(() => page.locator('#scales-beam').evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(26, 122, 66)');
  });

  test('the page stays put while the beam swings: never wider than the screen, never shorter, no jump', async ({ page }) => {
    await page.goto(SCALES);
    await pageStill(page);
    // the widest the page gets and the scroll, every frame (a tilted pan swings a bit past its place)
    await page.evaluate(() => {
      window.__wide = 0;
      window.__ys = new Set();
      const look = () => {
        window.__wide = Math.max(window.__wide, document.documentElement.scrollWidth - document.documentElement.clientWidth);
        window.__ys.add(Math.round(window.scrollY));
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    // scrolled to the end, where a page getting shorter would pull it up
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await pageStill(page);
    const y = await page.evaluate(() => window.scrollY);
    await page.evaluate(() => window.__ys.clear());
    for (let i = 0; i < 3; i++) {
      await tray(page).first().dispatchEvent('click');
      await page.waitForTimeout(900);
    }
    await pan(page).first().dispatchEvent('click');
    await page.waitForTimeout(900);
    expect(await page.evaluate(() => window.__wide)).toBe(0);
    expect(await page.evaluate(() => [...window.__ys])).toEqual([y]);
  });

  test('works from the keyboard: Enter puts a weight on and takes it off', async ({ page }) => {
    await page.goto(SCALES);
    await tray(page).first().focus();
    await page.keyboard.press('Enter');
    await expect(pan(page)).toHaveCount(1);
    await pan(page).first().focus();
    await page.keyboard.press('Space');
    await expect(pan(page)).toHaveCount(0);
  });
});
