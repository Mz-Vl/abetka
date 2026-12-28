import { SPEECH_SOUNDS } from '../data/speech-sounds.js';

/**
 * «Вимова» progress (stored in this browser): { exercises: { mirror: { "к": { clean, again, rounds } },
 * backchain: { "ка-пі-тан": {…} } } } — for each exercise and sound (or word): what the grown-up marked «✓ Чисто»
 * and «✗ Ще раз», and whole rounds. The app does not hear the child: only the grown-up's marks are counted.
 */
export const SPEECH_EXERCISES = ['mirror', 'backchain', 'cluster', 'sound'];
/** What an exercise counts by: «Туди й назад» by sound, «Слово з кінця» by word («ка-пі-тан»), «Будуємо збіг» by cluster,
 * «Не губимо звук» by sound (in «Де живе звук?» a right answer at the first try counts as clean). */
const KEY_OK = {
  mirror: (k) => SPEECH_SOUNDS.includes(k),
  // the shape only (the word banks are not loaded at startup): «ка-пі-тан», «ст»
  backchain: (k) => /^[а-щьюяєіїґ’]+(-[а-щьюяєіїґ’]+){1,5}$/.test(k),
  cluster: (k) => /^[бвгґджзйклмнпрстфхцчшщ]{2,3}$/.test(k),
  sound: (k) => SPEECH_SOUNDS.includes(k),
};

export const SpeechProgress = (() => {
  const KEY = 'abetka-speech-v1';
  const sane = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0);
  const empty = () => ({ exercises: {} });
  let data = empty();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    for (const ex of SPEECH_EXERCISES) {
      for (const [sound, e] of Object.entries(saved?.exercises?.[ex] || {})) {
        if (!KEY_OK[ex](sound) || !e || typeof e !== 'object') continue;
        (data.exercises[ex] ||= {})[sound] = { clean: sane(e.clean), again: sane(e.again), rounds: sane(e.rounds) };
      }
    }
  } catch (e) { /* ignore */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* private mode */ } };
  const entry = (ex, sound) => ((data.exercises[ex] ||= {})[sound] ||= { clean: 0, again: 0, rounds: 0 });
  const ok = (ex, key) => SPEECH_EXERCISES.includes(ex) && KEY_OK[ex](key);
  return {
    clean(ex, sound) { if (ok(ex, sound)) { entry(ex, sound).clean += 1; save(); } },
    again(ex, sound) { if (ok(ex, sound)) { entry(ex, sound).again += 1; save(); } },
    roundDone(ex, sound) { if (ok(ex, sound)) { entry(ex, sound).rounds += 1; save(); } },
    get: (ex, sound) => ({ clean: 0, again: 0, rounds: 0, ...data.exercises[ex]?.[sound] }),
    stats: () => JSON.parse(JSON.stringify(data.exercises)),
    reset() { data = empty(); save(); },
  };
})();
