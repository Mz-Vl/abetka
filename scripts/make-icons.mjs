/**
 * Draws the app icons (img/icons/*.png) from the brand badge: the blue magnet with «Аа» in Rubik.
 * Needs the dev server: PORT=8090 node scripts/serve.mjs, then: node scripts/make-icons.mjs [baseURL]
 */
import { chromium } from 'playwright';

const base = process.argv[2] || 'http://localhost:8090/';
const ICONS = [
  { file: 'icon-192.png', size: 192, maskable: false },
  { file: 'icon-512.png', size: 512, maskable: false },
  { file: 'icon-maskable-512.png', size: 512, maskable: true },
  { file: 'apple-touch-icon.png', size: 180, maskable: true },
];

const page = (size, maskable) => `<!doctype html><html><head><base href="${base}"><style>
  @font-face { font-family: Rubik; font-weight: 800; src: url(css/fonts/rubik-cyrillic.woff2) format('woff2'); }
  html, body { margin: 0; width: ${size}px; height: ${size}px; background: ${maskable ? '#1e5bb8' : 'transparent'}; }
  .badge { position: absolute; inset: ${maskable ? 0 : size * 0.04}px; border-radius: ${maskable ? 0 : size * 0.22}px;
    background: #1e5bb8; box-shadow: ${maskable ? 'none' : `inset 0 -${size * 0.05}px 0 #123a78`}; display: flex; align-items: center; justify-content: center; }
  .text { font: 800 ${size * (maskable ? 0.36 : 0.44)}px Rubik, sans-serif; color: #fff; transform: rotate(-4deg); margin-top: -${size * 0.03}px; }
</style></head><body><div class="badge"><span class="text">Аа</span></div></body></html>`;

const browser = await chromium.launch();
for (const { file, size, maskable } of ICONS) {
  const p = await browser.newPage({ viewport: { width: size, height: size } });
  await p.setContent(page(size, maskable));
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: `img/icons/${file}`, omitBackground: !maskable });
  await p.close();
}
await browser.close();
console.log('Icons written to img/icons/');
