/**
 * Reading progress (stored in this browser, apart from the letters and maths):
 * { blend: 12 } — how many syllables the child has read by blending two sounds.
 */
export const ReadingProgress = (() => {
  const KEY = 'abetka-reading-v1';
  const sane = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0);
  let data = { blend: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (saved && typeof saved === 'object') data.blend = sane(saved.blend);
  } catch (e) { /* ignore */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* private mode */ } };
  return {
    readSyllable() { data.blend += 1; save(); },
    syllablesRead: () => data.blend,
    reset() { data = { blend: 0 }; save(); },
  };
})();
