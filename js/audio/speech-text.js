/**
 * Підготовка тексту до озвучення (чисті функції, без доступу до браузера — легко тестувати).
 */

// «Аа», «Бб», «Її» (велика + така сама маленька окремим словом) → «А», «Б», «Ї».
// Синтезатор мовлення інакше читає таку пару як дві літери: «А-а».
const LETTER_PAIR = /(?<![\p{L}\-’'])(\p{Lu})(\p{Ll})(?![\p{L}\-’'])/gu;

export function collapseLetterPairs(text) {
  return text.replace(LETTER_PAIR, (match, upper, lower) => (upper.toLowerCase() === lower ? upper : match));
}

// Емодзі та зірочки (⭐☆🔊) голос або пропускає, або читає назвою — прибираємо їх.
const PICTOGRAPHS = /[\p{Extended_Pictographic}☆️]/gu;

export function prepareSpeechText(text) {
  return collapseLetterPairs(String(text || ''))
    .replace(PICTOGRAPHS, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
