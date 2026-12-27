import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SPEECH_SOUNDS, MAX_SPEECH_SOUNDS, MIRROR_MODE_IDS, SPEECH_GROUPS, SPEECH_SOUNDS, cleanSpeechSounds, mirrorRound,
  mirrorRoundDone, sayable, BACKCHAIN_ROUND, BACKCHAIN_WORDS, autoSyllables, backchainRound, backchainSteps,
  normalizeSpeechWord, parseSpeechWords, shuffledSyllables, soundScore, syllablesOf, wordOf,
  CLUSTERS, CLUSTER_IDS, LONG_SOUNDS, clusterPlace, clusterSteps, clustersFor,
  SOUND_PER_PLACE, SOUND_PLACES, SOUND_WORDS, soundPlace, soundRound,
} from '../../js/data/speech.js';

/** Seeded numbers, so a round is the same every run. */
const seededRnd = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
import { SOUND_FILES } from '../../js/audio/slide-sound.js';

describe('«Вимова»: the sounds', () => {
  it('every sound is in one group, is a consonant and has a recording', () => {
    expect(new Set(SPEECH_SOUNDS).size).toBe(SPEECH_SOUNDS.length);
    for (const s of SPEECH_SOUNDS) {
      expect(SOUND_FILES[s]).toBeTruthy();
      expect('аоуиеіяюєї').not.toContain(s);
    }
    expect(SPEECH_GROUPS.map((g) => g.id)).toEqual(['whistling', 'hushing', 'sonorant', 'back', 'other']);
  });

  it('a new child starts with the sounds most often swallowed in words: в, л, ш, ж, ч, щ', () => {
    expect(DEFAULT_SPEECH_SOUNDS).toEqual(['в', 'л', 'ш', 'ж', 'ч', 'щ']);
    // in the order of the groups, as the grown-up sees them
    expect(cleanSpeechSounds(null)).toEqual(['ш', 'ж', 'ч', 'щ', 'л', 'в']);
    expect(cleanSpeechSounds(undefined)).toEqual(cleanSpeechSounds(null));
  });

  it('saved sounds: known ones only, capitals made small, in the order of the groups, at most MAX', () => {
    expect(cleanSpeechSounds(['Р', 'с', 'я', 'x', 'р'])).toEqual(['с', 'р']);
    expect(cleanSpeechSounds([])).toEqual([]);
    expect(cleanSpeechSounds(SPEECH_SOUNDS)).toHaveLength(MAX_SPEECH_SOUNDS);
  });
});

describe('«Туди й назад»: the rounds', () => {
  it('pairs: the sound with every vowel, one way and the other', () => {
    expect(mirrorRound('к')).toEqual([
      { there: 'ка', back: 'ак' }, { there: 'ко', back: 'ок' }, { there: 'ку', back: 'ук' },
      { there: 'ки', back: 'ик' }, { there: 'ке', back: 'ек' }, { there: 'кі', back: 'ік' },
    ]);
    expect(mirrorRound('К', 'pairs')[0]).toEqual({ there: 'ка', back: 'ак' });
  });

  it('a chain: three vowels, the other three, then all six — and back', () => {
    expect(mirrorRound('ш', 'chain')).toEqual([
      { there: 'ша-шо-шу', back: 'аш-ош-уш' },
      { there: 'ши-ше-ші', back: 'иш-еш-іш' },
      { there: 'ша-шо-шу-ши-ше-ші', back: 'аш-ош-уш-иш-еш-іш' },
    ]);
  });

  it('between the vowels: the same vowel on both sides, then two different; no way back', () => {
    const r = mirrorRound('л', 'between');
    expect(r.map((x) => x.there)).toEqual(['ала', 'оло', 'улу', 'или', 'ало', 'олу', 'ула', 'ила']);
    expect(r.every((x) => x.back === null)).toBe(true);
  });

  it('every mode has items; an unknown sound or a vowel has none', () => {
    for (const m of MIRROR_MODE_IDS) expect(mirrorRound('с', m).length).toBeGreaterThan(0);
    expect(mirrorRound('а')).toEqual([]);
    expect(mirrorRound('')).toEqual([]);
    expect(mirrorRound(null)).toEqual([]);
  });

  it('a chain is said syllable by syllable', () => {
    expect(sayable('ка-ко-ку')).toBe('ка, ко, ку');
    expect(sayable('ак')).toBe('ак');
  });

  it('the end of a round counts the clean ones the grown-up marked', () => {
    expect(mirrorRoundDone(4, 6)).toBe('Молодець! Чисто: 4 з 6 ⭐');
    expect(mirrorRoundDone(0, 6)).toBe('Молодець! Наступного разу — ще чистіше.');
    expect(mirrorRoundDone(0, 0)).toBe('Молодець!');
  });
});

describe('«Слово з кінця»: the words', () => {
  it('every word of the bank: syllables with one vowel each, 3–4 of them, no repeats; the split is how it is said', () => {
    expect(new Set(BACKCHAIN_WORDS).size).toBe(BACKCHAIN_WORDS.length);
    for (const w of BACKCHAIN_WORDS) {
      expect(normalizeSpeechWord(w)).toBe(w);
      expect(syllablesOf(w).length).toBeGreaterThanOrEqual(3);
      expect(syllablesOf(w).length).toBeLessThanOrEqual(4);
    }
    expect(BACKCHAIN_WORDS).toContain('ка-пі-тан');
    expect(BACKCHAIN_WORDS).toContain('про-блем-ка');
  });

  it('the bank has words for each of the child’s usual hard sounds', () => {
    for (const s of ['в', 'л', 'ш', 'ж', 'ч', 'щ', 'р', 'с', 'з', 'ц', 'к', 'г', 'х']) {
      expect(BACKCHAIN_WORDS.filter((w) => soundScore(w, [s]) > 0).length, s).toBeGreaterThanOrEqual(2);
    }
  });

  it('a word typed without «-» is split as it is said slowly', () => {
    expect(autoSyllables('капітан')).toBe('ка-пі-тан');
    expect(autoSyllables('проблемка')).toBe('про-блем-ка');
    expect(autoSyllables('цукерка')).toBe('цу-кер-ка');
    expect(autoSyllables('лисичка')).toBe('ли-сич-ка');
    expect(autoSyllables('дельфін')).toBe('дель-фін');
    expect(autoSyllables('мама')).toBe('ма-ма');
    expect(autoSyllables('кіт')).toBe('кіт');
    // every bank word but two (both splits are right) is split the same way by the app
    const differ = BACKCHAIN_WORDS.filter((w) => autoSyllables(wordOf(w)) !== w);
    expect(differ).toEqual(['ла-сто-вич-ка', 'ка-пу-ста']);
  });

  it('own words: «-» as the grown-up wants it, small letters; one syllable, Latin letters or a broken split are left out', () => {
    expect(normalizeSpeechWord('Про-блем-ка')).toBe('про-блем-ка');
    expect(normalizeSpeechWord('ка–пі–тан')).toBe('ка-пі-тан');
    expect(normalizeSpeechWord('капітан')).toBe('ка-пі-тан');
    expect(normalizeSpeechWord('кіт')).toBeNull();
    expect(normalizeSpeechWord('ка-пітан')).toBeNull();
    expect(normalizeSpeechWord('ка--пі')).toBeNull();
    expect(normalizeSpeechWord('captain')).toBeNull();
    expect(normalizeSpeechWord('')).toBeNull();
    expect(normalizeSpeechWord('ма-ма-ма-ма-ма-ма-ма')).toBeNull();
    expect(parseSpeechWords('капітан, про-блем-ка\nкіт  мама капітан')).toEqual(['ка-пі-тан', 'про-блем-ка', 'ма-ма']);
  });

  it('the steps from the end; the syllables shuffled never in their right order', () => {
    expect(backchainSteps('ка-пі-тан')).toEqual(['тан', 'пі-тан', 'ка-пі-тан']);
    expect(backchainSteps('ма-ма')).toEqual(['ма', 'ма-ма']);
    const rnd = seededRnd();
    for (let i = 0; i < 30; i++) {
      const s = shuffledSyllables('ка-пі-тан', rnd);
      expect(s.map((x) => x.s).sort()).toEqual(['ка', 'пі', 'тан'].sort());
      expect(s.map((x) => x.s)).not.toEqual(['ка', 'пі', 'тан']);
    }
    // the same syllable twice: no other order to give
    expect(shuffledSyllables('ма-ма', rnd).map((x) => x.s)).toEqual(['ма', 'ма']);
  });

  it('a round: words with the child’s sounds, not the word the last round began with; own words instead of the bank', () => {
    const rnd = seededRnd();
    const r = backchainRound(['щ'], { rnd });
    expect(r).toHaveLength(BACKCHAIN_ROUND);
    // only 2 bank words have щ: both, the round filled up with others
    expect(r.filter((w) => soundScore(w, ['щ']) > 0).sort()).toEqual(['ще-ня-та', 'я-щір-ка']);
    const l = backchainRound(['л'], { rnd });
    expect(l.every((w) => soundScore(w, ['л']) > 0)).toBe(true);
    const own = backchainRound(['л'], { own: ['ка-пі-тан', 'про-блем-ка'], rnd, avoidFirst: 'ка-пі-тан' });
    expect(own).toEqual(['про-блем-ка', 'ка-пі-тан']);
    expect(backchainRound(['л'], { own: ['ка-пі-тан'], avoidFirst: 'ка-пі-тан' })).toEqual(['ка-пі-тан']);
  });
});

describe('«Будуємо збіг»: the clusters', () => {
  it('every cluster: two or three consonants, words that have them side by side', () => {
    expect(new Set(CLUSTER_IDS).size).toBe(CLUSTER_IDS.length);
    for (const c of CLUSTERS) {
      expect(c.id).toMatch(/^[бвгґджзклмнпрстфхцчшщ]{2,3}$/);
      expect(c.words.length, c.id).toBeGreaterThanOrEqual(2);
      for (const w of c.words) expect(w, c.id).toContain(c.id);
    }
  });

  it('the cluster in a word: at the start, in the middle or at the end; ст has all three', () => {
    expect(clusterPlace('стіл', 'ст')).toBe('start');
    expect(clusterPlace('місто', 'ст')).toBe('middle');
    expect(clusterPlace('міст', 'ст')).toBe('end');
    const places = CLUSTERS.find((c) => c.id === 'ст').words.map((w) => clusterPlace(w, 'ст'));
    expect(new Set(places)).toEqual(new Set(['start', 'middle', 'end']));
  });

  it('the child’s sounds first: ш — шк, шп; then the rest in their order', () => {
    expect(clustersFor(['ш']).slice(0, 2)).toEqual(['шк', 'шп']);
    // in the order of the child's sounds: л before р
    expect(clustersFor(['л', 'р']).slice(0, 7)).toEqual(['сл', 'кл', 'пл', 'бл', 'гл', 'стр', 'скр']);
    expect(clustersFor(['ш'])).toHaveLength(CLUSTERS.length);
    expect(clustersFor([])).toEqual(CLUSTER_IDS);
  });

  it('the steps: apart, held, together, with the vowels, then each word', () => {
    expect(clusterSteps('ст').slice(0, 4)).toEqual([
      { kind: 'apart', text: 'ста', first: 'с', rest: 'та' },
      { kind: 'stretch', text: 'ста', before: '', long: 'с', after: 'та' },
      { kind: 'together', text: 'ста' },
      { kind: 'chain', text: 'ста-сто-сту-сти' },
    ]);
    expect(clusterSteps('ст').slice(4).map((s) => [s.text, s.place])).toEqual([
      ['стіл', 'start'], ['стук', 'start'], ['місто', 'middle'], ['капуста', 'middle'], ['міст', 'end'], ['лист', 'end'],
    ]);
    // т cannot be held: р is
    expect(clusterSteps('тр')[1]).toEqual({ kind: 'stretch', text: 'тра', before: 'т', long: 'р', after: 'а' });
    expect(clusterSteps('стр')[0]).toEqual({ kind: 'apart', text: 'стра', first: 'ст', rest: 'ра' });
    expect(clusterSteps('чк')[1].long).toBe('ч'); // no long sound: the first is held as it can be
    expect(clusterSteps('xx')).toEqual([]);
    expect(LONG_SOUNDS).not.toContain('т');
  });
});

describe('«Не губимо звук»: words with the sound at the start, the middle, the end', () => {
  it('every sound of «Вимова» has words; each word has the sound once, in the place it is listed for', () => {
    for (const sound of SPEECH_SOUNDS) {
      const lists = SOUND_WORDS[sound];
      expect(lists, sound).toHaveLength(3);
      lists.forEach((words, i) => words.forEach((w) => {
        expect([...w].filter((ch) => ch === sound), `${sound} ${w}`).toHaveLength(1);
        expect(soundPlace(w, sound), `${sound} ${w}`).toBe(SOUND_PLACES[i]);
      }));
    }
  });

  it('the sounds a child most often drops have three words for each place', () => {
    for (const sound of ['в', 'л', 'ш', 'ж', 'ч', 'щ', 'р', 'с', 'з', 'ц']) {
      for (const words of SOUND_WORDS[sound]) expect(words.length, sound).toBeGreaterThanOrEqual(3);
    }
  });

  it('the place of a letter; a final ь or ’ does not count; no letter — none', () => {
    expect(soundPlace('шапка', 'ш')).toBe('start');
    expect(soundPlace('кішка', 'ш')).toBe('middle');
    expect(soundPlace('душ', 'ш')).toBe('end');
    expect(soundPlace('палець', 'ц')).toBe('end');
    expect(soundPlace('кіт', 'ш')).toBeNull();
  });

  it('a round: two words of each place — «Скажи слово» start, middle, end; «Де живе звук?» shuffled', () => {
    const rnd = seededRnd();
    const say = soundRound('ш', 'say', rnd);
    expect(say.map((x) => x.place)).toEqual(['start', 'start', 'middle', 'middle', 'end', 'end']);
    for (const { word, place } of say) expect(soundPlace(word, 'ш')).toBe(place);
    const where = soundRound('ш', 'where', rnd);
    expect(where).toHaveLength(3 * SOUND_PER_PLACE);
    expect(where.map((x) => x.place).sort()).toEqual(['end', 'end', 'middle', 'middle', 'start', 'start']);
    // ґ has no word that ends with it
    expect(soundRound('ґ', 'say', rnd).map((x) => x.place)).toEqual(['start', 'start', 'middle', 'middle']);
    expect(soundRound('я')).toEqual([]);
  });
});
