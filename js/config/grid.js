/**
 * Handwriting grid configuration
 */
// Grid style: "normal" (easier to trace on a phone) or "notebook" (narrow row for lowercase letters, like in a copybook)
export const GRID_MODE = (() => {
  try {
    if (/grid=notebook/.test(location.hash)) return 'notebook';
    if (/grid=normal/.test(location.hash)) return 'normal';
    return localStorage.getItem('abetka-grid') === 'notebook' ? 'notebook' : 'normal';
  } catch (e) { return 'normal'; }
})();
export const GRID_CONFIG = GRID_MODE === 'notebook'
  ? { width: 360, height: 320, topAscenderY: 48, midLineY: 148, baseLineY: 203, bottomDescenderY: 280, slantAngleDeg: 65 }
  : { width: 360, height: 320, topAscenderY: 55, midLineY: 130, baseLineY: 220, bottomDescenderY: 285, slantAngleDeg: 65 };
