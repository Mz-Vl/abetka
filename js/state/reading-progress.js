/**
 * Reading progress (stored in this browser, apart from the letters and maths):
 * { blend: 12, ladder: 3, sentences: 2 } — syllables read by blending two sounds, words read by the ladder (and the
 * other word exercises), sentences read.
 */
export const ReadingProgress = (() => {
  const KEY = 'abetka-reading-v1';
  const sane = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0);
  const empty = () => ({ blend: 0, ladder: 0, sentences: 0 });
  let data = empty();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (saved && typeof saved === 'object') data = { blend: sane(saved.blend), ladder: sane(saved.ladder), sentences: sane(saved.sentences) };
  } catch (e) { /* ignore */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* private mode */ } };
  return {
    readSyllable() { data.blend += 1; save(); },
    readWord() { data.ladder += 1; save(); },
    readSentence() { data.sentences += 1; save(); },
    syllablesRead: () => data.blend,
    wordsRead: () => data.ladder,
    sentencesRead: () => data.sentences,
    reset() { data = empty(); save(); },
  };
})();
