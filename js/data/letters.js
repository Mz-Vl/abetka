import { LETTER_PHONETICS, LETTER_TYPE_LABEL, UKRAINIAN_ALPHABET_ORDER, letterType } from './alphabet.js';
import { H, LETTER_SPECS } from './letter-specs.js';
import { STROKE_SAMPLES, buildStroke } from '../geometry/stroke.js';
import { pointsToPathD } from '../render/path.js';

/**
 * Defines obj[key] as computed on first use and kept: the geometry of all 33 letters takes a while to build
 * (≈0.1 s on a slow phone), and most screens need one letter or none of them. The key is enumerable as before.
 */
function lazy(obj, key, make) {
  Object.defineProperty(obj, key, {
    enumerable: true,
    configurable: true,
    get() {
      const value = make();
      Object.defineProperty(obj, key, { value, enumerable: true, writable: true, configurable: true });
      return value;
    },
  });
}

export const RAW_LETTERS_SHAPES = {};
Object.keys(LETTER_SPECS).forEach(char => lazy(RAW_LETTERS_SHAPES, char, () => {
  const spec = LETTER_SPECS[char];
  const buildCase = (caseSpec, yMid, kind, scriptKind = kind, scriptMid = yMid) => ({
    print: caseSpec.p.map(sp => buildStroke(sp, false, yMid, kind)),
    script: caseSpec.s.map(([label, hint, sp], i) => ({
      label: `${i + 1}. ${label}`,
      hint: `Крок ${i + 1}: ${hint}`,
      pts: buildStroke(sp, true, scriptMid, scriptKind)
    }))
  });
  // The script soft sign is always lowercase, even on the "uppercase" step
  return char === 'Ь'
    ? { upper: buildCase(spec.U, H / 2, 'upper', 'lower', 0.5), lower: buildCase(spec.l, 0.5, 'lower') }
    : { upper: buildCase(spec.U, H / 2, 'upper'), lower: buildCase(spec.l, 0.5, 'lower') };
}));

/**
 * Builds ALPHABET_DATA with print/script strokes paired up for morphing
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


UKRAINIAN_ALPHABET_ORDER.forEach(char => lazy(ALPHABET_DATA, char, () => {
  const raw = RAW_LETTERS_SHAPES[char];
  const phon = LETTER_PHONETICS[char];
  const isSoftSign = char === 'Ь';

  const upperNorm = normalizeStrokesPair(raw.upper.print, raw.upper.script);
  const lowerNorm = normalizeStrokesPair(raw.lower.print, raw.lower.script);

  const upperDisplayChar = char;
  const lowerDisplayChar = char.toLowerCase();
  // on the screen the letter itself («Ж»); the voice says its name («буква Же») — a letter and a sound are not the same
  const upperShown = `буква «${upperDisplayChar}»`;
  const lowerShown = `буква «${lowerDisplayChar}»`;

  return {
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
        : `Це та сама ${upperShown}`,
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
        : `Це теж ${lowerShown}, тільки маленька`,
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
          : `Це велика друкована ${upperShown}. Такі букви ми бачимо в книжках та на екрані.`,
        // said short when the card is tapped: just which form it is; the description stays on the card
        speechText: isSoftSign
          ? 'Великий друкований знак м’якшення.'
          : `Велика друкована ${phon.spoken}.`,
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
          : `Це велика писана ${upperShown}. Таку букву ми пишемо ручкою в зошиті на початку речення або в іменах.`,
        // said short when the card is tapped: just which form it is; the description stays on the card
        speechText: isSoftSign
          ? 'Писаний знак м’якшення — лише маленький.'
          : `Велика писана ${phon.spoken}.`,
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
          : `Це маленька друкована ${lowerShown}. Вона теж живе в книжках, тільки менша за розміром.`,
        // said short when the card is tapped: just which form it is; the description stays on the card
        speechText: isSoftSign
          ? 'Маленький друкований знак м’якшення.'
          : `Маленька друкована ${phon.spoken}.`,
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
          : `Це маленька писана ${lowerShown}. Саме так ми пишемо її ручкою в шкільному зошиті.`,
        // said short when the card is tapped: just which form it is; the description stays on the card
        speechText: isSoftSign
          ? 'Маленький писаний знак м’якшення.'
          : `Маленька писана ${phon.spoken}.`,
        paths: raw.lower.script.map(st => pointsToPathD(st.pts))
      }
    ]
  };
}));

