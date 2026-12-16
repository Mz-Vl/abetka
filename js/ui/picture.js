import { pictureSrc } from '../data/word-pictures.js';

/**
 * Puts a picture into el: the drawing when the emoji has one (see data/word-pictures.js), else the emoji.
 * If the drawing fails to load, the emoji takes its place. The emoji stays in data-picture either way.
 * lazy — the drawing is loaded only when it comes near the screen (a long grid of them).
 */
export function showPicture(el, picture, { lazy = false } = {}) {
  el.dataset.picture = picture || '';
  el.textContent = '';
  const src = pictureSrc(picture);
  if (!src) {
    el.textContent = picture || '';
    return;
  }
  const img = document.createElement('img');
  img.className = 'word-pic';
  img.src = src;
  img.alt = '';
  img.draggable = false;
  if (lazy) img.loading = 'lazy';
  img.addEventListener('error', () => {
    if (img.parentElement === el) el.textContent = picture;
  }, { once: true });
  el.appendChild(img);
}
