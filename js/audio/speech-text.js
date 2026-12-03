/**
 * Preparing text for speech (pure functions with no browser access — easy to unit test).
 */

// "Аа", "Бб", "Її" (capital + the same lowercase letter as a standalone word) → "А", "Б", "Ї".
// Otherwise speech synthesis reads such a pair as two letters: "А-а".
const LETTER_PAIR = /(?<![\p{L}\-’'])(\p{Lu})(\p{Ll})(?![\p{L}\-’'])/gu;

export function collapseLetterPairs(text) {
  return text.replace(LETTER_PAIR, (match, upper, lower) => (upper.toLowerCase() === lower ? upper : match));
}

// Emoji and stars (⭐☆🔊) are either skipped or read out by name — strip them.
const PICTOGRAPHS = /[\p{Extended_Pictographic}☆️]/gu;

export function prepareSpeechText(text) {
  return collapseLetterPairs(String(text || ''))
    .replace(PICTOGRAPHS, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
