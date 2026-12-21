/**
 * «Письмо» samples, for tuning the recognizer on real handwriting (stored in this browser only, sent nowhere):
 * when the grown-up turns it on in the settings, every check of «Готово» is kept —
 * { at, kind, text, cells: [{ letter, caseKey }], strokes (sheet units), results: [reason per cell], verdict? } —
 * and the grown-up may say «✅ це правильно» / «❌ справді неправильно» (verdict 'right' | 'wrong'). The file is
 * downloaded by hand from the settings. A letter the grown-up calls right becomes the child's own model of it
 * (own: { "м": [strokes…] }, at most OWN_PER_LETTER each, in letter-canvas units).
 */
export const SAMPLES_MAX = 400;
export const OWN_PER_LETTER = 5;

export const WriteSamples = (() => {
  const KEY = 'abetka-write-samples-v1';
  const empty = () => ({ samples: [], own: {} });
  let data = empty();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (saved && typeof saved === 'object') {
      if (Array.isArray(saved.samples)) data.samples = saved.samples.filter((s) => s && typeof s === 'object').slice(-SAMPLES_MAX);
      if (saved.own && typeof saved.own === 'object') {
        for (const [k, list] of Object.entries(saved.own)) if (Array.isArray(list)) data.own[k] = list.slice(-OWN_PER_LETTER);
      }
    }
  } catch (e) { /* ignore */ }
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {
      // full: keep the newer half
      data.samples = data.samples.slice(-Math.floor(data.samples.length / 2));
      try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e2) { /* private mode */ }
    }
  };
  const round = (strokes) => strokes.map((s) => s.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]));
  return {
    /** Keeps a check; returns its id (for the verdict). */
    add({ kind, text, cells, strokes, results }) {
      const id = Math.max(Date.now(), (data.samples.at(-1)?.at || 0) + 1);
      data.samples.push({ at: id, kind, text, cells, strokes: round(strokes), results });
      if (data.samples.length > SAMPLES_MAX) data.samples = data.samples.slice(-SAMPLES_MAX);
      save();
      return id;
    },
    verdict(id, verdict) {
      const s = data.samples.find((x) => x.at === id);
      if (!s) return;
      s.verdict = verdict;
      save();
    },
    /** The child's own model of a letter as it is written («м» or «М»): strokes in letter-canvas units. */
    addOwn(key, strokes) {
      const list = (data.own[key] ||= []);
      list.push(round(strokes));
      if (list.length > OWN_PER_LETTER) list.shift();
      save();
    },
    own: () => JSON.parse(JSON.stringify(data.own)),
    count: () => data.samples.length,
    /** The file for the grown-up to download. */
    file: () => JSON.stringify({ app: 'abetka', kind: 'write-samples', version: 1, ...data }),
    reset() { data = empty(); save(); },
  };
})();
