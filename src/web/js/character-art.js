// The player's character, drawn as pixel art (see pixel-people.js). Feet at (0,0), 2 SVG units per pixel.
import { personSvg, playerLook, FIG_K } from './pixel-people.js';
import { sprite, place } from './pixel.js';

const ring = () => sprite('player-ring', 26, 8, p => {
  for (let a = 0; a < 64; a++) { const t = a / 64 * Math.PI * 2; p.set(Math.round(13 + Math.cos(t) * 12), Math.round(4 + Math.sin(t) * 3.4), '#78FAAE'); }
}, { ox: 13, oy: 4 });

export function characterFigure(catalog, appearance, { player = false, mood } = {}) {
  return `${player ? place(ring(), 0, 0, FIG_K) : ''}<g class="a-body">${personSvg(playerLook(catalog, appearance), mood)}</g>`;
}

// a small pixel floor tile for the character to stand on
const platform = () => sprite('char-platform', 30, 9, p => {
  p.rect(2, 1, 26, 5, '#D9E6DF'); p.rect(1, 2, 28, 3, '#D9E6DF'); p.hl(3, 1, 24, '#EEF5F1');
  p.rect(1, 5, 28, 2, '#9DB8AD'); p.rect(2, 7, 26, 1, '#7F9C92');
  p.outline('#5C7D74');
}, { ox: 15, oy: 4 });

export function characterPortrait(catalog, appearance, className = '') {
  const classes = className.replace(/[^\w -]/g, '');
  return `<svg class="${classes}" viewBox="-30 -82 60 88" aria-hidden="true" focusable="false">${place(platform(), 0, 0, FIG_K)}${characterFigure(catalog, appearance)}</svg>`;
}
