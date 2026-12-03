/**
 * Знімок «геометрії» абетки, незалежний від інтерфейсу.
 * Ця функція виконується і в браузері (на старому index.html), і в Node (на нових модулях),
 * тому вона не має залежностей і отримує все потрібне через аргумент.
 * Озвучення й тексти підказок для дітей сюди свідомо не входять: їх ми змінюємо.
 */
export function snapshotAbetka({ ALPHABET_DATA, WORD_BANK, buildWordItems, mergeContinuousStrokes }) {
  const letters = {};
  Object.keys(ALPHABET_DATA).forEach((ch) => {
    const d = ALPHABET_DATA[ch];
    const caseSnap = (c) => ({
      print: c.printStrokes.map((s) => s.points),
      script: c.scriptStrokes.map((s) => ({ label: s.label, hint: s.hint, helper: !!s.isCollapseHelper, points: s.points })),
    });
    letters[ch] = {
      upper: caseSnap(d.uppercase),
      lower: caseSnap(d.lowercase),
      forms: d.forms.map((f) => ({ id: f.id, paths: f.paths })),
    };
  });
  const words = {};
  WORD_BANK.forEach((w) => {
    const items = buildWordItems(w);
    const merged = mergeContinuousStrokes(items);
    words[w] = {
      items: items.map((it) => ({ kind: it.kind, li: it.li, ch: it.ch, pts: it.pts })),
      strokes: merged.map((m) => ({ kind: m.kind, li: m.li, n: m.pts.length, step: m.stepInLetter || 0, of: m.stepsInLetter || 0, exitTo: m.exitTo || '' })),
    };
  });
  return { letters, words };
}
