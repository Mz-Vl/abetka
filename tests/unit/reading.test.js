import { describe, expect, it } from 'vitest';
import {
  BLEND_TASK_SPEECH, BLEND_VOWELS, LONG_CONSONANTS, ROUND_SIZE, SHORT_CONSONANTS, STARTER_LETTERS,
  blendSyllables, blendTask, consonantShare, letterFill, makeBlendRound, readingLetters, stretchOf,
  LADDER_MIN_WORDS, LADDER_ROUND_SIZE, LADDER_STARTER_LETTERS, LADDER_WORDS,
  ladderLetters, ladderSteps, ladderWords, makeLadderRound,
  SYLLABLE_WORDS, makeSyllableRound, syllableWordLetters, syllableWords, wordSyllables,
  LADDER_MAX_LETTERS, readableWords, PICTURE_CLASHES, PICTURE_OPTIONS, PICTURE_ROUND_SIZE, lookAlike, makePictureRound, pictureChoices, pictureLetters, picturesDiffer,
} from '../../js/data/reading.js';
import { UKRAINIAN_ALPHABET_ORDER } from '../../js/data/alphabet.js';

/** A seeded random: the same sequence every run. */
const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

describe('syllables for blending', () => {
  it('are a consonant and a hard vowel, from the given letters only, in any case', () => {
    const list = blendSyllables(['М', 'а', 'Т', 'Я', 'Ь']);
    expect(list.map((s) => s.text)).toEqual(['ма', 'та']);
    expect(list[0]).toEqual({ text: 'ма', consonant: 'м', vowel: 'а', long: true });
    expect(list[1].long).toBe(false);
  });

  it('long consonants come first, then the short ones', () => {
    const list = blendSyllables(['Т', 'А', 'С', 'О']);
    expect(list.map((s) => s.text)).toEqual(['са', 'со', 'та', 'то']);
  });

  it('every consonant of the alphabet except й and ь is long or short, never both', () => {
    for (const c of LONG_CONSONANTS) expect(SHORT_CONSONANTS).not.toContain(c);
    const consonants = UKRAINIAN_ALPHABET_ORDER.map((c) => c.toLowerCase())
      .filter((c) => !'аоуеиіяюєїйь'.includes(c));
    expect([...LONG_CONSONANTS, ...SHORT_CONSONANTS].sort()).toEqual(consonants.sort());
  });

  it('the whole alphabet gives every consonant with every hard vowel', () => {
    const all = blendSyllables(UKRAINIAN_ALPHABET_ORDER);
    expect(all).toHaveLength((LONG_CONSONANTS.length + SHORT_CONSONANTS.length) * BLEND_VOWELS.length);
  });

  it('no syllable without a consonant and a vowel', () => {
    expect(blendSyllables(['А', 'О'])).toEqual([]);
    expect(blendSyllables(['М', 'Н'])).toEqual([]);
  });
});

describe('letters to read with', () => {
  it('learned letters when they make a syllable', () => {
    expect(readingLetters(['Л', 'А'])).toEqual({ letters: ['Л', 'А'], fallback: false });
  });

  it('the first NUSH stage when the learned letters make no syllable', () => {
    for (const learned of [[], ['А'], ['М', 'Н'], ['А', 'Я', 'Ь']]) {
      expect(readingLetters(learned)).toEqual({ letters: STARTER_LETTERS, fallback: true });
    }
    expect(blendSyllables(STARTER_LETTERS).length).toBeGreaterThan(ROUND_SIZE);
  });
});

describe('a round', () => {
  it(`has ${ROUND_SIZE} different syllables when there are enough`, () => {
    for (let seed = 1; seed < 60; seed++) {
      const round = makeBlendRound(STARTER_LETTERS, seeded(seed));
      expect(round).toHaveLength(ROUND_SIZE);
      expect(new Set(round.map((s) => s.text)).size).toBe(ROUND_SIZE);
    }
  });

  it('never has the same consonant twice in a row when other consonants are there', () => {
    for (let seed = 1; seed < 60; seed++) {
      const round = makeBlendRound(['М', 'Н', 'Л', 'А', 'О', 'У'], seeded(seed));
      for (let i = 1; i < round.length; i++) expect(round[i].consonant).not.toBe(round[i - 1].consonant);
    }
  });

  it('reads the long consonants first when there are enough of them', () => {
    for (let seed = 1; seed < 40; seed++) {
      const round = makeBlendRound(['М', 'Н', 'Т', 'К', 'А', 'О', 'У'], seeded(seed));
      expect(round.every((s) => s.long)).toBe(true);
    }
  });

  it('goes over a few syllables again, never the same one twice in a row', () => {
    const round = makeBlendRound(['М', 'А', 'О'], seeded(3));
    expect(round).toHaveLength(ROUND_SIZE);
    for (let i = 1; i < round.length; i++) expect(round[i].text).not.toBe(round[i - 1].text);
    expect(makeBlendRound(['М', 'А'], seeded(3)).map((s) => s.text)).toEqual(Array(ROUND_SIZE).fill('ма'));
  });

  it('the last syllable of a round does not open the next one', () => {
    for (let seed = 1; seed < 60; seed++) {
      const prev = makeBlendRound(STARTER_LETTERS, seeded(seed));
      const last = prev[prev.length - 1].text;
      expect(makeBlendRound(STARTER_LETTERS, seeded(seed + 1000), last)[0].text).not.toBe(last);
    }
  });

  it('is empty without a syllable', () => {
    expect(makeBlendRound(['А'], seeded(1))).toEqual([]);
  });
});

describe('stretching a syllable along the path', () => {
  const ma = blendSyllables(['М', 'А'])[0];
  const ta = blendSyllables(['Т', 'А'])[0];

  it('a long consonant is stretched as long as the vowel, a short one is said once', () => {
    expect(stretchOf(ma)).toBe('мммааа');
    expect(stretchOf(ta)).toBe('тааа');
    expect(consonantShare(ma)).toBe(0.5);
    expect(consonantShare(ta)).toBe(0.25);
  });

  it('the consonant fills first, then the vowel, never backwards', () => {
    expect(letterFill(ma, 0)).toEqual({ consonant: 0, vowel: 0 });
    expect(letterFill(ma, 0.25)).toEqual({ consonant: 0.5, vowel: 0 });
    expect(letterFill(ma, 0.5)).toEqual({ consonant: 1, vowel: 0 });
    expect(letterFill(ma, 0.75)).toEqual({ consonant: 1, vowel: 0.5 });
    expect(letterFill(ma, 1)).toEqual({ consonant: 1, vowel: 1 });
    expect(letterFill(ta, 0.25)).toEqual({ consonant: 1, vowel: 0 });
    expect(letterFill(ma, 1.5)).toEqual({ consonant: 1, vowel: 1 });
    expect(letterFill(ma, -1)).toEqual({ consonant: 0, vowel: 0 });
    let prev = { consonant: 0, vowel: 0 };
    for (let p = 0; p <= 1; p += 0.05) {
      const f = letterFill(ta, p);
      expect(f.consonant).toBeGreaterThanOrEqual(prev.consonant);
      expect(f.vowel).toBeGreaterThanOrEqual(prev.vowel);
      prev = f;
    }
  });
});

describe('what the child reads and hears', () => {
  it('the task on the screen shows how to stretch the syllable', () => {
    const [ma] = blendSyllables(['М', 'А']);
    const [ta] = blendSyllables(['Т', 'А']);
    expect(blendTask(ma)).toBe('Веди пальцем і тягни голосом: «мммааа».');
    expect(blendTask(ta)).toBe('«т» — коротко, і одразу тягни «ааа».');
  });

  it('the voice never says a single sound or a stretched one: devices read them wrong («ем», «мммеа»)', () => {
    expect(BLEND_TASK_SPEECH).toBe('Веди пальцем і читай.');
    expect(BLEND_TASK_SPEECH).not.toMatch(/«/);
  });
});

describe('the word ladder', () => {
  const len = (w) => [...w].length;

  it('each rung adds one letter to the rung above', () => {
    expect(ladderSteps('мама')).toEqual(['м', 'ма', 'мам', 'мама']);
    expect(ladderSteps('сом')).toEqual(['с', 'со', 'сом']);
  });

  it('words are plain lowercase letters that are easy to say rung by rung, each with a picture', () => {
    const words = LADDER_WORDS.map((w) => w.word);
    expect(new Set(words).size).toBe(words.length);
    for (const { word, picture } of LADDER_WORDS) {
      // no soft sign, apostrophe or я/ю/є/ї/й: a rung ending in them is hard to read and to say
      expect(word).toMatch(/^[абвгґдежзиіклмнопрстуфхцчшщ]+$/u);
      expect(len(word)).toBeGreaterThanOrEqual(3);
      expect(len(word)).toBeLessThanOrEqual(10);
      expect(picture.trim()).not.toBe('');
    }
  });

  it('only words made of the given letters (any case), shortest first', () => {
    expect(ladderWords(['М', 'а']).map((w) => w.word)).toEqual(['мама']);
    const list = ladderWords(['с', 'О', 'м', 'А', 'Л', 'И']);
    expect(list.map((w) => w.word)).toEqual(expect.arrayContaining(['сом', 'мама', 'лама', 'мило']));
    for (const { word } of list) expect([...word].every((ch) => 'сомали'.includes(ch))).toBe(true);
    const lengths = list.map((w) => len(w.word));
    expect(lengths).toEqual([...lengths].sort((a, b) => a - b));
    expect(ladderWords([])).toEqual([]);
  });

  it('too few learned letters: the first two NUSH stages, which make plenty of words', () => {
    expect(ladderLetters(['М', 'А'])).toEqual({ letters: LADDER_STARTER_LETTERS, fallback: true });
    expect(ladderLetters([])).toEqual({ letters: LADDER_STARTER_LETTERS, fallback: true });
    expect(ladderWords(LADDER_STARTER_LETTERS).length).toBeGreaterThanOrEqual(LADDER_ROUND_SIZE * 4);
    const own = ['М', 'А', 'Л', 'И', 'О'];
    expect(ladderWords(own)).toHaveLength(LADDER_MIN_WORDS);
    expect(ladderLetters(own)).toEqual({ letters: own, fallback: false });
  });

  it('every built-in word can be read with the whole alphabet; the ladder takes those up to six letters', () => {
    expect(LADDER_WORDS.length).toBeGreaterThanOrEqual(150);
    expect(readableWords(UKRAINIAN_ALPHABET_ORDER)).toHaveLength(LADDER_WORDS.length);
    const short = LADDER_WORDS.filter((w) => len(w.word) <= LADDER_MAX_LETTERS);
    expect(ladderWords(UKRAINIAN_ALPHABET_ORDER)).toHaveLength(short.length);
    expect(ladderWords(UKRAINIAN_ALPHABET_ORDER).map((w) => w.word)).not.toContain('годинник');
    expect(readableWords(UKRAINIAN_ALPHABET_ORDER).map((w) => w.word)).toContain('годинник');
  });

  it('a round is different words, shorter first, and does not start again with the last word', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const rnd = seeded(seed);
      const round = makeLadderRound(LADDER_STARTER_LETTERS, rnd);
      expect(round).toHaveLength(LADDER_ROUND_SIZE);
      expect(new Set(round.map((w) => w.word)).size).toBe(LADDER_ROUND_SIZE);
      const lengths = round.map((w) => len(w.word));
      expect(lengths).toEqual([...lengths].sort((a, b) => a - b));
      const last = round.at(-1).word;
      const next = makeLadderRound(LADDER_STARTER_LETTERS, rnd, last);
      expect(next.map((w) => w.word)).not.toContain(last);
    }
  });

  it('a round uses all the words when there are just enough, and different words over many rounds', () => {
    const own = ['М', 'А', 'Л', 'И', 'О'];
    expect(makeLadderRound(own, seeded(3), 'мама').map((w) => w.word).sort()).toEqual(['лама', 'мама', 'мило']);
    const seen = new Set();
    const rnd = seeded(7);
    for (let i = 0; i < 400; i++) makeLadderRound(LADDER_STARTER_LETTERS, rnd).forEach((w) => seen.add(w.word));
    expect(seen.size).toBe(ladderWords(LADDER_STARTER_LETTERS).length);
  });
});

describe('a word by syllables', () => {
  it.each([
    ['мама', ['ма', 'ма']], ['сова', ['со', 'ва']], ['лимон', ['ли', 'мон']], ['молоко', ['мо', 'ло', 'ко']],
    ['ракета', ['ра', 'ке', 'та']], ['дерево', ['де', 'ре', 'во']], ['кавун', ['ка', 'вун']],
    // a sonorant before a noisy consonant stays behind; other consonant pairs start the next syllable
    ['сумка', ['сум', 'ка']], ['панда', ['пан', 'да']], ['мавпа', ['мав', 'па']], ['морква', ['мор', 'ква']],
    ['сонце', ['сон', 'це']], ['качка', ['ка', 'чка']], ['квітка', ['кві', 'тка']],
    // a double consonant is split
    ['годинник', ['го', 'дин', 'ник']], ['ванна', ['ван', 'на']],
    // one vowel — one syllable
    ['кіт', ['кіт']], ['вовк', ['вовк']], ['слон', ['слон']],
  ])('%s → %o', (word, syllables) => {
    expect(wordSyllables(word)).toEqual(syllables);
  });

  it('every word of this stage has two syllables or more, each with one vowel, and they make the word', () => {
    expect(SYLLABLE_WORDS.length).toBeGreaterThanOrEqual(30);
    for (const { word } of SYLLABLE_WORDS) {
      const parts = wordSyllables(word);
      expect(parts.length).toBeGreaterThanOrEqual(2);
      expect(parts.join('')).toBe(word);
      for (const p of parts) expect(p.match(/[аоуиіеяюєї]/gu)).toHaveLength(1);
    }
  });

  it('words from the given letters only, fewer syllables first; too few — NUSH stages 1–2', () => {
    const list = syllableWords(['М', 'А', 'Л', 'И', 'О', 'К']);
    expect(list.map((w) => w.word)).toEqual(['око', 'мама', 'мило', 'лама', 'коала', 'молоко']);
    expect(syllableWordLetters(['М', 'А'])).toEqual({ letters: LADDER_STARTER_LETTERS, fallback: true });
    expect(syllableWordLetters(['М', 'А', 'Л', 'И', 'О'])).toEqual({ letters: ['М', 'А', 'Л', 'И', 'О'], fallback: false });
    expect(syllableWords(LADDER_STARTER_LETTERS).length).toBeGreaterThanOrEqual(LADDER_ROUND_SIZE * 4);
  });

  it('a round is three different words, fewer syllables first, without the last word of the round before', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const rnd = seeded(seed);
      const round = makeSyllableRound(LADDER_STARTER_LETTERS, rnd);
      expect(new Set(round.map((w) => w.word)).size).toBe(LADDER_ROUND_SIZE);
      const counts = round.map((w) => wordSyllables(w.word).length);
      expect(counts).toEqual([...counts].sort((a, b) => a - b));
      const next = makeSyllableRound(LADDER_STARTER_LETTERS, rnd, round.at(-1).word);
      expect(next.map((w) => w.word)).not.toContain(round.at(-1).word);
    }
  });
});

describe('find the picture (reading, stage 4)', () => {
  const byWord = (w) => LADDER_WORDS.find((x) => x.word === w);

  it('every word has its own picture: no two words share one', () => {
    const pictures = LADDER_WORDS.map((w) => w.picture);
    expect(new Set(pictures).size).toBe(pictures.length);
  });

  it('pictures that can be taken for one another are never shown together', () => {
    for (const group of PICTURE_CLASHES) for (const w of group) expect(byWord(w), w).toBeTruthy();
    expect(picturesDiffer(byWord('пес'), byWord('собака'))).toBe(false);
    expect(picturesDiffer(byWord('собака'), byWord('пес'))).toBe(false);
    expect(picturesDiffer(byWord('ліс'), byWord('дерево'))).toBe(false);
    // faces, birds, bowls, cups, shoes and lights that a child can take for one another
    for (const [a, b] of [['кіт', 'тигр'], ['тигр', 'лев'], ['курка', 'індик'], ['голуб', 'ворона'], ['суп', 'каша'],
      ['молоко', 'сік'], ['торт', 'кекс'], ['дощ', 'хмара'], ['зима', 'сніговик'], ['гора', 'вулкан'], ['черевик', 'чобіт'],
      ['лампа', 'ліхтар'], ['дракон', 'динозавр'], ['мавпа', 'горила'], ['баран', 'коза'], ['рак', 'краб'], ['риба', 'акула']]) {
      expect(picturesDiffer(byWord(a), byWord(b)), `${a}/${b}`).toBe(false);
    }
    expect(picturesDiffer(byWord('кіт'), byWord('кіт'))).toBe(false);
    expect(picturesDiffer(byWord('кіт'), byWord('кит'))).toBe(true);
    for (const target of LADDER_WORDS) {
      for (let seed = 1; seed <= 20; seed++) {
        const options = pictureChoices(target, seeded(seed));
        for (const a of options) for (const b of options) if (a !== b) expect(picturesDiffer(a, b), `${a.word}/${b.word}`).toBe(true);
      }
    }
  });

  it('a word that looks more like the target scores higher: a letter away, then the first letter, then the length', () => {
    expect(lookAlike('кіт', 'кит')).toBe(4 + 2 + 1);
    expect(lookAlike('рак', 'мак')).toBe(4 + 1);
    expect(lookAlike('сом', 'сани')).toBe(2);
    expect(lookAlike('рот', 'зуб')).toBe(1);
    expect(lookAlike('мама', 'ракета')).toBe(0);
    expect(lookAlike('сова', 'сови')).toBeGreaterThan(lookAlike('сова', 'сани'));
  });

  it('three pictures: the word itself and the closest look-alike always, in a random place', () => {
    const places = new Set();
    for (let seed = 1; seed <= 30; seed++) {
      const options = pictureChoices(byWord('кіт'), seeded(seed));
      expect(options).toHaveLength(PICTURE_OPTIONS);
      expect(new Set(options.map((o) => o.word)).size).toBe(PICTURE_OPTIONS);
      expect(options.map((o) => o.word)).toContain('кіт');
      expect(options.map((o) => o.word)).toContain('кит'); // a letter away: the child must really read
      places.add(options.findIndex((o) => o.word === 'кіт'));
    }
    expect(places).toEqual(new Set([0, 1, 2]));
  });

  it('the third picture changes from time to time, and still looks like the word', () => {
    const thirds = new Set();
    for (let seed = 1; seed <= 40; seed++) {
      const third = pictureChoices(byWord('ліс'), seeded(seed)).find((o) => !['ліс', 'лис'].includes(o.word));
      thirds.add(third.word);
      expect(lookAlike('ліс', third.word)).toBeGreaterThanOrEqual(2);
    }
    expect(thirds.size).toBeGreaterThan(1);
  });

  it('a round: different words of the given letters, shorter first; the last word before is left out', () => {
    expect(pictureLetters).toBe(ladderLetters);
    const letters = ['м', 'а', 'л', 'и', 'о', 'с', 'к', 'т', 'н', 'і', 'р'];
    for (let seed = 1; seed <= 20; seed++) {
      const round = makePictureRound(letters, seeded(seed), 'сом');
      expect(round).toHaveLength(PICTURE_ROUND_SIZE);
      expect(new Set(round.map((w) => w.word)).size).toBe(PICTURE_ROUND_SIZE);
      expect(round.map((w) => w.word)).not.toContain('сом');
      for (const w of round) expect(readableWords(letters)).toContain(w);
      const lengths = round.map((w) => [...w.word].length);
      expect(lengths).toEqual([...lengths].sort((a, b) => a - b));
    }
    // few words: all of them, even the last one
    expect(makePictureRound(['м', 'а', 'л', 'и', 'о'], seeded(3), 'мама').map((w) => w.word).sort()).toEqual(['лама', 'мама', 'мило']);
  });
});
