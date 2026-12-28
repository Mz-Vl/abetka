import { describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildSite, precacheUrl, stampHtml, stampModuleImports, stampServiceWorker } from '../../scripts/build-site.mjs';

describe('stampModuleImports', () => {
  it.each([
    [`import { a } from './ui/dom.js';`, `import { a } from './ui/dom.js?v=abc';`],
    [`import { b } from '../config/grid.js';`, `import { b } from '../config/grid.js?v=abc';`],
    [`export { c } from "./c.js";`, `export { c } from "./c.js?v=abc";`],
    [`import './side-effect.js';`, `import './side-effect.js?v=abc';`],
    [`const m = await import('./features/x.js');`, `const m = await import('./features/x.js?v=abc');`],
    [`lazy(() => import( "../app.js"))`, `lazy(() => import( "../app.js?v=abc"))`],
  ])('versions %s', (input, expected) => {
    expect(stampModuleImports(input, 'abc')).toBe(expected);
  });

  it('leaves non-relative and already versioned specifiers alone', () => {
    const code = `import x from 'pkg';\nimport y from './y.js?v=old';\nconst s = 'from ./z.js';`;
    expect(stampModuleImports(code, 'abc')).toBe(code);
  });
});

describe('stampHtml', () => {
  it('versions the stylesheet and the entry script only', () => {
    const html = '<link rel="icon" href="icon.svg"><link rel="stylesheet" href="css/styles.css"><script type="module" src="js/app.js"></script>';
    expect(stampHtml(html, 'abc')).toBe('<link rel="icon" href="icon.svg"><link rel="stylesheet" href="css/styles.css?v=abc"><script type="module" src="js/app.js?v=abc"></script>');
  });
});

describe('buildSite on the real project', () => {
  const out = join(mkdtempSync(join(tmpdir(), 'abetka-site-')), '_site');
  buildSite({ root: join(import.meta.dirname, '../..'), out, version: 'test123' });
  const walk = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));

  it('contains only the app files', () => {
    expect(readdirSync(out).sort()).toEqual(['css', 'icon.svg', 'img', 'index.html', 'js', 'manifest.webmanifest', 'sounds', 'sw.js']);
  });

  it('copies every recorded sound, but not the README about them', () => {
    const sounds = readdirSync(join(out, 'sounds'));
    expect(sounds).not.toContain('README.md');
    expect(sounds.sort()).toEqual(readdirSync(join(import.meta.dirname, '../../sounds')).filter((f) => f.endsWith('.mp3')).sort());
  });

  it('copies every font the stylesheet uses, with its licence', () => {
    const css = readFileSync(join(out, 'css', 'styles.css'), 'utf8');
    const used = [...css.matchAll(/url\((fonts\/[^)]+)\)/g)].map((m) => m[1]);
    expect(used.length).toBe(6);
    for (const f of used) expect(existsSync(join(out, 'css', f)), f).toBe(true);
    expect(existsSync(join(out, 'css', 'fonts', 'OFL.txt'))).toBe(true);
  });

  it('copies every word picture', () => {
    expect(readdirSync(join(out, 'img', 'words')).sort()).toEqual(readdirSync(join(import.meta.dirname, '../../img/words')).sort());
  });

  it('versions styles.css and app.js in index.html; the exercises loaded later are versioned too', () => {
    const html = readFileSync(join(out, 'index.html'), 'utf8');
    expect(html).toContain('href="css/styles.css?v=test123"');
    expect(html).toContain('src="js/app.js?v=test123"');
    expect(readFileSync(join(out, 'js', 'app.js'), 'utf8')).toContain("import('./features/number-line.js?v=test123')");
  });

  it('leaves no unversioned relative import in any module', () => {
    const offenders = walk(join(out, 'js')).filter((f) => /(from\s*|import\s*\(\s*)['"]\.{1,2}\/[^'"?]+\.js['"]/.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });
});

describe('the service worker of the build', () => {
  const out = join(mkdtempSync(join(tmpdir(), 'abetka-sw-')), '_site');
  buildSite({ root: join(import.meta.dirname, '../..'), out, version: 'abc123' });
  const sw = readFileSync(join(out, 'sw.js'), 'utf8');
  const precache = JSON.parse(sw.match(/^const PRECACHE = (.*);$/m)[1]);
  const walk = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
  const files = walk(out).map((f) => f.slice(out.length + 1));

  it('knows its version', () => {
    expect(sw).toMatch(/^const VERSION = 'abc123';$/m);
  });

  it('keeps every file the app needs, by the URL the page asks for', () => {
    const expected = files.filter((f) => f !== 'sw.js' && !/\.(md|txt)$/.test(f)).map((f) => precacheUrl(f, 'abc123'));
    expect([...precache].sort()).toEqual(expected.sort());
    expect(precache).toContain('./');
    expect(precache).not.toContain('index.html');
    expect(precache).toContain('js/app.js?v=abc123');
    expect(precache).toContain('js/ui/offline.js?v=abc123');
    expect(precache).toContain('css/fonts/rubik-cyrillic.woff2');
    expect(precache).toContain('img/words/kit.svg');
    expect(precache).toContain('sounds/m.mp3');
    expect(precache).toContain('manifest.webmanifest');
    expect(precache).not.toContain('sw.js');
    expect(precache.filter((u) => /\.(md|txt)$/.test(u))).toEqual([]);
  });

  it('every icon of the manifest is kept', () => {
    const manifest = JSON.parse(readFileSync(join(out, 'manifest.webmanifest'), 'utf8'));
    for (const icon of manifest.icons) expect(precache, icon.src).toContain(icon.src);
  });

  it('the source worker stays empty: development caches nothing', () => {
    const src = readFileSync(join(import.meta.dirname, '../../sw.js'), 'utf8');
    expect(src).toMatch(/^const VERSION = 'dev';$/m);
    expect(src).toMatch(/^const PRECACHE = \[\];$/m);
  });
});

describe('stampServiceWorker / precacheUrl', () => {
  it('fills in the version and the list', () => {
    const code = "const VERSION = 'dev';\nconst PRECACHE = [];\nconst CACHE = `abetka-${VERSION}`;";
    expect(stampServiceWorker(code, 'v9', ['./', 'a.js?v=v9'])).toBe("const VERSION = 'v9';\nconst PRECACHE = [\"./\",\"a.js?v=v9\"];\nconst CACHE = `abetka-${VERSION}`;");
  });

  it.each([
    ['index.html', './'],
    ['js/app.js', 'js/app.js?v=v9'],
    ['css/styles.css', 'css/styles.css?v=v9'],
    ['css/fonts/rubik-latin.woff2', 'css/fonts/rubik-latin.woff2'],
    ['img/words/kit.svg', 'img/words/kit.svg'],
    ['sounds/m.mp3', 'sounds/m.mp3'],
  ])('%s → %s', (path, url) => {
    expect(precacheUrl(path, 'v9')).toBe(url);
  });
});

describe('recorded sounds', () => {
  it('are in sounds/ with plain Latin file names (they are loaded by URL)', () => {
    const files = readdirSync(new URL('../../sounds/', import.meta.url)).filter((f) => f !== 'README.md');
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) expect(f).toMatch(/^[a-z]+\.mp3$/);
    const root = readdirSync(new URL('../../', import.meta.url));
    expect(root.filter((f) => f.endsWith('.mp3'))).toEqual([]);
  });
});
