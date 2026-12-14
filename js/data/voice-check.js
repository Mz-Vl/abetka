/**
 * A temporary page for a parent: how does the voice on THIS device say single sounds
 * and stretched syllables? Speech synthesis differs a lot between phones, so the reading
 * trainer is built on the variants that sound right on the child's device.
 * Each variant has a short id (А1, Б3…) that the parent reports back.
 */

export const SLOW_RATE = 0.5;

const sound = (ch) => [
  { text: ch, label: ch },
  { text: ch.repeat(2), label: ch.repeat(2) },
  { text: ch.repeat(4), label: ch.repeat(4) },
  { text: `${ch}-${ch}-${ch}`, label: `${ch}-${ch}-${ch}` },
];

const syllable = (c, v) => [
  { text: c + v, label: c + v },
  { text: c + v, label: `${c + v} 🐢`, rate: SLOW_RATE },
  { text: c.repeat(3) + v.repeat(3), label: c.repeat(3) + v.repeat(3) },
  { text: `${c}-${c}-${c}-${v}-${v}-${v}`, label: `${c}-${c}-${c}-${v}-${v}-${v}` },
];

const word = (w, parts, stretched) => [
  { text: w, label: w },
  { text: w, label: `${w} 🐢`, rate: SLOW_RATE },
  { text: parts.join('-'), label: parts.join('-') },
  { text: stretched, label: stretched },
];

const vowel = (v) => [
  { text: v, label: v },
  { text: v.repeat(4), label: v.repeat(4) },
  { text: v, label: `${v} 🐢`, rate: SLOW_RATE },
];

const group = (key, title, question, rows) => ({
  key, title, question,
  rows: rows.map(([name, variants]) => ({
    name,
    variants: variants.map((v, i) => ({ ...v, id: `${key}${i + 1}` })),
  })),
});

export const VOICE_CHECK_GROUPS = [
  group('А', 'Окремий звук', 'Де чути сам звук («ммм»), а не назву букви («ем»)?', [
    ['м', sound('м')], ['с', sound('с')], ['ш', sound('ш')], ['л', sound('л')], ['т', sound('т')],
  ]),
  group('Б', 'Злиття в склад', 'Де склад звучить протяжно, але як один склад?', [
    ['ма', syllable('м', 'а')], ['са', syllable('с', 'а')], ['ша', syllable('ш', 'а')], ['ло', syllable('л', 'о')], ['ту', syllable('т', 'у')],
  ]),
  group('В', 'Слово повільно', 'Де слово звучить повільно, але природно?', [
    ['мама', word('мама', ['ма', 'ма'], 'мммааамммааа')],
    ['сова', word('сова', ['со', 'ва'], 'сссооовввааа')],
    ['мило', word('мило', ['ми', 'ло'], 'мммииилллооо')],
  ]),
  group('Г', 'Голосні', 'Чи чітко звучить кожна голосна?', [
    ['а', vowel('а')], ['о', vowel('о')], ['у', vowel('у')], ['и', vowel('и')], ['і', vowel('і')], ['е', vowel('е')],
  ]),
];
