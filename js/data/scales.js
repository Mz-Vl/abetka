import { NUMBER_WORDS } from './numbers.js';

/**
 * Number bonds on the scales («Склад числа» → «Терези»): a weight with the number n stands on the left pan; the child
 * moves weights from the tray onto the right pan until the scales balance. There are always more weights than needed,
 * so not everything has to go on the pan. Weights of 1 only, or of 1, 2 and 3. Pure helpers — easy to unit test.
 */
export const SCALES_MIN = 2;
export const SCALES_MAX = 10;
export const WEIGHT_KINDS = ['ones', 'mixed'];
/** The heaviest weight in the «1, 2, 3» set. */
export const MAX_WEIGHT = 3;
/** How far the beam tilts (degrees) for each unit of difference, and at most. */
export const TILT_STEP = 4;
export const MAX_TILT = 16;

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function shuffle(list, rnd) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Can some of the weights make exactly n? */
export function canBalance(n, weights) {
  const can = new Set([0]);
  for (const w of weights) for (const s of [...can]) if (s + w <= n) can.add(s + w);
  return can.has(n);
}

/**
 * A task: { n, kind, weights } — the number on the left pan and the weights in the tray, in tray order.
 * «ones»: n weights of 1 and one to three more. «mixed»: n split into two or more weights of 1–3, and two more
 * weights of 1–3. Never the same n twice in a row.
 */
export function makeScales(kind = 'ones', rnd = Math.random, prev = null) {
  const pick = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
  let n = pick(SCALES_MIN, SCALES_MAX);
  if (prev && n === prev.n) n = n === SCALES_MAX ? SCALES_MIN : n + 1;
  if (kind !== 'mixed') {
    return { n, kind: 'ones', weights: Array(n + pick(1, 3)).fill(1) };
  }
  let parts;
  do {
    parts = [];
    for (let rest = n; rest > 0;) {
      const w = pick(1, Math.min(MAX_WEIGHT, rest));
      parts.push(w);
      rest -= w;
    }
  } while (parts.length < 2);
  const extra = [pick(1, MAX_WEIGHT), pick(1, MAX_WEIGHT)];
  return { n, kind: 'mixed', weights: shuffle([...parts, ...extra], rnd) };
}

/** The beam's tilt in degrees: the right pan heavier → positive (the right end goes down). */
export function tiltOf(left, right) {
  return Math.max(-MAX_TILT, Math.min(MAX_TILT, (right - left) * TILT_STEP));
}

/** 'less', 'equal' or 'more': what is on the right pan against n. */
export const balanceOf = (n, sum) => (sum === n ? 'equal' : sum < n ? 'less' : 'more');

/** «6 = 3 + 2 + 1»: the weights on the pan, heavier first. */
export const scalesEquation = (n, parts) => `${n} = ${[...parts].sort((a, b) => b - a).join(' + ')}`;

const WEIGHT_FORMS = ['гиря', 'гирі', 'гир'];
/** «1 гиря», «3 гирі», «6 гир». */
export function weightsWord(k) {
  const m10 = k % 10, m100 = k % 100;
  if (m10 === 1 && m100 !== 11) return WEIGHT_FORMS[0];
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return WEIGHT_FORMS[1];
  return WEIGHT_FORMS[2];
}

/** What the voice asks: «Врівноваж терези! Тут шість.» */
export const scalesQuestion = (n) => `Врівноваж терези! Тут ${NUMBER_WORDS[n]}.`;

/** The hint on the screen for what is on the right pan now. */
export function scalesHint(n, parts) {
  const sum = parts.reduce((s, w) => s + w, 0);
  if (sum === 0) return `Перетягни гирі на праву шальку, щоб вийшло ${n}.`;
  const state = balanceOf(n, sum);
  if (state === 'less') return `На шальці ${sum}, а треба ${n}. Додай ще.`;
  if (state === 'more') return `На шальці ${sum} — це більше, ніж ${n}. Зніми якусь гирю.`;
  return `Рівновага! ${scalesEquation(n, parts)} ⭐`;
}

/**
 * What the voice says when the scales balance: «Рівновага! Шість — це три, два і один.»; with weights of 1 only —
 * «Рівновага! Шість гир — це шість.»
 */
export function scalesSuccessSpeech(n, parts) {
  const w = NUMBER_WORDS;
  if (parts.every((p) => p === 1)) {
    const k = parts.length;
    // «одна гиря», «дві гирі»: the weight is a she
    const count = k === 1 ? 'одна' : k === 2 ? 'дві' : w[k];
    return `Рівновага! ${cap(count)} ${weightsWord(k)} — це ${w[n]}.`;
  }
  const words = [...parts].sort((a, b) => b - a).map((p) => w[p]);
  const list = words.length < 2 ? words[0] : `${words.slice(0, -1).join(', ')} і ${words.at(-1)}`;
  return `Рівновага! ${cap(w[n])} — це ${list}.`;
}
