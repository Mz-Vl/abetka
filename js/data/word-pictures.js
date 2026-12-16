import { LADDER_WORDS } from './reading.js';

/**
 * Drawn pictures for the reading words: one SVG per word of LADDER_WORDS in img/words/, named by the word
 * in Latin letters («кіт» → kit.svg). A picture is found by its emoji, so sentences, rhymes and own words
 * with the same emoji get the same drawing; any other emoji is shown as it is.
 */

export const PICTURES_DIR = 'img/words/';

const LATIN = {
  а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z', и: 'y', і: 'i', ї: 'i', й: 'i',
  к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts',
  ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ю: 'iu', я: 'ia',
};

/** The file name of a word's picture, without «.svg»: «черепаха» → «cherepakha». */
export function pictureSlug(word) {
  return [...word.toLowerCase()].map((c) => LATIN[c] ?? c).join('');
}

const WORD_OF_PICTURE = new Map(LADDER_WORDS.map((w) => [w.picture, w.word]));

/** The drawing for an emoji, or null when there is none (the emoji itself is shown then). */
export function pictureSrc(picture) {
  const word = picture ? WORD_OF_PICTURE.get(picture) : undefined;
  return word ? `${PICTURES_DIR}${pictureSlug(word)}.svg` : null;
}
