/**
 * Settings and "where we left off" (this browser only).
 * The old "abetka-grid" key is removed on load: the app now has a single grid style.
 */
const KEY = 'abetka-settings-v1';
const DEFAULTS = { grouping: 'nush', homeLettersOpen: false, sound: true, slow: false, lastLetter: null, lastStep: 'upper', mathMax: 10, schulteSize: 4, schulteOrder: 'up', schulteStep: 1, readingLetters: 'learned', readingChosen: [], blendKind: 'mix', sfCase: 'both', sfOrder: 'alpha', writeCase: 'upper', writeOrder: 'alpha', writeShow: 'see', writeKind: 'letters', similarPair: 'ин', similarOwn: [], speechSounds: null, speechMirrorMode: 'pairs', speechWordSource: 'sounds', speechOwnWords: [], speechCluster: null, speechSoundMode: 'say', speechInReading: true, writeLine: 'cells', writeSamples: false, writeStrict: false, writeOwnWords: [], shapesSet: 'basic', tongueLetter: null, wordPictures: true, scalesWeights: 'ones', theme: 'auto', dictationScript: false, swipeTipSeen: false, lastMath: null, lastReading: null };

try { localStorage.removeItem('abetka-grid'); } catch { /* storage unavailable */ }

let data = { ...DEFAULTS };
try {
  const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
  if (saved && typeof saved === 'object') data = { ...DEFAULTS, ...saved };
} catch { /* private mode or corrupted data — use defaults */ }

const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* ignore */ } };

export const Settings = {
  get: (key) => data[key],
  set(patch) {
    data = { ...data, ...patch };
    save();
  },
};

export function isStorageAvailable() {
  try {
    localStorage.setItem('abetka-test', '1');
    localStorage.removeItem('abetka-test');
    return true;
  } catch {
    return false;
  }
}
