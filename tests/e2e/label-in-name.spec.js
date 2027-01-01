import { expect, test } from './fixtures.js';
import { letterUrl, stubSpeech } from './helpers.js';

/**
 * WCAG 2.5.3 «Label in Name»: a control's accessible name contains the text it shows, so a voice-control user
 * can say what they see («натисни Мм»). axe does not check this by default (its rule is experimental), so this does:
 * for every visible control with an aria-label or aria-labelledby, its visible text — without aria-hidden parts,
 * spaces and punctuation — must be inside the name.
 */
const SCREENS = [
  '/', letterUrl('А', 'upper'), letterUrl('А', 'lower'), letterUrl('А', 'forms'), letterUrl('А', 'game'), letterUrl('А', 'words'),
  '/#/script', '/#/similar', '/#/speech', '/#/speech/mirror', '/#/speech/word', '/#/speech/cluster', '/#/speech/sound', '/#/say', '/#/say/м',
  '/#/reading', '/#/reading/ladder', '/#/reading/words', '/#/reading/pictures', '/#/reading/sentences', '/#/reading/dictation',
  '/#/reading/with/м', '/#/reading/pick', '/#/reading/pick/words', '/#/reading/pick/sentences',
  '/#/math', '/#/math/digits', '/#/math/7', '/#/math/line', '/#/math/count', '/#/math/neighbors', '/#/math/shapes',
  '/#/math/examples', '/#/math/compare', '/#/math/bonds', '/#/math/scales', '/#/math/schulte',
  '/#/parents', '/#/lessons', '/#/own', '/#/settings', '/#/stats', '/#/voice-check',
];

/** In the page: the controls whose visible text is not in their name. */
function mismatches() {
  const norm = (t) => (t || '').toLowerCase().normalize('NFC').replace(/[\u2019'ʼ]/g, '’').replace(/[^\p{L}\p{N}’]+/gu, '');
  const shown = (el) => {
    let text = '';
    const walk = (n) => {
      if (n.nodeType === Node.TEXT_NODE) { text += n.textContent; return; }
      if (n.nodeType !== Node.ELEMENT_NODE || n.getAttribute('aria-hidden') === 'true' || n.hidden) return;
      const cs = getComputedStyle(n);
      if (cs.display === 'none' || cs.visibility === 'hidden' || n.classList.contains('visually-hidden')) return;
      n.childNodes.forEach(walk);
    };
    walk(el);
    return text;
  };
  const out = [];
  const controls = document.querySelectorAll('button, a[href], summary, [role="button"], [role="tab"], [role="link"], [role="checkbox"], [role="radio"], [role="switch"]');
  for (const el of controls) {
    if (!el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') continue;
    const name = el.getAttribute('aria-label')
      || (el.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean).map((id) => document.getElementById(id)?.textContent || '').join(' ');
    if (!name) continue; // named by its own content: nothing to compare
    const text = norm(shown(el));
    if (text && !norm(name).includes(text)) out.push(`${el.id ? `#${el.id}` : el.className}: shows «${shown(el).trim()}», named «${name}»`);
  }
  return out;
}

test.describe('Label in Name (WCAG 2.5.3)', () => {
  test.beforeEach(async ({ page }) => {
    await stubSpeech(page);
    // some progress, so the marks, the counter and «Успіхи дитини» have something to show
    await page.addInitScript(() => {
      if (localStorage.getItem('abetka-progress-v1')) return;
      localStorage.setItem('abetka-progress-v1', JSON.stringify({
        'А': { upper: 3, lower: 3, upperTimes: 2, lowerTimes: 2, game: [0, 1, 2, 3] },
        'Ь': { upper: 1, lower: 0, game: [] },
      }));
    });
  });

  for (const url of SCREENS) {
    test(`every control on ${url} has what it shows in its name`, async ({ page }) => {
      await page.goto(url);
      await page.waitForTimeout(300);
      expect(await page.evaluate(mismatches)).toEqual([]);
    });
  }

  test('the names that used to differ: the header, the counter, the rhyme chips, the form cards, «Ь»', async ({ page }) => {
    await page.goto('/#/say');
    await expect(page.locator('.brand')).toHaveAccessibleName(/^Літери (Першачок )?— на головну$/); // «Першачок» is hidden on a phone
    await expect(page.locator('.tw-chip[data-letter="М"]')).toHaveAccessibleName('Мм: чистомовки на М');
    await page.goto(letterUrl('А', 'forms'));
    await expect(page.locator('#progress-counter')).toHaveAccessibleName('1/33 літер вивчено. Показати успіхи');
    await expect(page.locator('#reference-grid .form-card').first()).toHaveAccessibleName(/^Велика друкована — послухати$/);
    await page.goto('/');
    await page.getByRole('button', { name: 'Усі літери (33)' }).click();
    await expect(page.locator('#letter-groups-container .letter-chip-btn', { hasText: /^Ь$/ })).toHaveAccessibleName('Ь — знак м’якшення, почато');
  });
});
