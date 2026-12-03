import { describe, expect, it } from 'vitest';
import { collapseLetterPairs, prepareSpeechText } from '../../js/audio/speech-text.js';
import { LETTER_PHONETICS, UKRAINIAN_ALPHABET_ORDER } from '../../js/data/alphabet.js';
import { ALPHABET_DATA } from '../../js/data/letters.js';

describe('letter name speech — no doubled "АА"', () => {
  it.each([
    ['Це буква Аа.', 'Це буква А.'],
    ['Літера «Аа»', 'Літера «А»'],
    ['Усі 4 форми: «Її»', 'Усі 4 форми: «Ї»'],
    ['Пишемо Ее та Єє', 'Пишемо Е та Є'],
  ])('"%s" → "%s"', (input, expected) => {
    expect(collapseLetterPairs(input)).toBe(expected);
  });

  it.each([
    'Бе', 'Ка', 'Ем', 'Ну', 'Ма', 'Мама', 'Аня', 'Ой', 'Уу-ух',
  ])('leaves ordinary words and consonant names intact: "%s"', (word) => {
    expect(collapseLetterPairs(word)).toBe(word);
  });

  it('strips stars and emoji', () => {
    expect(prepareSpeechText('🌟 Молодець! ⭐⭐☆')).toBe('Молодець!');
  });

  it.each(UKRAINIAN_ALPHABET_ORDER)('pronunciation of letter %s has no "Аа"-style pair', (ch) => {
    expect(LETTER_PHONETICS[ch].spoken).toBe(collapseLetterPairs(LETTER_PHONETICS[ch].spoken));
    expect(LETTER_PHONETICS[ch].spoken).not.toMatch(new RegExp(`${ch}${ch.toLowerCase()}`));
  });

  it.each(UKRAINIAN_ALPHABET_ORDER)('every phrase for letter %s says its name once', (ch) => {
    const d = ALPHABET_DATA[ch];
    const phrases = [
      d.uppercase.morphStartSpeech, d.uppercase.morphDoneSpeech,
      d.lowercase.morphStartSpeech, d.lowercase.morphDoneSpeech,
      ...d.forms.map((f) => f.speechText),
    ];
    const pair = new RegExp(`(?<!\\p{L})${ch}${ch.toLowerCase()}(?!\\p{L})`, 'u');
    phrases.forEach((p) => expect(p).not.toMatch(pair));
  });
});
