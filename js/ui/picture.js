import { pictureSrc } from '../data/word-pictures.js';

/**
 * Puts a picture into el: the drawing when the emoji has one (see data/word-pictures.js), else the emoji.
 * If the drawing fails to load, the emoji takes its place. The emoji stays in data-picture either way.
 */
export function showPicture(el, picture) {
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
  img.addEventListener('error', () => {
    if (img.parentElement === el) el.textContent = picture;
  }, { once: true });
  el.appendChild(img);
}
