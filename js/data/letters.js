import { LETTER_PHONETICS, LETTER_TYPE_LABEL, UKRAINIAN_ALPHABET_ORDER, letterType } from './alphabet.js';
import { H, LETTER_SPECS } from './letter-specs.js';
import { STROKE_SAMPLES, buildStroke } from '../geometry/stroke.js';
import { pointsToPathD } from '../render/path.js';

export const RAW_LETTERS_SHAPES = {};
Object.keys(LETTER_SPECS).forEach(char => {
  const spec = LETTER_SPECS[char];
  const buildCase = (caseSpec, yMid, kind, scriptKind = kind, scriptMid = yMid) => ({
    print: caseSpec.p.map(sp => buildStroke(sp, false, yMid, kind)),
    script: caseSpec.s.map(([label, hint, sp], i) => ({
      label: `${i + 1}. ${label}`,
      hint: `Крок ${i + 1}: ${hint}`,
      pts: buildStroke(sp, true, scriptMid, scriptKind)
    }))
  });
  // Писаний знак м’якшення завжди маленький, навіть на етапі «велика літера»
  RAW_LETTERS_SHAPES[char] = char === 'Ь'
    ? { upper: buildCase(spec.U, H / 2, 'upper', 'lower', 0.5), lower: buildCase(spec.l, 0.5, 'lower') }
    : { upper: buildCase(spec.U, H / 2, 'upper'), lower: buildCase(spec.l, 0.5, 'lower') };
});

/**
 * 4. ПОБУДОВА ПОВНОГО СЛОВНИКА ALPHABET_DATA З УЗГОДЖЕНИМИ СЕГМЕНТАМИ ДЛЯ МОРФІНГУ
 */
export const ALPHABET_DATA = {};

export function normalizeStrokesPair(printArr, scriptArr) {
  const p = printArr.map(pts => ({ points: pts }));
  const s = scriptArr.map((st, idx) => ({
    id: idx,
    label: st.label,
    hint: st.hint,
    speech: st.hint,
    points: st.pts
  }));

  while (p.length < s.length) {
    const last = p[p.length - 1].points;
    const anchor = last[last.length - 1];
    p.push({ points: Array.from({ length: STROKE_SAMPLES }, () => anchor) });
  }
  while (s.length < p.length) {
    const last = s[s.length - 1];
    const anchor = last.points[last.points.length - 1];
    s.push({
      id: s.length,
      label: last.label,
      hint: last.hint,
      speech: last.speech,
      points: Array.from({ length: STROKE_SAMPLES }, () => anchor),
      isCollapseHelper: true
    });
  }
  return { printStrokes: p, scriptStrokes: s };
}


UKRAINIAN_ALPHABET_ORDER.forEach(char => {
  const raw = RAW_LETTERS_SHAPES[char];
  const phon = LETTER_PHONETICS[char];
  const isSoftSign = char === 'Ь';

  const upperNorm = normalizeStrokesPair(raw.upper.print, raw.upper.script);
  const lowerNorm = normalizeStrokesPair(raw.lower.print, raw.lower.script);

  const upperDisplayChar = char;
  const lowerDisplayChar = char.toLowerCase();

  ALPHABET_DATA[char] = {
    letter: char,
    lowerLetter: lowerDisplayChar,
    phonetic: phon,
    uppercase: {
      title: isSoftSign ? 'Знак м’якшення «Ь»' : `Велика літера «${upperDisplayChar}»`,
      morphStartHint: isSoftSign
        ? 'Це знак м’якшення «Ь». Дивись, як друкована форма перетворюється на писану!'
        : `Це велика друкована «${upperDisplayChar}». Зараз вона перетвориться на писану!`,
      morphStartSpeech: isSoftSign
        ? 'Це знак м’якшення. Дивись, як друкована форма перетворюється на писану!'
        : `Це велика друкована ${phon.spoken}. Дивись, як вона перетворюється на писану!`,
      morphDoneHint: isSoftSign
        ? 'Це знак м’якшення «ь» (з нього слова не починаються)'
        : `Це та сама ${phon.spoken}`,
      morphDoneSpeech: isSoftSign
        ? 'Це знак м’якшення! З нього слова не починаються, тому в зошиті ми пишемо рядкову форму.'
        : `Це та сама ${phon.spoken}! Друкована і писана — це одна й та сама буква. Вона ${LETTER_TYPE_LABEL[letterType(char)]}.`,
      printStrokes: upperNorm.printStrokes,
      scriptStrokes: upperNorm.scriptStrokes,
      activeScriptStrokes: upperNorm.scriptStrokes.filter(st => !st.isCollapseHelper)
    },
    lowercase: {
      title: isSoftSign ? 'Рядковий знак м’якшення «ь»' : `Маленька літера «${lowerDisplayChar}»`,
      morphStartHint: isSoftSign
        ? 'Це маленький друкований «ь». Зараз він перетвориться на писаний!'
        : `Це маленька друкована «${lowerDisplayChar}». Зараз вона перетвориться на писану!`,
      morphStartSpeech: isSoftSign
        ? 'Це маленький друкований знак м’якшення. Дивись, як він перетвориться на писаний!'
        : `Це маленька друкована ${phon.spoken}. Дивись, як вона перетворюється на писану!`,
      morphDoneHint: isSoftSign
        ? 'Це теж знак м’якшення «ь»'
        : `Це теж ${phon.spoken}, тільки маленька`,
      morphDoneSpeech: isSoftSign
        ? 'Це теж знак м’якшення! Він пом’якшує попередній приголосний звук.'
        : `Це теж ${phon.spoken}, тільки маленька!`,
      printStrokes: lowerNorm.printStrokes,
      scriptStrokes: lowerNorm.scriptStrokes,
      activeScriptStrokes: lowerNorm.scriptStrokes.filter(st => !st.isCollapseHelper)
    },
    forms: [
      {
        id: 'print-upper',
        category: 'print',
        caseType: 'upper',
        title: isSoftSign ? 'Великий друкований' : 'Велика друкована',
        badge: 'Друкована',
        description: isSoftSign
          ? 'Це великий друкований знак м’якшення. Його можна побачити в заголовках книжок.'
          : `Це велика друкована ${phon.spoken}. Такі букви ми бачимо в книжках та на екрані.`,
        speechText: isSoftSign
          ? 'Це великий друкований знак м’якшення. Його можна побачити в заголовках книжок.'
          : `Це велика друкована ${phon.spoken}. Такі букви ми бачимо в книжках та на екрані.`,
        paths: raw.upper.print.map(pts => pointsToPathD(pts))
      },
      {
        id: 'script-upper',
        category: 'script',
        caseType: 'upper',
        title: isSoftSign ? 'Писана форма' : 'Велика писана',
        badge: 'Писана',
        description: isSoftSign
          ? 'Зі знака м’якшення слова не починаються, тому на письмі вживається рядкова форма.'
          : `Це велика писана ${phon.spoken}. Таку букву ми пишемо ручкою в зошиті на початку речення або в іменах.`,
        speechText: isSoftSign
          ? 'Зі знака м’якшення слова не починаються, тому на письмі вживається рядкова форма.'
          : `Це велика писана ${phon.spoken}. Таку букву ми пишемо ручкою в зошиті на початку речення або в іменах.`,
        paths: raw.upper.script.map(st => pointsToPathD(st.pts))
      },
      {
        id: 'print-lower',
        category: 'print',
        caseType: 'lower',
        title: isSoftSign ? 'Малий друкований' : 'Маленька друкована',
        badge: 'Друкована',
        description: isSoftSign
          ? 'Це маленький друкований знак м’якшення. Він живе в книжках і робить звук м’яким.'
          : `Це маленька друкована ${phon.spoken}. Вона теж живе в книжках, тільки менша за розміром.`,
        speechText: isSoftSign
          ? 'Це маленький друкований знак м’якшення. Він живе в книжках і робить звук м’яким.'
          : `Це маленька друкована ${phon.spoken}. Вона теж живе в книжках, тільки менша за розміром.`,
        paths: raw.lower.print.map(pts => pointsToPathD(pts))
      },
      {
        id: 'script-lower',
        category: 'script',
        caseType: 'lower',
        title: isSoftSign ? 'Малий писаний' : 'Маленька писана',
        badge: 'Писана',
        description: isSoftSign
          ? 'Це маленький писаний знак м’якшення. Саме так ми пишемо його в шкільному зошиті.'
          : `Це маленька писана ${phon.spoken}. Саме так ми пишемо її ручкою в шкільному зошиті.`,
        speechText: isSoftSign
          ? 'Це маленький писаний знак м’якшення. Саме так ми пишемо його в шкільному зошиті.'
          : `Це маленька писана ${phon.spoken}. Саме так ми пишемо її ручкою в шкільному зошиті.`,
        paths: raw.lower.script.map(st => pointsToPathD(st.pts))
      }
    ]
  };
});

