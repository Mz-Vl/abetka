import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { LADDER_WORDS } from '../../js/data/reading.js';
import { SENTENCES } from '../../js/data/sentences.js';
import { PICTURES_DIR, pictureSlug, pictureSrc } from '../../js/data/word-pictures.js';

const dir = new URL('../../img/words/', import.meta.url);
const files = readdirSync(dir);

describe('pictureSlug', () => {
  it.each([
    ['кіт', 'kit'], ['кит', 'kyt'], ['ліс', 'lis'], ['лис', 'lys'], ['черепаха', 'cherepakha'],
    ['ножиці', 'nozhytsi'], ['шкарпетки', 'shkarpetky'], ['дощ', 'doshch'], ['Жаба', 'zhaba'],
  ])('%s → %s', (word, slug) => {
    expect(pictureSlug(word)).toBe(slug);
  });

  it('gives every reading word its own plain Latin name', () => {
    const slugs = LADDER_WORDS.map((w) => pictureSlug(w.word));
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) expect(s).toMatch(/^[a-z]+$/);
  });
});

describe('the drawings in img/words', () => {
  it('are there for every reading word, and only for them', () => {
    expect(files.sort()).toEqual(LADDER_WORDS.map((w) => `${pictureSlug(w.word)}.svg`).sort());
  });

  it.each(files)('%s is one 256×256 SVG with the shared outline, no scripts, text or outside links', (file) => {
    const svg = readFileSync(new URL(file, dir), 'utf8');
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">')).toBe(true);
    expect(svg.trimEnd().endsWith('</svg>')).toBe(true);
    expect(svg).toContain('stroke="#3a2c28"');
    expect(svg).not.toMatch(/<script|<text|<image|<foreignObject|href=|on[a-z]+=/i);
    expect(svg.length).toBeLessThan(6000);
  });
});

describe('pictureSrc', () => {
  it('finds the drawing of a word by its emoji', () => {
    expect(pictureSrc('🐱')).toBe(`${PICTURES_DIR}kit.svg`);
    expect(pictureSrc('🐳')).toBe(`${PICTURES_DIR}kyt.svg`);
    expect(pictureSrc('🌲')).toBe(`${PICTURES_DIR}lis.svg`);
  });

  it('has a drawing for every reading word', () => {
    for (const w of LADDER_WORDS) expect(files).toContain(pictureSrc(w.picture).slice(PICTURES_DIR.length));
  });

  it('is null for an emoji with no drawing and for no picture', () => {
    expect(pictureSrc('🌊')).toBeNull();
    expect(pictureSrc('')).toBeNull();
    expect(pictureSrc(undefined)).toBeNull();
  });

  it('gives sentences with a reading word’s emoji the same drawing', () => {
    const drawn = SENTENCES.filter((s) => pictureSrc(s.picture));
    expect(drawn.length).toBeGreaterThan(0);
    expect(drawn.map((s) => s.text)).toContain('Сова на сосні.');
  });
});
