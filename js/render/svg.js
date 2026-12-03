import { GRID_CONFIG } from '../config/grid.js';

/**
 * SVG helpers: element creation, copybook grid, interpolation
 */
export const SVG_NS = 'http://www.w3.org/2000/svg';

export function createSvgElement(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, value);
  }
  return el;
}

export function interpolatePoints(ptsA, ptsB, t) {
  const result = [];
  const len = Math.min(ptsA.length, ptsB.length);
  for (let i = 0; i < len; i++) {
    result.push([
      ptsA[i][0] + (ptsB[i][0] - ptsA[i][0]) * t,
      ptsA[i][1] + (ptsB[i][1] - ptsA[i][1]) * t
    ]);
  }
  return result;
}

export function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function renderCalligraphyGrid(svgEl, isMini = false, x0 = 0, width = GRID_CONFIG.width) {
  const gridGroup = createSvgElement('g', { class: 'calligraphy-grid' });
  const cot65 = 1 / Math.tan((GRID_CONFIG.slantAngleDeg * Math.PI) / 180);
  const dx = GRID_CONFIG.height * cot65;

  const step = isMini ? 48 : 38;
  for (let xTop = Math.floor((x0 - 80) / step) * step; xTop <= x0 + width + 200; xTop += step) {
    gridGroup.appendChild(createSvgElement('line', {
      x1: xTop.toFixed(1),
      y1: 0,
      x2: (xTop - dx).toFixed(1),
      y2: GRID_CONFIG.height,
      stroke: '#e2e8f0',
      'stroke-width': isMini ? '1.6' : '1.4'
    }));
  }

  const horizontals = [
    { y: GRID_CONFIG.topAscenderY, color: '#cbd5e1', width: isMini ? 1.8 : 1.5, dash: '6,4' },
    { y: GRID_CONFIG.midLineY, color: '#94a3b8', width: isMini ? 2.4 : 2.0, dash: '' },
    { y: GRID_CONFIG.baseLineY, color: '#64748b', width: isMini ? 2.8 : 2.5, dash: '' },
    { y: GRID_CONFIG.bottomDescenderY, color: '#cbd5e1', width: isMini ? 1.8 : 1.4, dash: '6,4' }
  ];

  horizontals.forEach(line => {
    const attrs = {
      x1: x0, y1: line.y, x2: x0 + width, y2: line.y,
      stroke: line.color, 'stroke-width': line.width
    };
    if (line.dash) attrs['stroke-dasharray'] = line.dash;
    gridGroup.appendChild(createSvgElement('line', attrs));
  });

  svgEl.appendChild(gridGroup);
}


