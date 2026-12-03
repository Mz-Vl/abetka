/**
 * Settings and "where we left off" (this browser only).
 * The grid style is stored separately under the legacy key 'abetka-grid' (see config/grid.js)
 * so users of the previous version keep their choice.
 */
const KEY = 'abetka-settings-v1';
const DEFAULTS = { grouping: 'nush', sound: true, slow: false, lastLetter: null, lastStep: 'upper' };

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
