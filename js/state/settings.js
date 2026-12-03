/**
 * Налаштування й «де ми зупинились» (лише в цьому браузері).
 * Вид сітки зберігається окремо під старим ключем 'abetka-grid' (див. config/grid.js),
 * щоб не загубити вибір користувачів попередньої версії.
 */
const KEY = 'abetka-settings-v1';
const DEFAULTS = { grouping: 'nush', sound: true, slow: false, lastLetter: null, lastStep: 'upper' };

let data = { ...DEFAULTS };
try {
  const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
  if (saved && typeof saved === 'object') data = { ...DEFAULTS, ...saved };
} catch { /* приватний режим або пошкоджені дані — працюємо з типовими */ }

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
