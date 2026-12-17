import { describe, expect, it } from 'vitest';
import {
  OWN_MAX, addOwnSyllables, ownEntries, ownPools, ownText, parseOwnSyllables, parseOwnWords, pickRows, readingRouteFor,
  singleSource, toggleOwnSyllable, pickWordGroups, toggleOwnWord, addOwnWords, ownWordsRoute,
  SENTENCE_MAX_WORDS, ownSentenceEntries, parseOwnSentences, pickSentenceGroups, toggleOwnSentence, addOwnSentences, addOwnEntry,
} from '../../js/data/own-reading.js';
import { SENTENCES, makeSentenceRound, sentenceLetters } from '../../js/data/sentences.js';
import {
  BLEND_VOWELS, LONG_CONSONANTS, SHORT_CONSONANTS, SOFT_CONSONANTS, LADDER_WORDS, PLAIN_WORDS, ROUND_SIZE, isOwnSource, makeBlendRound, makeLadderRound, makePictureRound, makeSyllableRound, pictureChoices, roundStartingWith, wordSyllables,
} from '../../js/data/reading.js';

/** A seeded random: the same sequence every run. */
const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

describe('own syllables', () => {
  it('are split by commas, semicolons, spaces and lines, lowercased, each kept once', () => {
    expect(parseOwnSyllables('ла, ЛО;лу\nал  лак, ла').syllables).toEqual(['ла', 'ло', 'лу', 'ал', 'лак']);
    expect(parseOwnSyllables('').syllables).toEqual([]);
    expect(ownEntries(' , ;\n')).toEqual([]);
  });

  it('only those the slide can read, each refusal with its reason', () => {
    const { syllables, errors } = parseOwnSyllables('ма, ля, мй, mа, мма, а, мамам, кіт, ам, сто, ост, стра, страх, ама, маа, мама');
    expect(syllables).toEqual(['ма', 'ля', 'мма', 'кіт', 'ам', 'сто', 'ост', 'стра', 'ама']);
    expect(errors).toEqual([
      { entry: 'мй', reason: 'літер й, ь і апострофа в складах ще немає' },
      { entry: 'mа', reason: 'лише українські літери' },
      { entry: 'а', reason: 'склад — це від 2 до 4 літер' },
      { entry: 'мамам', reason: 'склад — це від 2 до 4 літер' },
      { entry: 'страх', reason: 'склад — це від 2 до 4 літер' },
      { entry: 'маа', reason: 'у складі має бути одна голосна (або так, як «ама»)' },
      { entry: 'мама', reason: 'у складі має бути одна голосна (або так, як «ама»)' },
    ]);
  });

  it(`at most ${OWN_MAX}`, () => {
    const all = ['м', 'н', 'л', 'с'].flatMap((c) => ['а', 'о', 'у', 'и', 'і', 'е'].flatMap((v) => [c + v, v + c, c + v + c]));
    const text = [...all, ...['т', 'к', 'п', 'д'].flatMap((c) => ['а', 'о', 'у', 'и', 'і', 'е'].flatMap((v) => [c + v, v + c]))].join(',');
    const { syllables, errors } = parseOwnSyllables(text);
    expect(syllables).toHaveLength(OWN_MAX);
    expect(errors.at(-1).reason).toBe(`не більше ${OWN_MAX} складів`);
  });
});

describe('own words', () => {
  it('one per line or comma, with an emoji picture if you like; apostrophes made one', () => {
    const { words, errors } = parseOwnWords('Лампа 💡\nлото, м\'яч ⚽\nсонечко 🐞\nлото 🎲');
    expect(words).toEqual([
      { word: 'лампа', picture: '💡' }, { word: 'лото', picture: '' }, { word: 'м’яч', picture: '⚽' }, { word: 'сонечко', picture: '🐞' },
    ]);
    expect(errors).toEqual([]);
  });

  it('refuses what is not a Ukrainian word or not an emoji, and says why', () => {
    const { words, errors } = parseOwnWords('кіт cat\ncat\nбрр\nдуже-довге\nкіт 1\nсуперпуперслово\nо');
    expect(words).toEqual([]);
    expect(errors.map((e) => e.reason)).toEqual([
      'після слова — лише картинка-емодзі', 'лише українські літери, одне слово', 'у слові немає голосної',
      'лише українські літери, одне слово', 'після слова — лише картинка-емодзі', 'слово від 2 до 12 літер',
      'слово від 2 до 12 літер',
    ]);
    expect(errors[0].entry).toBe('кіт cat');
  });

  it('each exercise takes what it can read: the ladder all, by syllables two or more, pictures with a picture', () => {
    const own = { syllables: ['ла', 'ал'], words: parseOwnWords('лампа 💡\nлото\nкіт 🐱').words };
    const pools = ownPools(own);
    expect(pools.syllables.map((s) => s.kind)).toEqual(['open', 'closed']);
    expect(pools.ladder.map((w) => w.word)).toEqual(['лампа', 'лото', 'кіт']);
    expect(pools.sylwords.map((w) => w.word)).toEqual(['лампа', 'лото']);
    expect(pools.pictures.map((w) => w.word)).toEqual(['лампа', 'кіт']);
    expect(ownText(own)).toEqual({ syllables: 'ла, ал', words: 'лампа 💡\nлото\nкіт 🐱', sentences: '' });
    expect(pools.sentences).toEqual([]);
  });
});

describe('rounds from own lists («Мої»)', () => {
  const own = {
    own: true,
    ...ownPools({ syllables: ['ла', 'лак', 'ал'], words: parseOwnWords('лампа 💡\nлото\nкіт 🐱\nмалина 🍇').words }),
  };

  it('is told apart from letters', () => {
    expect(isOwnSource(own)).toBe(true);
    expect(isOwnSource(['м', 'а'])).toBe(false);
    expect(isOwnSource(null)).toBe(false);
  });

  it('syllables: a full round from a few, never one twice in a row, open ones before closed ones in each pass', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const round = makeBlendRound(own, seeded(seed));
      expect(round).toHaveLength(ROUND_SIZE);
      for (const s of round) expect(['ла', 'лак', 'ал']).toContain(s.text);
      for (let i = 1; i < round.length; i++) expect(round[i].text).not.toBe(round[i - 1].text);
      // the first pass: open, closed, then three letters
      expect(round.slice(0, 3).map((s) => s.kind)).toEqual(['open', 'closed', 'cvc']);
    }
    expect(makeBlendRound({ own: true, syllables: ownPools({ syllables: ['ма'] }).syllables }, seeded(1)).map((s) => s.text))
      .toEqual(Array(ROUND_SIZE).fill('ма'));
  });

  it('words: only the own ones, each exercise its own share', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const ladder = makeLadderRound(own, seeded(seed));
      expect(ladder).toHaveLength(3);
      for (const w of ladder) expect(own.ladder).toContain(w);
      const sw = makeSyllableRound(own, seeded(seed)).map((w) => w.word);
      for (const w of sw) expect(['лампа', 'лото', 'малина']).toContain(w);
      const pics = makePictureRound(own, seeded(seed)).map((w) => w.word);
      expect(pics.sort()).toEqual(['кіт', 'лампа', 'малина']);
    }
  });

  it('an own word with a picture gets two others, from the own words and the built-in ones', () => {
    const target = own.pictures.find((w) => w.word === 'малина');
    for (let seed = 1; seed <= 20; seed++) {
      const options = pictureChoices(target, seeded(seed), [...own.pictures, ...LADDER_WORDS]);
      expect(options).toHaveLength(3);
      expect(options).toContain(target);
      expect(new Set(options.map((o) => o.picture)).size).toBe(3);
      // the same picture as the built-in «виноград» 🍇: never together
      expect(options.map((o) => o.word)).not.toContain('виноград');
    }
  });
});

describe('«📖 Прочитай» on the «Слова» step: one item in the exercise that suits it', () => {
  it('a syllable the slide reads goes to «Склади», a longer word by syllables, any other word to the ladder', () => {
    expect(readingRouteFor('ма')).toBe(`#/reading/one/${encodeURIComponent('ма')}`);
    expect(readingRouteFor('Ми')).toBe(`#/reading/one/${encodeURIComponent('ми')}`);
    expect(readingRouteFor('сом')).toBe(`#/reading/one/${encodeURIComponent('сом')}`);
    expect(readingRouteFor('мама')).toBe(`#/reading/words/${encodeURIComponent('мама')}`);
    expect(readingRouteFor('яма')).toBe(`#/reading/words/${encodeURIComponent('яма')}`);
    expect(readingRouteFor('вовк')).toBe(`#/reading/ladder/${encodeURIComponent('вовк')}`);
    expect(readingRouteFor('сто')).toBe(`#/reading/ladder/${encodeURIComponent('сто')}`);
    expect(readingRouteFor('мій')).toBe(`#/reading/ladder/${encodeURIComponent('мій')}`);
    expect(readingRouteFor("м'яч")).toBe(`#/reading/ladder/${encodeURIComponent('м’яч')}`);
    expect(readingRouteFor('')).toBe(null);
    expect(readingRouteFor('cat')).toBe(null);
  });

  it('the source is just that item, with its picture when a built-in word has one', () => {
    const ma = singleSource('ма');
    expect(isOwnSource(ma)).toBe(true);
    expect(ma.syllables.map((s) => s.text)).toEqual(['ма']);
    expect(makeBlendRound(ma, seeded(1)).map((s) => s.text)).toEqual(['ма']);
    const sova = singleSource('сова');
    expect(sova.sylwords).toEqual([{ word: 'сова', picture: '🦉' }]);
    expect(makeSyllableRound(sova, seeded(1)).map((w) => w.word)).toEqual(['сова']);
    expect(singleSource('вовк').ladder).toEqual([{ word: 'вовк', picture: '🐺' }]);
    expect(makeLadderRound(singleSource('вовк'), seeded(1)).map((w) => w.word)).toEqual(['вовк']);
    expect(singleSource('яма')).toMatchObject({ pictures: [], sylwords: [{ word: 'яма', picture: '' }] });
    expect(singleSource('яма').syllables.map((s) => s.kind)).toEqual(['vcv']);
  });
});

describe('«Свої склади»: picking syllables by a tap or typing them in', () => {
  it('offers the open syllables of every consonant the slide reads (and the soft ones), a row each, in alphabet order', () => {
    const rows = pickRows();
    expect(rows.map((r) => r.consonant).join('')).toBe('бвгґджзклмнпрстфхцчшщ');
    expect(new Set(rows.map((r) => r.consonant))).toEqual(new Set([...LONG_CONSONANTS, ...SHORT_CONSONANTS]));
    expect(rows.find((r) => r.consonant === 'м').syllables).toEqual(['ма', 'мо', 'му', 'ми', 'мі', 'ме']);
    // every one is a syllable the slide can read, as if typed in
    const all = rows.flatMap((r) => r.syllables);
    expect(rows.find((r) => r.consonant === 'л').syllables).toEqual(['ла', 'ло', 'лу', 'ли', 'лі', 'ле', 'ля', 'лю', 'лє']);
    expect(all).toHaveLength(rows.length * BLEND_VOWELS.length + SOFT_CONSONANTS.length * 3);
    for (const row of rows) expect(parseOwnSyllables(row.syllables.join(',')).syllables, row.consonant).toEqual(row.syllables);
  });

  it('a tap picks a syllable (at the end), a second tap takes it away', () => {
    expect(toggleOwnSyllable(['ма'], 'са')).toEqual({ list: ['ма', 'са'], full: false });
    expect(toggleOwnSyllable(['ма', 'са', 'ло'], 'са')).toEqual({ list: ['ма', 'ло'], full: false });
    const list = ['ма'];
    toggleOwnSyllable(list, 'са');
    expect(list).toEqual(['ма']); // the list given is not changed
  });

  it(`no more than OWN_MAX (${OWN_MAX}) are picked; one can still be taken away`, () => {
    const full = Array.from({ length: OWN_MAX }, (_, i) => `s${i}`);
    expect(toggleOwnSyllable(full, 'ма')).toEqual({ list: full, full: true });
    expect(toggleOwnSyllable(full, 's3').list).toHaveLength(OWN_MAX - 1);
  });

  it('typed syllables are checked as in the settings and added after the picked ones, without repeats', () => {
    const { list, added, errors } = addOwnSyllables(['ма', 'сом'], 'Сом, ал;мак  кря\nааа');
    expect(list).toEqual(['ма', 'сом', 'ал', 'мак', 'кря']);
    expect(added).toEqual(['ал', 'мак', 'кря']);
    expect(errors.map((e) => e.entry)).toEqual(['ааа']);
  });

  it('typed syllables over OWN_MAX are not added, and that is said', () => {
    const almost = Array.from({ length: OWN_MAX - 1 }, (_, i) => `s${i}`);
    const { list, added, errors } = addOwnSyllables(almost, 'ма, мо, му');
    expect(list).toHaveLength(OWN_MAX);
    expect(added).toEqual(['ма']);
    expect(errors).toEqual([{ entry: 'мо, му', reason: `не більше ${OWN_MAX} складів` }]);
  });
});

describe('«Свої слова»: picking own words', () => {
  it('offers every built-in word once, with its picture, by syllables, in alphabet order; the plain ones last', () => {
    const all4 = pickWordGroups();
    expect(all4.map((g) => g.title)).toEqual(['Один склад', 'Два склади', 'Три склади і більше', 'Без картинки']);
    const plain = all4.pop();
    expect(plain.words.map((w) => w.word)).toEqual(PLAIN_WORDS.map((w) => w.word).sort((a, b) => a.localeCompare(b, 'uk')));
    expect(plain.words.every((w) => w.picture === '')).toBe(true);
    const groups = all4;
    const all = groups.flatMap((g) => g.words);
    expect(all).toHaveLength(LADDER_WORDS.length);
    expect(new Set(all.map((w) => w.word)).size).toBe(LADDER_WORDS.length);
    expect(groups[0].words).toContainEqual({ word: 'кіт', picture: '🐱' });
    expect(groups[1].words).toContainEqual({ word: 'мама', picture: '👩' });
    expect(groups[2].words).toContainEqual({ word: 'молоко', picture: '🥛' });
    for (const g of groups) {
      expect(g.words.map((w) => w.word)).toEqual(g.words.map((w) => w.word).sort((a, b) => a.localeCompare(b, 'uk')));
      for (const w of g.words) expect(Math.min(wordSyllables(w.word).length, 3)).toBe(g.syllables);
    }
  });

  it('a tap picks a word with its picture (at the end) and a second tap takes it away', () => {
    const one = toggleOwnWord([], { word: 'кіт', picture: '🐱' });
    expect(one).toEqual({ list: [{ word: 'кіт', picture: '🐱' }], full: false });
    const two = toggleOwnWord(one.list, { word: 'мама', picture: '👩' });
    expect(two.list.map((w) => w.word)).toEqual(['кіт', 'мама']);
    expect(toggleOwnWord(two.list, { word: 'кіт', picture: '🐱' }).list).toEqual([{ word: 'мама', picture: '👩' }]);
  });

  it(`no more than ${OWN_MAX} words`, () => {
    const full = Array.from({ length: OWN_MAX }, (_, i) => ({ word: `слово${i}`, picture: '' }));
    const r = toggleOwnWord(full, { word: 'кіт', picture: '🐱' });
    expect(r.full).toBe(true);
    expect(r.list).toHaveLength(OWN_MAX);
    const typed = addOwnWords(full.slice(0, OWN_MAX - 1), 'кіт, сова');
    expect(typed.added).toEqual(['кіт']);
    expect(typed.errors).toEqual([{ entry: 'сова', reason: `не більше ${OWN_MAX} слів` }]);
  });

  it('typed words: a built-in one gets its picture, an own emoji is kept, one already picked is skipped', () => {
    const r = addOwnWords([{ word: 'кіт', picture: '🐱' }], 'Сова, море 🌊, лото, кіт, кит 🐟, ааа1');
    expect(r.added).toEqual(['сова', 'море', 'лото', 'кит']);
    expect(r.list).toEqual([
      { word: 'кіт', picture: '🐱' }, { word: 'сова', picture: '🦉' }, { word: 'море', picture: '🌊' },
      { word: 'лото', picture: '' }, { word: 'кит', picture: '🐟' },
    ]);
    expect(r.errors).toEqual([{ entry: 'ааа1', reason: 'лише українські літери, одне слово' }]);
  });

  it('«Читати» goes by syllables when a word has two or more, else to the ladder', () => {
    expect(ownWordsRoute([{ word: 'кіт' }, { word: 'мама' }])).toBe('#/reading/words');
    expect(ownWordsRoute([{ word: 'кіт' }, { word: 'сом' }])).toBe('#/reading/ladder');
  });
});

describe('own sentences', () => {
  it('are split by lines, and after «.», «!», «?», «…» or a picture when another one follows', () => {
    expect(ownSentenceEntries('Кіт спить.\n\nМама варить суп! Тато пише? Ми тут… Ось ліс 🌲 Ось сом.'))
      .toEqual(['Кіт спить.', 'Мама варить суп!', 'Тато пише?', 'Ми тут…', 'Ось ліс 🌲', 'Ось сом.']);
    // a comma or a full stop inside a sentence followed by a small letter does not split it
    expect(ownSentenceEntries('Мамо, тато, ось сир.')).toEqual(['Мамо, тато, ось сир.']);
    expect(ownSentenceEntries('  \n ')).toEqual([]);
  });

  it('get the capital letter and the full stop when missing, keep «!», «?» and the picture, each once', () => {
    const { sentences, errors } = parseOwnSentences("кіт спить 😺\nМама варить суп!\nПо-моєму, кіт спить?\nм'яч  у   траві\nКіт спить.\nОсь ліс 🌲🌲");
    expect(sentences).toEqual([
      { text: 'Кіт спить.', picture: '😺' },
      { text: 'Мама варить суп!', picture: '' },
      { text: 'По-моєму, кіт спить?', picture: '' },
      { text: 'М’яч у траві.', picture: '' },
      { text: 'Ось ліс.', picture: '🌲🌲' },
    ]);
    expect(errors).toEqual([]);
  });

  it('only Ukrainian words, from 2 to SENTENCE_MAX_WORDS, not ending in a comma; each refusal with its reason', () => {
    const long = Array.from({ length: SENTENCE_MAX_WORDS + 1 }, () => 'кіт').join(' ');
    const eight = Array.from({ length: SENTENCE_MAX_WORDS }, () => 'кіт').join(' ');
    const { sentences, errors } = parseOwnSentences(`Кіт\n${long}\n${eight}\nЭто кот\nУ мене 2 коти\n«Кіт» спить\nКіт — спить\nКіт спить,\nКіт спить 😺😺😺😺😺😺😺😺😺`);
    expect(sentences.map((s) => s.text)).toEqual([`К${eight.slice(1)}.`]);
    expect(errors.map((e) => e.reason)).toEqual([
      `речення — від 2 до ${SENTENCE_MAX_WORDS} слів`, `речення — від 2 до ${SENTENCE_MAX_WORDS} слів`,
      'лише українські слова, без цифр і лапок', 'лише українські слова, без цифр і лапок', 'лише українські слова, без цифр і лапок',
      'лише українські слова, без цифр і лапок', 'речення не закінчується комою', 'після речення — одна картинка-емодзі',
    ]);
    expect(errors[0].entry).toBe('Кіт');
  });

  it(`at most ${OWN_MAX}: the rest is refused, with the reason`, () => {
    const many = Array.from({ length: OWN_MAX + 2 }, (_, i) => `Кіт ${'а'.repeat(i + 1)}.`).join('\n');
    const { sentences, errors } = parseOwnSentences(many);
    expect(sentences).toHaveLength(OWN_MAX);
    expect(errors).toEqual([{ entry: `Кіт ${'а'.repeat(OWN_MAX + 1)}. Кіт ${'а'.repeat(OWN_MAX + 2)}.`, reason: `не більше ${OWN_MAX} речень` }]);
  });

  it('every built-in sentence would be taken as it is', () => {
    expect(parseOwnSentences(SENTENCES.map((s) => `${s.text} ${s.picture}`).join('\n')).sentences).toEqual(SENTENCES);
  });

  it('are what «Мої» reads in «Речення», and come back as text for the settings', () => {
    const own = { sentences: parseOwnSentences('Кіт спить. 😺\nМи тут.').sentences };
    const pools = ownPools(own);
    expect(pools.sentences.map((s) => s.text)).toEqual(['Кіт спить.', 'Ми тут.']);
    expect(ownText(own).sentences).toBe('Кіт спить. 😺\nМи тут.');
    const round = makeSentenceRound({ own: true, ...pools }, seeded(3), null, (all, n) => all.slice(0, n));
    expect(round.map((s) => s.text)).toEqual(['Ми тут.', 'Кіт спить.']);
  });
});

describe('«Свої речення»: picking sentences', () => {
  it('the built-in ones, each once, by the letters they need: the first ones, then with stage 3, then all', () => {
    const groups = pickSentenceGroups();
    expect(groups.map((g) => g.title)).toEqual(['Перші літери', 'Ще й Д З Б Г Ґ Ч Х Ж Ш', 'Усі літери']);
    expect(groups.flatMap((g) => g.sentences)).toHaveLength(SENTENCES.length);
    expect(new Set(groups.flatMap((g) => g.sentences.map((s) => s.text))).size).toBe(SENTENCES.length);
    const first = new Set('аоуиімнвлскпрте');
    const third = new Set([...first, ...'дзбгґчхжш']);
    expect(groups[0].sentences.every((s) => sentenceLetters(s.text).every((ch) => first.has(ch)))).toBe(true);
    expect(groups[1].sentences.every((s) => sentenceLetters(s.text).every((ch) => third.has(ch))
      && !sentenceLetters(s.text).every((ch) => first.has(ch)))).toBe(true);
    expect(groups[2].sentences.every((s) => !sentenceLetters(s.text).every((ch) => third.has(ch)))).toBe(true);
    expect(groups[0].sentences[0]).toEqual({ text: 'Ми на морі.', picture: '🌊' });
  });

  it('a tap picks a sentence with its picture, a second takes it away; no more than OWN_MAX', () => {
    const cat = { text: 'Кіт на килимі.', picture: '🐈' };
    const { list } = toggleOwnSentence([], cat);
    expect(list).toEqual([cat]);
    expect(toggleOwnSentence(list, cat)).toEqual({ list: [], full: false });
    const full = Array.from({ length: OWN_MAX }, (_, i) => ({ text: `Ось ${i}.`, picture: '' }));
    expect(toggleOwnSentence(full, cat)).toEqual({ list: full, full: true });
  });

  it('typed ones are added after the picked; a built-in one typed without a picture gets its own', () => {
    const start = [{ text: 'Кіт на килимі.', picture: '🐈' }];
    const { list, added, errors } = addOwnSentences(start, 'кіт на килимі\nось торт\nМи тут 🙂\nКіт');
    expect(list).toEqual([...start, { text: 'Ось торт.', picture: '🎂' }, { text: 'Ми тут.', picture: '🙂' }]);
    expect(added).toEqual(['Ось торт.', 'Ми тут.']);
    expect(errors.map((e) => e.entry)).toEqual(['Кіт']);
    const full = Array.from({ length: OWN_MAX }, (_, i) => ({ text: `Ось ${'а'.repeat(i + 1)}.`, picture: '' }));
    expect(addOwnSentences(full, 'Ми тут.')).toEqual({ list: full, added: [], errors: [{ entry: 'Ми тут.', reason: `не більше ${OWN_MAX} речень` }] });
  });
});

describe('own syllables with я, ю, є, ї', () => {
  it('я, ю, є after a soft consonant («ля»), any of them at the start or after a vowel («ям», «юла»)', () => {
    const { syllables, errors } = parseOwnSyllables('ля, тю, нє, ця, ря, ям, юн, їж, єм, юла, ряд, мя, жю, бє, лї, сья');
    expect(syllables).toEqual(['ля', 'тю', 'нє', 'ця', 'ря', 'ям', 'юн', 'їж', 'єм', 'юла', 'ряд']);
    const soft = 'я, ю, є після приголосного — лише в складах на зразок «ля», «ню», «тє»';
    expect(errors).toEqual([
      { entry: 'мя', reason: soft },
      { entry: 'жю', reason: soft },
      { entry: 'бє', reason: soft },
      { entry: 'лї', reason: 'ї після приголосного не пишемо' },
      { entry: 'сья', reason: 'літер й, ь і апострофа в складах ще немає' },
    ]);
  });

  it('are read as their kind: «ля» soft, «ям» closed, «ряд» three letters', () => {
    const own = ownPools({ syllables: ['ля', 'ям', 'ряд'] });
    expect(own.syllables.map((s) => s.kind)).toEqual(['soft', 'closed', 'cvc']);
    // the only soft one takes every other place
    const round = makeBlendRound({ own: true, ...own }, seeded(2), null, null, 'soft').map((s) => s.text);
    expect([round[0], round[2], round[4]]).toEqual(['ля', 'ля', 'ля']);
    expect(['ям', 'ряд']).toContain(round[1]);
    expect(['ям', 'ряд']).toContain(round[3]);
  });
});

describe('addOwnEntry: «✏️ Свої» on an exercise screen', () => {
  const own = { syllables: ['ма'], words: [{ word: 'мама', picture: '' }], sentences: [] };

  it('adds a syllable, a word, a sentence; the item to read first is the first one typed', () => {
    expect(addOwnEntry(own, 'syllables', 'Сом, ла')).toEqual({ own: { ...own, syllables: ['ма', 'сом', 'ла'] }, item: 'сом', added: true });
    const w = addOwnEntry(own, 'words', 'лампа 💡');
    expect(w.own.words).toEqual([{ word: 'мама', picture: '' }, { word: 'лампа', picture: '💡' }]);
    expect(w).toMatchObject({ item: 'лампа', added: true });
    const s = addOwnEntry(own, 'sentences', 'кіт спить');
    expect(s.own.sentences.map((x) => x.text)).toEqual(['Кіт спить.']);
    expect(s.item).toBe('Кіт спить.');
  });

  it('one already there is read first and not added again', () => {
    expect(addOwnEntry(own, 'syllables', 'ма')).toEqual({ own, item: 'ма', added: false });
    expect(addOwnEntry(own, 'words', 'Мама')).toMatchObject({ item: 'мама', added: false });
  });

  it('a built-in word typed without a picture gets its own', () => {
    expect(addOwnEntry(own, 'words', 'кіт').own.words.at(-1)).toEqual({ word: 'кіт', picture: '🐱' });
  });

  it('what is not taken is the error, and nothing is saved', () => {
    expect(addOwnEntry(own, 'syllables', 'мама')).toEqual({ error: '«мама»: у складі має бути одна голосна (або так, як «ама»).' });
    expect(addOwnEntry(own, 'words', 'cat')).toEqual({ error: '«cat»: лише українські літери, одне слово.' });
    expect(addOwnEntry(own, 'words', '  ')).toEqual({ error: 'Напиши, що додати.' });
    expect(addOwnEntry({ words: Array.from({ length: OWN_MAX }, (_, i) => ({ word: `w${i}`, picture: '' })) }, 'words', 'лампа').error).toMatch(/не більше 100 слів/u);
  });

  it('the exercise\'s own check: each entry, with the reason', () => {
    const twoSyllables = (w) => (wordSyllables(w.word).length >= 2 ? null : 'два склади');
    expect(addOwnEntry(own, 'words', 'кіт', twoSyllables)).toEqual({ error: '«кіт»: два склади.' });
    expect(addOwnEntry(own, 'words', 'мишка, кіт', twoSyllables)).toEqual({ error: '«кіт»: два склади.' });
    expect(addOwnEntry(own, 'words', 'мишка', twoSyllables)).toMatchObject({ item: 'мишка', added: true });
    // the check sees the item as it is saved: a built-in word with its picture
    const withPicture = (w) => (w.picture ? null : 'з картинкою');
    expect(addOwnEntry(own, 'words', 'кіт', withPicture)).toMatchObject({ item: 'кіт' });
    expect(addOwnEntry(own, 'words', 'мама', withPicture)).toEqual({ error: '«мама»: з картинкою.' });
  });

  it('a list missing from the own ones starts empty', () => {
    expect(addOwnEntry({}, 'sentences', 'Мама вдома.')).toMatchObject({ own: { sentences: [{ text: 'Мама вдома.', picture: '' }] }, added: true });
  });
});

describe('roundStartingWith', () => {
  const key = (w) => w.word;
  const r = ['а', 'б', 'в'].map((word) => ({ word }));
  it('puts the item first and keeps the length', () => {
    expect(roundStartingWith(r, { word: 'г' }, key).map(key)).toEqual(['г', 'а', 'б']);
    expect(roundStartingWith(r, { word: 'в' }, key).map(key)).toEqual(['в', 'а', 'б']);
  });
  it('a round with the item twice (a few own syllables) keeps its other one', () => {
    const twice = ['а', 'б', 'а', 'в'].map((word) => ({ word }));
    expect(roundStartingWith(twice, { word: 'в' }, key).map(key)).toEqual(['в', 'а', 'б', 'а']);
    expect(roundStartingWith(twice, { word: 'а' }, key).map(key)).toEqual(['а', 'б', 'а', 'в']);
  });
  it('an empty round gets just the item', () => {
    expect(roundStartingWith([], { word: 'г' }, key).map(key)).toEqual(['г']);
  });
});
