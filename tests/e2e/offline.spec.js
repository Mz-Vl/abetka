import { test, expect } from './fixtures.js';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { buildSite } from '../../scripts/build-site.mjs';

/**
 * Work without the internet. The published site (scripts/build-site.mjs) is built into a temporary folder and served
 * by a small server of its own; "offline" is that server really stopped, not an emulation.
 */

const ROOT = join(import.meta.dirname, '../..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

function serve(dir) {
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = normalize(join(dir, path.endsWith('/') ? `${path}index.html` : path));
    if (!file.startsWith(dir + sep)) { res.writeHead(403).end(); return; }
    try {
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' }).end(readFileSync(file));
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

const stop = (server) => new Promise((resolve) => { server.closeAllConnections(); server.close(resolve); });

let dir;
let server;
let base;

const status = (page) => page.locator('#offline-status');

test.describe('Offline', () => {
  test.beforeEach(async () => {
    dir = join(mkdtempSync(join(tmpdir(), 'abetka-offline-')), '_site');
    buildSite({ root: ROOT, out: dir, version: 'v1' });
    server = await serve(dir);
    base = `http://127.0.0.1:${server.address().port}/`;
  });

  test.afterEach(async () => {
    if (server.listening) await stop(server);
  });

  test('the published site keeps every file on the device and says so in the settings', async ({ page }) => {
    await page.goto(`${base}#/settings`);
    await expect(status(page)).toHaveAttribute('data-state', 'ready');
    await expect(status(page)).toContainText('працює й без інтернету');
    const { cached, precache } = await page.evaluate(async () => {
      const cache = await caches.open('abetka-v1');
      const keys = (await cache.keys()).map((r) => r.url.replace(location.origin + '/', ''));
      const sw = await (await fetch('sw.js')).text();
      return { cached: keys, precache: JSON.parse(sw.match(/^const PRECACHE = (.*);$/m)[1]) };
    });
    expect(precache).toContain('./');
    expect(precache).toContain('js/app.js?v=v1');
    // an exercise loaded when its screen opens: the app asks for it with the version, as kept
    expect(precache).toContain('js/features/scales-trainer.js?v=v1');
    expect(precache).toContain('css/styles.css?v=v1');
    expect(precache.some((u) => u.startsWith('sounds/'))).toBe(true);
    expect(precache.some((u) => u.startsWith('css/fonts/'))).toBe(true);
    expect(cached.map((u) => (u === '' ? './' : u)).sort()).toEqual([...precache].sort());
  });

  test('without the internet the app still opens and works: letters, reading pictures, maths, sounds, fonts', async ({ page }) => {
    const notLoaded = [];
    page.on('console', (m) => { if (m.text().includes('Exercise not loaded')) notLoaded.push(m.text()); });
    await page.goto(base);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await stop(server);

    await page.goto(`${base}#/letter/%D0%90/forms`);
    await expect(page.locator('.form-card')).toHaveCount(4);
    await page.goto(`${base}#/math/scales`);
    await expect(page.locator('#screen-scales')).toBeVisible();
    // its module (loaded only now) came from the device: the exercise is made
    await expect(page.locator('body')).not.toHaveAttribute('aria-busy', 'true');
    expect(notLoaded).toEqual([]);
    await page.goto(`${base}#/reading/pictures`);
    const pic = page.locator('#screen-pictures img, #screen-pictures .pic-option').first();
    await expect(pic).toBeVisible();
    const offline = await page.evaluate(async () => {
      await document.fonts.ready;
      const sound = await fetch('sounds/m.mp3').then((r) => r.status, () => 'failed');
      const img = await fetch('img/words/kit.svg').then((r) => r.status, () => 'failed');
      return { sound, img, rubik: document.fonts.check('800 20px Rubik', 'Аа')};
    });
    expect(offline).toEqual({ sound: 200, img: 200, rubik: true });
    // reloading the page itself without the internet
    await page.reload();
    await expect(page.locator('#screen-pictures')).toBeVisible();
    // the page opened by another address of the same app: index.html, or with a query (a shared link)
    await page.goto(`${base}index.html#/math`);
    await expect(page.locator('#screen-math')).toBeVisible();
    await page.goto(`${base}?from=home#/`);
    await expect(page.locator('#screen-home')).toBeVisible();
  });

  test('a new version replaces the old one: new files, the old cache is gone', async ({ page }) => {
    await page.goto(base);
    await page.evaluate(() => navigator.serviceWorker.ready);
    buildSite({ root: ROOT, out: dir, version: 'v2' });
    await page.reload();
    await expect.poll(() => page.evaluate(() => caches.keys()), { timeout: 15000 }).toEqual(['abetka-v2']);
    expect(await page.evaluate(() => document.querySelector('script[type=module]').getAttribute('src'))).toBe('js/app.js?v=v2');
    await stop(server);
    await page.reload();
    expect(await page.evaluate(() => document.querySelector('script[type=module]').getAttribute('src'))).toBe('js/app.js?v=v2');
    await expect(page.locator('#screen-home')).toBeVisible();
  });

  test('can be installed: the manifest and its icons', async ({ page }) => {
    await page.goto(base);
    const href = await page.locator('link[rel=manifest]').getAttribute('href');
    const manifest = await (await page.request.get(base + href)).json();
    expect(manifest).toMatchObject({ short_name: 'Першачок', lang: 'uk', display: 'standalone', start_url: './', scope: './' });
    const sizes = await page.evaluate(async (icons) => Promise.all(icons.map(async (icon) => {
      const img = new Image();
      img.src = icon.src;
      await img.decode();
      return `${icon.purpose} ${icon.sizes === 'any' ? 'any' : `${img.naturalWidth}x${img.naturalHeight}`} ${icon.sizes}`;
    })), manifest.icons);
    expect(sizes).toEqual(['any 192x192 192x192', 'any 512x512 512x512', 'maskable 512x512 512x512', 'any any any']);
    const apple = await page.locator('link[rel=apple-touch-icon]').getAttribute('href');
    expect((await page.request.get(base + apple)).status()).toBe(200);
  });
});

test('in development nothing is registered, so a cache never hides a change', async ({ page, baseURL }) => {
  await page.goto(`${baseURL}#/settings`);
  await expect(status(page)).toHaveAttribute('data-state', 'dev');
  await page.waitForTimeout(300);
  expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
});
