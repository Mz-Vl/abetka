/**
 * 1. КОНФІГУРАЦІЯ СІТКИ ТА ПОРЯДОК ВИВЧЕННЯ (1 КЛАС НУШ: ГРИБЧУК, ТКАЧУК)
 */
// Вигляд сітки: «звичайна» (зручніше обводити на телефоні) або «як у зошиті» (вузький рядок для маленьких літер)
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
