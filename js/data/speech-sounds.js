/**
 * «Вимова»: the child's sounds — the groups a therapist names, the defaults, and the sounds kept from the settings.
 * Small on purpose: the app needs it at startup (the «Вимова» home, the daily session, «Читання»), while the word
 * banks of the exercises (data/speech.js) are loaded with their screens.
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
