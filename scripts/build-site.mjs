/**
 * Assembles the deployable site into _site/ and adds ?v=<version> to every CSS/JS URL
 * (index.html links and relative ES module imports).
 *
 * Why: GitHub Pages lets browsers cache files for ~10 minutes (Safari sometimes longer).
 * Without a version a browser can combine a new index.html with an old styles.css or
 * old modules from its cache, which breaks the layout after an update.
 *
 * Usage: node scripts/build-site.mjs [version]   (defaults to GITHUB_SHA or "dev")
 */
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Adds ?v=version to relative .js specifiers in static imports/exports and in import('./x.js') — the exercises loaded
 * when their screen opens too, so they are kept for offline use and never come from an old version's cache.
 */
export function stampModuleImports(code, version) {
  return code.replace(/(\bfrom\s*|\bimport\s*(?:\(\s*)?)(['"])(\.{1,2}\/[^'"?]+\.js)\2/g, (_, kw, q, path) => `${kw}${q}${path}?v=${version}${q}`);
}

/** Adds ?v=version to local stylesheet and script URLs in the page. */
export function stampHtml(html, version) {
  return html.replace(/(<(?:link|script)\b[^>]*?\s(?:href|src)=")((?:css|js)\/[^"?]+\.(?:css|js))"/g, (_, head, url) => `${head}${url}?v=${version}"`);
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

/** Fills the service worker with the version and the list of files to keep on the device. */
export function stampServiceWorker(code, version, files) {
  return code
    .replace(/^const VERSION = '[^']*';$/m, `const VERSION = '${version}';`)
    .replace(/^const PRECACHE = \[\];$/m, `const PRECACHE = ${JSON.stringify(files)};`);
}

/** The URL the page asks for: './' for the page itself, ?v= on CSS and JS (as stampHtml and stampModuleImports add). */
export function precacheUrl(path, version) {
  if (path === 'index.html') return './';
  return /\.(css|js)$/.test(path) ? `${path}?v=${version}` : path;
}

export function buildSite({ root, out, version }) {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const entry of ['index.html', 'icon.svg', 'manifest.webmanifest', 'sw.js', 'css', 'js', 'img']) cpSync(join(root, entry), join(out, entry), { recursive: true });
  // the recorded sounds for reading (their README stays in the repo)
  cpSync(join(root, 'sounds'), join(out, 'sounds'), { recursive: true, filter: (src) => !src.endsWith('README.md') });
  writeFileSync(join(out, 'index.html'), stampHtml(readFileSync(join(out, 'index.html'), 'utf8'), version));
  for (const file of walk(join(out, 'js')).filter((f) => f.endsWith('.js'))) {
    writeFileSync(file, stampModuleImports(readFileSync(file, 'utf8'), version));
  }
  // everything the app needs offline; the licence and README files next to the fonts are not needed
  const files = walk(out)
    .map((f) => relative(out, f).split(sep).join('/'))
    .filter((f) => f !== 'sw.js' && !/\.(md|txt)$/.test(f))
    .sort()
    .map((f) => precacheUrl(f, version));
  writeFileSync(join(out, 'sw.js'), stampServiceWorker(readFileSync(join(out, 'sw.js'), 'utf8'), version, files));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const version = (process.argv[2] || process.env.GITHUB_SHA || 'dev').slice(0, 12);
  const out = join(root, '_site');
  buildSite({ root, out, version });
  console.log(`Built ${out} (version ${version})`);
}
