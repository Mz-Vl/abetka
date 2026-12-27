/**
 * «Вимова»: practice for the sounds a child finds hard to say, as a speech therapist sets it. Pure: the sounds and
 * what to say out of them; nothing here touches the page.
 *
 * The sounds that are most often hard (sigmatism — с, з, ц; the hushing ш, ж, ч, щ; р and л; the back к, г, х;
 * в, which is easily swallowed in a word; the voiced and voiceless pairs б–п, д–т) are grouped as a grown-up hears
 * about them from a therapist. The grown-up picks the child's own: every exercise of «Вимова» starts from them.
 */

/** The groups of sounds, as a therapist names them, and their sounds (small letters). */
export const SPEECH_GROUPS = [
  { id: 'whistling', name: 'Свистячі', sounds: ['с', 'з', 'ц'] },
  { id: 'hushing', name: 'Шиплячі', sounds: ['ш', 'ж', 'ч', 'щ'] },
  { id: 'sonorant', name: 'Р і Л', sounds: ['р', 'л'] },
  { id: 'back', name: 'Задньоязикові', sounds: ['к', 'г', 'х', 'ґ'] },
  { id: 'other', name: 'Губні та інші', sounds: ['в', 'ф', 'п', 'б', 'т', 'д', 'м', 'н'] },
];
export const SPEECH_SOUNDS = SPEECH_GROUPS.flatMap((g) => g.sounds);
/** A child new to «Вимова»: the sounds most often swallowed or mixed up in words, until the grown-up picks. */
export const DEFAULT_SPEECH_SOUNDS = ['в', 'л', 'ш', 'ж', 'ч', 'щ'];
/** At most this many sounds at once: practice goes better a few at a time. */
export const MAX_SPEECH_SOUNDS = 8;

/** The child's sounds from what is saved: known ones, in the order of the groups, no repeats; none — the defaults. */
export function cleanSpeechSounds(saved) {
  const list = Array.isArray(saved) ? saved.map((s) => String(s).toLowerCase()) : null;
  if (!list) return cleanSpeechSounds(DEFAULT_SPEECH_SOUNDS);
  return SPEECH_SOUNDS.filter((s) => list.includes(s)).slice(0, MAX_SPEECH_SOUNDS);
}

/** The vowels a sound is said with: the hard ones, as a therapist starts (а, о, у, и, е, і). */
export const MIRROR_VOWELS = ['а', 'о', 'у', 'и', 'е', 'і'];

/** «Туди й назад»: the ways a sound is practised in syllables. */
export const MIRROR_MODES = [
  { id: 'pairs', name: 'Пари', hint: 'ка → ак' },
  { id: 'chain', name: 'Ланцюжок', hint: 'ка-ко-ку → ак-ок-ук' },
  { id: 'between', name: 'Між голосними', hint: 'ака, око' },
];
export const MIRROR_MODE_IDS = MIRROR_MODES.map((m) => m.id);

/**
 * What to say in a round of «Туди й назад»: a list of items, each { there, back } — the same letters one way and the
 * other («ка» and «ак»; a chain: «ка-ко-ку-ки-ке-кі» and «ак-ок-ук-ик-ек-ік»). Between the vowels: «ака», «око»…
 * (there is no other way round: `back` is null). Syllables are small letters; a chain is its syllables joined by «-».
 */
export function mirrorRound(sound, mode = 'pairs') {
  const c = String(sound || '').toLowerCase();
  if (!SPEECH_SOUNDS.includes(c)) return [];
  if (mode === 'chain') {
    const half = (vs) => vs.map((v) => c + v).join('-');
    const backHalf = (vs) => vs.map((v) => v + c).join('-');
    const first = MIRROR_VOWELS.slice(0, 3);
    const second = MIRROR_VOWELS.slice(3);
    return [
      { there: half(first), back: backHalf(first) },
      { there: half(second), back: backHalf(second) },
      { there: half(MIRROR_VOWELS), back: backHalf(MIRROR_VOWELS) },
    ];
  }
  if (mode === 'between') {
    const same = MIRROR_VOWELS.slice(0, 4).map((v) => ({ there: v + c + v, back: null }));
    // then two vowels apart: the sound has to be held between them
    const mixed = [['а', 'о'], ['о', 'у'], ['у', 'а'], ['и', 'а']].map(([a, b]) => ({ there: a + c + b, back: null }));
    return [...same, ...mixed];
  }
  return MIRROR_VOWELS.map((v) => ({ there: c + v, back: v + c }));
}

/** How a syllable is told for the voice: a chain is said syllable by syllable («ка, ко, ку»). */
export const sayable = (text) => String(text).split('-').join(', ');

/** The end of a round, for the child: how many were said clean (as the grown-up marked them). */
export function mirrorRoundDone(clean, total) {
  if (!total) return 'Молодець!';
  if (!clean) return 'Молодець! Наступного разу — ще чистіше.';
  return `Молодець! Чисто: ${clean} з ${total} ⭐`;
}
