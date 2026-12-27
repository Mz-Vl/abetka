import { SPEECH_SOUNDS } from '../data/speech.js';

/**
 * «Вимова» progress (stored in this browser): { exercises: { mirror: { "к": { clean, again, rounds } } } } — for each
 * exercise and sound: what the grown-up marked «✓ Чисто» and «✗ Ще раз», and whole rounds. The app does not hear the
 * child: only the grown-up's marks are counted.
 */
export const SPEECH_EXERCISES = ['mirror'];

export const SpeechProgress = (() => {
  const KEY = 'abetka-speech-v1';
  const sane = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0);
  const empty = () => ({ exercises: {} });
  let data = empty();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    for (const ex of SPEECH_EXERCISES) {
      for (const [sound, e] of Object.entries(saved?.exercises?.[ex] || {})) {
        if (!SPEECH_SOUNDS.includes(sound) || !e || typeof e !== 'object') continue;
        (data.exercises[ex] ||= {})[sound] = { clean: sane(e.clean), again: sane(e.again), rounds: sane(e.rounds) };
      }
    }
  } catch (e) { /* ignore */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* private mode */ } };
  const entry = (ex, sound) => ((data.exercises[ex] ||= {})[sound] ||= { clean: 0, again: 0, rounds: 0 });
  const ok = (ex, sound) => SPEECH_EXERCISES.includes(ex) && SPEECH_SOUNDS.includes(sound);
  return {
    clean(ex, sound) { if (ok(ex, sound)) { entry(ex, sound).clean += 1; save(); } },
    again(ex, sound) { if (ok(ex, sound)) { entry(ex, sound).again += 1; save(); } },
    roundDone(ex, sound) { if (ok(ex, sound)) { entry(ex, sound).rounds += 1; save(); } },
    get: (ex, sound) => ({ clean: 0, again: 0, rounds: 0, ...data.exercises[ex]?.[sound] }),
    stats: () => JSON.parse(JSON.stringify(data.exercises)),
    reset() { data = empty(); save(); },
  };
})();
