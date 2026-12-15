import { describe, expect, it } from 'vitest';
import { LETTER_PHONETICS, UKRAINIAN_ALPHABET_ORDER, shownCase, spokenCase } from '../../js/data/alphabet.js';
import { ALPHABET_DATA } from '../../js/data/letters.js';

/**
 * A letter and its sound are not the same: the screen shows the letter itself («буква «Ж»»),
 * the voice says its name («буква Же»).
 */
describe('letter names: the letter on the screen, its name in the voice', () => {
  for (const ch of UKRAINIAN_ALPHABET_ORDER) {
    it(`«${ch}»`, () => {
      const d = ALPHABET_DATA[ch];
      const spoken = LETTER_PHONETICS[ch].spoken;
      const shown = [
        d.uppercase.morphDoneHint, d.lowercase.morphDoneHint, d.uppercase.morphStartHint, d.lowercase.morphStartHint,
        ...d.forms.map((f) => f.description),
      ];
      if (ch === 'Ь') return; // «знак м’якшення» is its proper name, fine on the screen
      // the spoken name (when it differs from the letter, e.g. «Же», «Ве») is never on the screen
      if (spoken !== `буква ${ch}`) for (const text of shown) expect(text).not.toContain(spoken);
      expect(d.uppercase.morphDoneHint).toBe(`Це та сама буква «${ch}»`);
      expect(d.lowercase.morphDoneHint).toBe(`Це теж буква «${ch.toLowerCase()}», тільки маленька`);
      for (const f of d.forms) expect(f.description).toContain(`буква «${f.caseType === 'upper' ? ch : ch.toLowerCase()}»`);
      // the voice still says the name
      expect(d.uppercase.morphDoneSpeech).toContain(spoken);
      for (const f of d.forms) expect(f.speechText).toContain(spoken);
    });
  }

  it('the case forms for the screen', () => {
    expect(shownCase('Ж', 'acc')).toBe('букву «Ж»');
    expect(shownCase('Ж', 'gen')).toBe('букви «Ж»');
    expect(shownCase('Ь', 'acc')).toBe('знак «Ь»');
    expect(spokenCase(LETTER_PHONETICS['Ж'], 'acc')).toBe('букву Же');
  });
});
