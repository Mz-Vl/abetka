import { describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildSite, stampHtml, stampModuleImports } from '../../scripts/build-site.mjs';

describe('stampModuleImports', () => {
  it.each([
    [`import { a } from './ui/dom.js';`, `import { a } from './ui/dom.js?v=abc';`],
    [`import { b } from '../config/grid.js';`, `import { b } from '../config/grid.js?v=abc';`],
    [`export { c } from "./c.js";`, `export { c } from "./c.js?v=abc";`],
    [`import './side-effect.js';`, `import './side-effect.js?v=abc';`],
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
    expect(readdirSync(out).sort()).toEqual(['css', 'icon.svg', 'img', 'index.html', 'js', 'sounds']);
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

  it('versions styles.css and app.js in index.html', () => {
    const html = readFileSync(join(out, 'index.html'), 'utf8');
    expect(html).toContain('href="css/styles.css?v=test123"');
    expect(html).toContain('src="js/app.js?v=test123"');
  });

  it('leaves no unversioned relative import in any module', () => {
    const offenders = walk(join(out, 'js')).filter((f) => /from\s*['"]\.{1,2}\/[^'"?]+\.js['"]/.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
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
