import { expect, settled, test } from './fixtures.js';
import { spoken, statsRow, stubSpeech, settings } from './helpers.js';

const WRITE = '/#/write';

test.beforeEach(async ({ page }) => {
  await stubSpeech(page);
  // the pause before the next letter is skipped with runFor
  await page.clock.install();
});

const sheet = (page) => page.locator('#svg-write');
const hint = (page) => page.locator('#hint-text-wr');
const done = (page) => page.locator('#btn-done-wr');
const target = (page) => page.locator('#wr-target');

/** The letter's strokes as a hand writes them (from the app's own data), in sheet units. */
const strokesOf = (page, letter, caseKey) => page.evaluate(async ([l, c]) => {
  const { untraced } = await import('/js/recognize/printed.js');
  const { RAW_LETTERS_SHAPES } = await import('/js/data/letters.js');
  return untraced(RAW_LETTERS_SHAPES[l][c].print);
}, [letter, caseKey]);

/** Writes strokes on the sheet with the mouse: sheet units → screen, a dot as a tap. */
async function write(page, strokes) {
  // the page scrolls to the task after a mode switch or a save: draw once the sheet stands still
  const top = () => sheet(page).evaluate((svg) => Math.round(svg.getBoundingClientRect().top));
  for (let i = 0, last = await top(); i < 40; i++) {
    await page.waitForTimeout(50);
    const now = await top();
    if (now === last) break;
    last = now;
  }
  const toScreen = await sheet(page).evaluate((svg, all) => {
    const ctm = svg.getScreenCTM();
    return all.map((s) => s.map(([x, y]) => { const p = new DOMPoint(x, y).matrixTransform(ctm); return [p.x, p.y]; }));
  }, strokes);
  for (const s of toScreen) {
    const step = Math.max(1, Math.floor(s.length / 16));
    const pts = s.filter((_, i) => i % step === 0 || i === s.length - 1);
    await page.mouse.move(pts[0][0], pts[0][1]);
    await page.mouse.down();
    for (const [x, y] of pts.slice(1)) await page.mouse.move(x, y, { steps: 2 });
    await page.mouse.up();
  }
}

const move = (strokes, f) => strokes.map((s) => s.map(f));
/** An «О»: a wrong letter for most tasks. */
const ring = [Array.from({ length: 33 }, (_, i) => [180 + 50 * Math.cos((i / 32) * 2 * Math.PI), 138 + 82 * Math.sin((i / 32) * 2 * Math.PI)])];

test.describe('Letters: «Письмо» — write a printed letter by hand', () => {
  test('opens from the home screen: a clean lined sheet, the letter shown and said', async ({ page }) => {
    await page.goto('/#/');
    await expect(page.locator('#write-count-home')).toBeHidden();
    await page.locator('#btn-open-write').click();
    await settled(page); // the exercise loads when its screen first opens
    await expect(page).toHaveURL(/#\/write$/);
    await expect(page.getByRole('heading', { name: 'Пиши друкованими літерами' })).toBeVisible();
    await expect(page.locator('[data-nav="home"]')).toHaveAttribute('aria-current', 'page');
    await expect(page).toHaveTitle('Письмо · Літери · Першачок');
    await expect(target(page)).toHaveText('А');
    await expect(page.locator('#wr-count')).toHaveText('0 / 33');
    await expect.poll(() => spoken(page)).toContain('Напиши велику букву А.');
    // a clean sheet: the four lines, no letter to trace
    await expect(sheet(page).locator('.wr-lines line')).toHaveCount(4);
    await expect(sheet(page).locator('.wr-model *')).toHaveCount(0);
    await expect(sheet(page).locator('.wr-ink *')).toHaveCount(0);
    // nothing written yet: nothing to check or erase
    await expect(done(page)).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Стерти' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Відмінити' })).toBeDisabled();
  });

  test('a letter that comes out like another one is kept as a pair for «Схожі літери», once a task', async ({ page }) => {
    await page.goto(WRITE);
    await expect(target(page)).toHaveText('А');
    await write(page, await strokesOf(page, 'Л', 'upper'));
    await done(page).click();
    await expect(sheet(page)).toHaveAttribute('data-result', 'other');
    await write(page, await strokesOf(page, 'Л', 'upper'));
    await done(page).click();
    const pairs = await page.evaluate(() => JSON.parse(localStorage.getItem('abetka-confusions-v1')).pairs);
    expect(pairs).toEqual({ ал: { script: 0, write: 1 } });
  });

  test('a letter written well: green, praised, counted; the next one comes on its own', async ({ page }) => {
    await page.goto(WRITE);
    await write(page, await strokesOf(page, 'А', 'upper'));
    await expect(sheet(page).locator('.wr-ink path')).toHaveCount(3);
    await expect(done(page)).toBeEnabled();
    await done(page).click();
    await expect(sheet(page)).toHaveAttribute('data-result', 'ok');
    await expect(hint(page)).toHaveText('Так! Це «А» ⭐');
    await expect(sheet(page).locator('.wr-ink path').first()).toHaveAttribute('stroke', '#15803d');
    await expect(page.locator('#wr-count')).toHaveText('1 / 33');
    await expect.poll(() => spoken(page)).toContain('Це буква А.');
    // no more ink while the praise is on
    await expect(done(page)).toBeDisabled();
    await page.clock.runFor(1700);
    await expect(target(page)).toHaveText('Б');
    await expect(sheet(page).locator('.wr-ink *')).toHaveCount(0);
    await expect(hint(page).locator('..')).toBeHidden();
    // counted on the home tile and for the grown-up
    await page.goto('/#/');
    await expect(page.locator('#write-count-home')).toBeVisible();
    await expect(page.locator('#write-count-home')).toContainText('1');
    await page.goto('/#/stats');
    await expect(page.locator('section[aria-labelledby="stats-write-title"]')).toContainText('Написано з першої спроби');
  });

  test('another letter: says it is not like it, never how it goes; after two tries the model shows', async ({ page }) => {
    await page.goto(WRITE);
    await write(page, ring);
    await done(page).click();
    await expect(sheet(page)).toHaveAttribute('data-result', 'other');
    await expect(hint(page)).toHaveText('Не схоже на «А». Спробуй ще раз.');
    // a new try on a clean sheet; the letter is not drawn for the child
    await expect(sheet(page).locator('.wr-ink *')).toHaveCount(0);
    await expect(sheet(page).locator('.wr-model *')).toHaveCount(0);
    await expect(page.locator('#wr-count')).toHaveText('0 / 33');
    await write(page, ring);
    await done(page).click();
    await expect(hint(page)).toHaveText('Не схоже на «А». Спробуй ще раз. Подивись, як її пишуть.');
    await expect(sheet(page).locator('.wr-model path')).toHaveCount(3);
    // written well now: counted, but not at the first try
    await write(page, await strokesOf(page, 'А', 'upper'));
    await done(page).click();
    await expect(hint(page)).toHaveText('Так! Це «А» ⭐');
    await page.clock.runFor(1700);
    await expect(sheet(page).locator('.wr-model *')).toHaveCount(0);
    await expect(await statsRow(page, 'Письмо', 'Написано з першої спроби')).toHaveText('0 разів');
  });

  test('a letter the other way round, a missing part, too small: each told gently', async ({ page }) => {
    await page.goto(WRITE);
    const a = await strokesOf(page, 'А', 'upper');
    // too small for the lines
    await write(page, move(a, ([x, y]) => [180 + (x - 180) * 0.35, 140 + (y - 140) * 0.35]));
    await done(page).click();
    await expect(sheet(page)).toHaveAttribute('data-result', 'small');
    await expect(hint(page)).toHaveText('Напиши більшою — від лінії до лінії.');
    await write(page, a);
    await done(page).click();
    await page.clock.runFor(1700);
    // «Б» the other way round
    const b = await strokesOf(page, 'Б', 'upper');
    const xs = b.flat().map((p) => p[0]);
    const mid = Math.min(...xs) + Math.max(...xs);
    await write(page, move(b, ([x, y]) => [mid - x, y]));
    await done(page).click();
    await expect(sheet(page)).toHaveAttribute('data-result', 'mirror');
    await expect(hint(page)).toHaveText('Літера дивиться в інший бік. Спробуй ще раз.');
    await write(page, b);
    await done(page).click();
    await page.clock.runFor(1700);
    // «В» with only its stem: a part is missing
    const v = await strokesOf(page, 'В', 'upper');
    await write(page, [v[0]]);
    await done(page).click();
    await expect(sheet(page)).not.toHaveAttribute('data-result', 'ok');
    await expect(hint(page)).not.toContainText('Так!');
    // the grown-up sees the mirrored letter only after it happens again
    await expect(await statsRow(page, 'Письмо', 'Пише дзеркально')).toHaveCount(0);
  });

  test('by ear: the letter is only said; a wrong try does not name it; «💡 Підказка» shows it', async ({ page }) => {
    await page.goto(WRITE);
    const peek = page.getByRole('button', { name: 'Підказка' });
    await expect(peek).toBeHidden();
    await (await settings(page)).getByRole('button', { name: '👂 На слух' }).click();
    await expect((await settings(page)).getByRole('button', { name: '👂 На слух' })).toHaveAttribute('aria-pressed', 'true');
    // the same task, the letter hidden: a question mark, and nothing on the page names it
    await expect(target(page)).toHaveText('?');
    await expect(target(page)).toHaveAttribute('aria-label', 'Послухай і напиши велику літеру');
    await expect(peek).toBeVisible();
    await expect.poll(() => spoken(page)).toContain('Напиши велику букву А.');
    // the loudspeaker says the task again
    await page.evaluate(() => { window.__spoken.length = 0; });
    await page.locator('#btn-speak-wr').click();
    await expect.poll(() => spoken(page)).toContain('Напиши велику букву А.');
    // a wrong letter: told so, not which one; the task is said again
    await write(page, ring);
    await done(page).click();
    await expect(hint(page)).toHaveText('Це інша літера. Послухай ще раз і спробуй.');
    await expect(page.locator('#screen-write')).not.toContainText('«А»');
    await expect(target(page)).toHaveText('?');
    // the hint shows the letter
    await peek.click();
    await expect(target(page)).toHaveText('А');
    await expect(peek).toBeDisabled();
    await write(page, await strokesOf(page, 'А', 'upper'));
    await done(page).click();
    await expect(hint(page)).toHaveText('Так! Це «А» ⭐');
    await page.clock.runFor(1700);
    // the next letter is hidden again
    await expect(target(page)).toHaveText('?');
    await expect(peek).toBeEnabled();
    // written from memory: counted at the first try, and the letter shows with the praise
    await write(page, await strokesOf(page, 'Б', 'upper'));
    await done(page).click();
    await expect(target(page)).toHaveText('Б');
    await expect(hint(page)).toHaveText('Так! Це «Б» ⭐');
    await expect(await statsRow(page, 'Письмо', 'Написано з першої спроби')).toHaveText('1 раз');
    // the choice is kept
    await page.goto(WRITE);
    await page.reload();
    await expect(target(page)).toHaveText('?');
  });

  test('by ear: after two wrong tries the model shows, and with it the letter', async ({ page }) => {
    await page.goto(WRITE);
    await (await settings(page)).getByRole('button', { name: '👂 На слух' }).click();
    for (let i = 0; i < 2; i++) { await write(page, ring); await done(page).click(); }
    await expect(sheet(page).locator('.wr-model path')).toHaveCount(3);
    await expect(target(page)).toHaveText('А');
    await expect(hint(page)).toContainText('Подивись, як її пишуть.');
  });

  test('«Відмінити» takes back the last stroke, «Стерти» the whole sheet', async ({ page }) => {
    await page.goto(WRITE);
    await write(page, await strokesOf(page, 'А', 'upper'));
    await expect(sheet(page).locator('.wr-ink path')).toHaveCount(3);
    await page.getByRole('button', { name: 'Відмінити' }).click();
    await expect(sheet(page).locator('.wr-ink path')).toHaveCount(2);
    await page.getByRole('button', { name: 'Стерти' }).click();
    await expect(sheet(page).locator('.wr-ink *')).toHaveCount(0);
    await expect(done(page)).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Стерти' })).toBeDisabled();
  });

  test('small letters, or both by turns; the choice is kept', async ({ page }) => {
    await page.goto(WRITE);
    await (await settings(page)).getByRole('button', { name: 'а', exact: true }).click();
    await expect(target(page)).toHaveText('а');
    await expect(page.locator('#wr-count')).toHaveText('0 / 33');
    await expect.poll(() => spoken(page)).toContain('Напиши маленьку букву А.');
    await write(page, await strokesOf(page, 'А', 'lower'));
    await done(page).click();
    await expect(hint(page)).toHaveText('Так! Це «а» ⭐');
    await (await settings(page)).getByRole('button', { name: 'Аа', exact: true }).click();
    await expect(target(page)).toHaveText('А');
    await expect(page.locator('#wr-count')).toHaveText('0 / 66');
    await write(page, await strokesOf(page, 'А', 'upper'));
    await done(page).click();
    await page.clock.runFor(1700);
    await expect(target(page)).toHaveText('а');
    await page.reload();
    await expect((await settings(page)).getByRole('button', { name: 'Аа', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#wr-count')).toHaveText('0 / 66');
  });

  test('«🔀 Перемішати» gives the letters in another order', async ({ page }) => {
    // the same shuffle every run
    await page.addInitScript(() => {
      let seed = 7;
      Math.random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    });
    await page.goto(WRITE);
    await (await settings(page)).getByRole('button', { name: '🔀 Перемішати' }).click();
    await expect((await settings(page)).getByRole('button', { name: '🔀 Перемішати' })).toHaveAttribute('aria-pressed', 'true');
    // 33 letters in a shuffled order: the first few are hardly «А Б В»
    const seen = [];
    for (let i = 0; i < 3; i++) {
      const l = await target(page).textContent();
      seen.push(l);
      await write(page, await strokesOf(page, l, 'upper'));
      await done(page).click();
      await expect(hint(page)).toHaveText(`Так! Це «${l}» ⭐`);
      await page.clock.runFor(1700);
    }
    expect(seen.join('')).not.toBe('АБВ');
  });
});

/** The strokes of a syllable or a word, each letter in its cell (CELL = 120 sheet units wide); skip — cells left empty. */
const cellStrokes = (page, text, { skip = [], swap = {} } = {}) => page.evaluate(async ([t, skipped, swapped]) => {
  const { untraced } = await import('/js/recognize/printed.js');
  const { RAW_LETTERS_SHAPES } = await import('/js/data/letters.js');
  return [...t].flatMap((ch, i) => (skipped.includes(i) ? [] : untraced(RAW_LETTERS_SHAPES[(swapped[i] || ch).toUpperCase()].lower.print)
    .map((s) => s.map(([x, y]) => [x - 180 + (i + 0.5) * 120, y]))));
}, [text, skip, swap]);
const cells = (page) => sheet(page).locator('.wr-marks rect');

test.describe('«Письмо»: syllables and words, a letter in each cell', () => {
  test('syllables: a cell for each letter, small letters only; written well → the next one', async ({ page }) => {
    await page.goto(WRITE);
    await (await settings(page)).getByRole('button', { name: 'Склади', exact: true }).click();
    await expect((await settings(page)).getByRole('button', { name: 'Склади', exact: true })).toHaveAttribute('aria-pressed', 'true');
    // capitals and the order are for single letters
    await expect(page.locator('#wr-letter-modes')).toBeHidden();
    await expect(page.locator('#wr-count')).toHaveText('0 / 5');
    const text = await target(page).textContent();
    expect(text).toMatch(/^[а-щьюяєіїґ]{2,3}$/);
    await expect(sheet(page)).toHaveAttribute('data-cells', String([...text].length));
    await expect(sheet(page).locator('.wr-cell-line')).toHaveCount([...text].length - 1);
    await expect.poll(() => spoken(page)).toContain(`Напиши склад: ${text}.`);
    await write(page, await cellStrokes(page, text));
    await done(page).click();
    await expect(sheet(page)).toHaveAttribute('data-result', 'ok');
    await expect(hint(page)).toHaveText(`Так! «${text}» ⭐`);
    await expect(cells(page).and(page.locator('.wr-cell-ok'))).toHaveCount([...text].length);
    await page.clock.runFor(1700);
    await expect(page.locator('#wr-count')).toHaveText('1 / 5');
    await expect(target(page)).not.toHaveText(text);
    await expect(await statsRow(page, 'Письмо', 'Склади з першої спроби')).toHaveText('1 склад');
    // back to letters: the letter modes are there again
    await page.goto(WRITE);
    await (await settings(page)).getByRole('button', { name: 'Літери', exact: true }).click();
    await expect(page.locator('#wr-letter-modes')).toBeVisible();
    await expect(sheet(page)).toHaveAttribute('data-cells', '1');
  });

  test('the child\'s sounds («Вимова»): three of the five syllables have one', async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      const learned = { upper: 3, lower: 3, game: [0, 1, 2, 3], upperTimes: 1, lowerTimes: 1 };
      localStorage.setItem('abetka-progress-v1', JSON.stringify(Object.fromEntries(['М', 'А', 'Ш', 'О', 'Л', 'С', 'Н', 'У'].map((ch) => [ch, learned]))));
      localStorage.setItem('abetka-settings-v1', JSON.stringify({ speechSounds: ['ш'], writeKind: 'syllables' }));
    });
    await page.goto(WRITE);
    const texts = [];
    for (let i = 0; i < 5; i++) {
      await expect(page.locator('#wr-count')).toHaveText(`${i} / 5`);
      const text = await target(page).textContent();
      texts.push(text);
      await write(page, await cellStrokes(page, text));
      await done(page).click();
      await expect(sheet(page)).toHaveAttribute('data-result', 'ok');
      await page.clock.runFor(1700);
    }
    // 30 syllables of these letters, 6 with «ш»: by chance one or two in a round
    expect(new Set(texts).size).toBe(5);
    expect(texts.filter((t) => t.includes('ш'))).toHaveLength(3);
  });

  test('words: an empty cell and a wrong letter are marked; the right ones stay, only the marked ones are written again', async ({ page }) => {
    await page.goto(WRITE);
    await (await settings(page)).getByRole('button', { name: 'Слова', exact: true }).click();
    const text = await target(page).textContent();
    const n = [...text].length;
    expect(n).toBeGreaterThanOrEqual(3);
    await expect.poll(() => spoken(page)).toContain(`Напиши слово: ${text}.`);
    // the second cell left empty
    await write(page, await cellStrokes(page, text, { skip: [1] }));
    await done(page).click();
    await expect(hint(page)).toHaveText('Не всі клітинки заповнені: одна літера — одна клітинка.');
    await expect(sheet(page).locator('.wr-cell-wrong')).toHaveCount(1);
    await expect(sheet(page).locator('.wr-cell-ok')).toHaveCount(n - 1);
    const inkLeft = await sheet(page).locator('.wr-ink > *').count();
    expect(inkLeft).toBeGreaterThan(0);
    // the second cell with another letter: «not like it», marked; the ink of the right cells stays
    const other = [...text][1] === 'о' ? 'с' : 'о';
    await write(page, (await cellStrokes(page, text, { swap: { 1: other } })).filter((s) => s[0][0] > 120 && s[0][0] < 240));
    await done(page).click();
    await expect(hint(page)).toHaveText('Одна літера не вийшла — вона позначена. Перепиши її. Подивись, як її пишуть.');
    // the model only in the marked cell
    const modelXs = await sheet(page).locator('.wr-model path, .wr-model circle').evaluateAll((els) => els.map((el) => el.getBBox().x));
    expect(modelXs.length).toBeGreaterThan(0);
    expect(modelXs.every((x) => x > 120 && x < 240)).toBe(true);
    await expect(sheet(page).locator('.wr-ink > *')).toHaveCount(inkLeft);
    // the letter now: all well
    await write(page, (await cellStrokes(page, text)).filter((s) => s[0][0] > 120 && s[0][0] < 240));
    await done(page).click();
    await expect(hint(page)).toHaveText(`Так! «${text}» ⭐`);
    await expect(sheet(page).locator('.wr-model *')).toHaveCount(0);
    await expect(await statsRow(page, 'Письмо', 'Слова з першої спроби')).toHaveText('0 слів');
  });

  test('words by ear: only «Послухай і напиши слово»; the hint shows the word', async ({ page }) => {
    await page.goto(WRITE);
    await (await settings(page)).getByRole('button', { name: 'Слова', exact: true }).click();
    await (await settings(page)).getByRole('button', { name: '👂 На слух' }).click();
    await expect(target(page)).toHaveText('?');
    await expect(target(page)).toHaveAttribute('aria-label', 'Послухай і напиши слово');
    // the sheet has as many cells as the word has letters: the child counts the sounds
    const n = Number(await sheet(page).getAttribute('data-cells'));
    expect(n).toBeGreaterThanOrEqual(3);
    await page.getByRole('button', { name: 'Підказка' }).click();
    const text = await target(page).textContent();
    expect([...text]).toHaveLength(n);
    await write(page, await cellStrokes(page, text));
    await done(page).click();
    await expect(hint(page)).toHaveText(`Так! «${text}» ⭐`);
    // with the hint: not at the first try
    await expect(await statsRow(page, 'Письмо', 'Слова з першої спроби')).toHaveText('0 слів');
    // the choice is kept
    await page.goto(WRITE);
    await page.reload();
    await expect((await settings(page)).getByRole('button', { name: 'Слова', exact: true })).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('«Письмо»: the grown-up\'s own words («Свої»)', () => {
  test('empty at first: the usual words meanwhile; saved words are written, what does not fit is told, the list is kept', async ({ page }) => {
    await page.goto(WRITE);
    await expect(page.locator('#wr-own')).toBeHidden();
    await (await settings(page)).getByRole('button', { name: 'Свої', exact: true }).click();
    await expect(page.locator('#wr-own')).toBeVisible();
    await expect(page.locator('#wr-letter-modes')).toBeHidden();
    await expect(page.locator('#wr-own-count')).toHaveText('Список порожній');
    // nothing of their own yet: a round of the usual words
    await expect(page.locator('#wr-count')).toHaveText('0 / 5');

    await page.getByLabel('Свої слова для письма').fill('Кіт, ліс\nм\'яч олівець ліс');
    await page.getByRole('button', { name: 'Зберегти' }).click();
    await expect(page.locator('#wr-own-status')).toHaveText('Збережено слів: 2. Не додано «м\'яч»: лише українські літери, без апострофа. Не додано «олівець»: не довше 6 літер.');
    await expect(page.getByLabel('Свої слова для письма')).toHaveValue('кіт ліс');
    await expect(page.locator('#wr-own-count')).toHaveText('Слів у списку: 2');
    await expect(page.locator('#wr-count')).toHaveText('0 / 2');
    const text = await target(page).textContent();
    expect(['кіт', 'ліс']).toContain(text);
    await expect(sheet(page)).toHaveAttribute('data-cells', '3');
    await expect.poll(() => spoken(page)).toContain(`Напиши слово: ${text}.`);
    await write(page, await cellStrokes(page, text));
    await done(page).click();
    await expect(sheet(page)).toHaveAttribute('data-result', 'ok');
    await page.clock.runFor(1700);
    await expect(page.locator('#wr-count')).toHaveText('1 / 2');
    await expect(target(page)).toHaveText(text === 'кіт' ? 'ліс' : 'кіт');

    await page.reload();
    await expect((await settings(page)).getByRole('button', { name: 'Свої', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByLabel('Свої слова для письма')).toHaveValue('кіт ліс');
    await expect(page.locator('#wr-own-status')).toBeHidden();
    await (await settings(page)).getByRole('button', { name: 'Літери', exact: true }).click();
    await expect(page.locator('#wr-own')).toBeHidden();
  });
});

test.describe('«Письмо»: samples for the grown-up, the child’s own letters, the strict check', () => {
  /** An «А» written loosely: wider and lower than the model, as a finger might. */
  const loose = async (page) => {
    const a = await strokesOf(page, 'А', 'upper');
    return move(a, ([x, y]) => [180 + (x - 180) * 1.35, 150 + (y - 150) * 0.8 + (x - 180) * 0.15]);
  };

  test('off by default: no verdict buttons after a check', async ({ page }) => {
    await page.goto(WRITE);
    await write(page, ring);
    await done(page).click();
    await expect(sheet(page)).toHaveAttribute('data-result', /^(?!ok$)[a-z]+$/);
    await expect(page.locator('#wr-verdict')).toBeHidden();
  });

  test('collected: every check is kept, the grown-up says if it was right, the file downloads', async ({ page }) => {
    await page.goto('/#/settings');
    await expect(page.locator('#wr-samples-count')).toHaveText('Зразків: 0');
    await expect(page.locator('#btn-wr-samples-download')).toBeDisabled();
    await page.getByRole('group', { name: 'Збирати зразки письма' }).getByRole('button', { name: 'Збирати' }).click();
    await expect(page.locator('[data-wr-samples="on"]')).toHaveAttribute('aria-pressed', 'true');

    await page.goto(WRITE);
    await write(page, ring);
    await done(page).click();
    const verdict = page.getByRole('group', { name: 'Для дорослого: чи правильно перевірено' });
    await expect(verdict).toBeVisible();
    await verdict.getByRole('button', { name: '❌ Ні, неправильна' }).click();
    await expect(verdict).toBeHidden();
    // the child goes on as before: a try again
    await expect(target(page)).toHaveText('А');

    await page.goto('/#/settings');
    await expect(page.locator('#wr-samples-count')).toHaveText('Зразків: 1');
    const [file] = await Promise.all([page.waitForEvent('download'), page.locator('#btn-wr-samples-download').click()]);
    expect(file.suggestedFilename()).toMatch(/^pershachok-pysmo-\d{4}-\d{2}-\d{2}\.json$/);
    const data = JSON.parse(await (await file.createReadStream()).toArray().then((b) => Buffer.concat(b).toString('utf8')));
    expect(data).toMatchObject({ app: 'abetka', kind: 'write-samples', version: 1 });
    expect(data.samples).toHaveLength(1);
    expect(data.samples[0]).toMatchObject({ kind: 'letters', text: 'А', verdict: 'wrong', results: ['other'] });

    page.once('dialog', (d) => d.accept());
    await page.locator('#btn-wr-samples-reset').click();
    await expect(page.locator('#wr-samples-count')).toHaveText('Зразків: 0');
  });

  test('a letter the app did not take but the grown-up called right: accepted, and taken from then on', async ({ page }) => {
    await page.goto('/#/settings');
    await page.locator('[data-wr-samples="on"]').click();
    await page.locator('[data-wr-strict="on"]').click();
    await page.goto(WRITE);
    const odd = await loose(page);
    await write(page, odd);
    await done(page).click();
    await expect(sheet(page)).toHaveAttribute('data-result', /^(?!ok$)[a-z]+$/);
    await page.getByRole('button', { name: '✅ Так, правильна' }).click();
    await expect(sheet(page)).toHaveAttribute('data-result', 'ok');
    await expect(page.locator('#wr-count')).toHaveText('1 / 33');
    await page.clock.runFor(1700);
    await expect(target(page)).toHaveText('Б');
    // after a reload, once «Письмо» is open, the child's «А» is still known (the app's own recognizer module)
    await page.reload();
    await expect(target(page)).toHaveText('А');
    const ok = await page.evaluate(async (s) => {
      const { recognize } = await import('/js/recognize/printed.js');
      return recognize(s, { target: 'А', caseKey: 'upper', strict: true }).ok;
    }, odd);
    expect(ok).toBe(true);
  });

  test('«Перевірка письма»: ordinary by default, strict is kept', async ({ page }) => {
    await page.goto('/#/settings');
    const group = page.getByRole('group', { name: 'Перевірка письма' });
    await expect(group.getByRole('button', { name: 'Звичайна' })).toHaveAttribute('aria-pressed', 'true');
    await group.getByRole('button', { name: 'Строга' }).click();
    await page.reload();
    await expect(group.getByRole('button', { name: 'Строга' })).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('«Письмо» as a lesson step («Напиши»)', () => {
  test('the lesson letters (capital, small) and its words; «Далі в уроці» leads on; out of the lesson the modes are back', async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      const lesson = { id: 'l1', name: 'Літера М', letters: ['М'], words: ['ма', "м'яч"], parts: ['write', 'dictation'] };
      localStorage.setItem('abetka-lessons-v1', JSON.stringify({ lessons: [lesson], activeId: 'l1', customWords: [] }));
    });
    await page.goto('/#/write/lesson');
    await expect(page.locator('#lesson-steps-title')).toHaveText('📚 Урок: 1 з 2');
    await expect(page.locator('#lesson-steps-list a')).toHaveText(['📝 Напиши', '🔊 Диктант']);
    // the lesson decides what is written: no modes to pick
    await expect(page.locator('[data-wr-kind="letters"]')).toBeHidden();
    await expect(page.locator('#wr-letter-modes')).toBeHidden();
    await expect(page.locator('#screen-write > .letter-bar')).toBeHidden();
    // М, м, then the word that fits («м'яч» has an apostrophe)
    await expect(page.locator('#wr-count')).toHaveText('0 / 3');
    await expect(target(page)).toHaveText('М');
    await write(page, await strokesOf(page, 'М', 'upper'));
    await done(page).click();
    await expect(sheet(page)).toHaveAttribute('data-result', 'ok');
    await page.clock.runFor(1700);
    await expect(target(page)).toHaveText('м');
    await write(page, await strokesOf(page, 'М', 'lower'));
    await done(page).click();
    await expect(sheet(page)).toHaveAttribute('data-result', 'ok');
    await page.clock.runFor(1700);
    await expect(target(page)).toHaveText('ма');
    await expect(sheet(page)).toHaveAttribute('data-cells', '2');
    await write(page, await cellStrokes(page, 'ма'));
    await done(page).click();
    await expect(sheet(page)).toHaveAttribute('data-result', 'ok');
    await page.clock.runFor(1700);
    await expect(hint(page)).toHaveText('Усе з уроку написано з першого разу! 🏆');
    const next = page.locator('#btn-next-wr');
    await expect(next).toContainText('Далі в уроці: Диктант');
    await expect(page.locator('#lesson-steps-list a').first()).toHaveText('✔ Напиши');
    await next.dispatchEvent('click');
    await expect(page).toHaveURL(/#\/reading\/dictation\/lesson$/);
    // the usual «Письмо» again: its modes and its own round
    await page.goto('/#/write');
    await expect((await settings(page)).locator('[data-wr-kind="letters"]')).toBeVisible();
    await expect(page.locator('#wr-count')).toHaveText('0 / 33');
    await expect(page.locator('#btn-next-wr')).toBeHidden();
    await expect(page.locator('#btn-next-wr')).toHaveText('🔁 Ще раз');
  });
});

/** The word's small letters as a hand writes them on a free line: each after the other, `gap` apart (sheet units). */
const lineStrokes = (page, text, { gap = 24, x = 30 } = {}) => page.evaluate(async ([t, g, start]) => {
  const { untraced } = await import('/js/recognize/printed.js');
  const { RAW_LETTERS_SHAPES } = await import('/js/data/letters.js');
  let at = start;
  return [...t].flatMap((ch) => {
    const st = untraced(RAW_LETTERS_SHAPES[ch.toUpperCase()].lower.print);
    const xs = st.flat().map((p) => p[0]);
    const x0 = Math.min(...xs);
    const out = st.map((s) => s.map(([px, py]) => [px - x0 + at, py]));
    at += Math.max(...xs) - x0 + g;
    return out;
  });
}, [text, gap, x]);

test.describe('«Письмо»: a free line («Рядок») for syllables and words', () => {
  test('no cells: the letters are found in the ink, each marked where it is; the choice is kept', async ({ page }) => {
    await page.goto(WRITE);
    // letters only have one sheet: no choice there
    await expect(page.locator('#wr-line-modes')).toBeHidden();
    await (await settings(page)).getByRole('button', { name: 'Слова', exact: true }).click();
    await expect(page.locator('#wr-line-modes')).toBeVisible();
    await expect((await settings(page)).getByRole('button', { name: '▦ Клітинки' })).toHaveAttribute('aria-pressed', 'true');
    await (await settings(page)).getByRole('button', { name: '➖ Рядок' }).click();
    await expect((await settings(page)).getByRole('button', { name: '➖ Рядок' })).toHaveAttribute('aria-pressed', 'true');
    await expect(sheet(page)).toHaveAttribute('data-line', 'true');
    await expect(sheet(page).locator('.wr-cell-line')).toHaveCount(0);
    const text = await target(page).textContent();
    // written closer than the cells would be, and not where the cells were
    await write(page, await lineStrokes(page, text, { gap: 18, x: 12 }));
    await done(page).click();
    await expect(sheet(page)).toHaveAttribute('data-result', 'ok');
    await expect(hint(page)).toHaveText(`Так! «${text}» ⭐`);
    await expect(cells(page).and(page.locator('.wr-cell-ok'))).toHaveCount([...text].length);
    // kept after a reload
    await page.reload();
    await expect((await settings(page)).getByRole('button', { name: '➖ Рядок' })).toHaveAttribute('aria-pressed', 'true');
    await expect(sheet(page)).toHaveAttribute('data-line', 'true');
  });

  test('letters run into each other: told to leave a gap; a wrong letter is marked and only it is written again', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('abetka-settings-v1', JSON.stringify({ writeKind: 'words', writeLine: 'line' })));
    await page.goto(WRITE);
    const text = await target(page).textContent();
    const n = [...text].length;
    // one long scribble across the line: no letters to tell apart
    await write(page, [Array.from({ length: 40 }, (_, i) => [20 + i * 2.5 * n, 200 + 30 * Math.sin(i)])]);
    await done(page).click();
    await expect(sheet(page)).toHaveAttribute('data-result', Array(n).fill('joined').join(' '));
    await expect(hint(page)).toHaveText('Не видно, де яка літера. Пиши кожну окремо, з проміжком.');
    await expect(cells(page)).toHaveCount(1);
    await expect(sheet(page).locator('.wr-ink *')).toHaveCount(0);
    // the first letter swapped for another one: the rest is right
    const other = text[0] === 'о' ? 'х' : 'о';
    const swapped = await lineStrokes(page, other + text.slice(1), { gap: 24 });
    const otherCount = (await lineStrokes(page, other)).length;
    const rest = swapped.slice(otherCount);
    await write(page, swapped);
    await done(page).click();
    await expect(sheet(page).locator('.wr-cell-wrong')).toHaveCount(1);
    await expect(sheet(page).locator('.wr-cell-ok')).toHaveCount(n - 1);
    // the second miss: the model of the letter shows where it was written
    await expect(hint(page)).toHaveText('Одна літера не вийшла — вона позначена. Перепиши її. Подивись, як її пишуть.');
    await expect(sheet(page).locator('.wr-model > *')).not.toHaveCount(0);
    // the right letters stay on the sheet; the wrong one is cleared and written again before them
    await expect(sheet(page).locator('.wr-ink > *')).toHaveCount(rest.length);
    const first = await lineStrokes(page, text[0]);
    const right = Math.max(...first.flat().map((p) => p[0]));
    const restX = Math.min(...rest.flat().map((p) => p[0]));
    await write(page, first.map((st) => st.map(([x, y]) => [x + restX - 24 - right, y])));
    await done(page).click();
    await expect(sheet(page)).toHaveAttribute('data-result', 'ok');
  });
});
