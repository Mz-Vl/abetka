import { expect, test } from './fixtures.js';
import { letterUrl, stubSpeech } from './helpers.js';

// WCAG 1.4.3 relative luminance and contrast ratio
const contrast = (fg, bg) => {
  const lum = (rgb) => {
    const [r, g, b] = rgb.match(/\d+/g).slice(0, 3).map((v) => {
      const c = Number(v) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [hi, lo] = [lum(fg), lum(bg)].sort((a, b) => b - a);
  return (hi + 0.05) / (lo + 0.05);
};

test.beforeEach(async ({ page }) => stubSpeech(page));

// A mode not open yet («✏️ Штрихи» before watching) is greyed, but it still answers a tap with what to do first, so
// its text must be as readable as any. axe skips it (aria-disabled), Lighthouse's axe does not: it found 2.9:1.
for (const scheme of ['light', 'dark']) {
  test(`a locked mode button keeps a 4.5:1 text contrast (${scheme} theme)`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(letterUrl('М', 'upper'));
    const btn = page.locator('button[data-stage="1"][data-mode="strokes"]');
    await expect(btn).toHaveClass(/locked/);
    const [fg, bg] = await btn.evaluate((el) => {
      const color = getComputedStyle(el).color;
      let n = el;
      let back = 'rgba(0, 0, 0, 0)';
      while (n && /rgba\(.*, 0\)|transparent/.test(back)) { back = getComputedStyle(n).backgroundColor; n = n.parentElement; }
      return [color, back];
    });
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
}
