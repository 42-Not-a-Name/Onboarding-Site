// Office catalogue helpers + pixel-art previews for every furniture item.
import { sprite, place } from './pixel.js';
import { deskSprite, monitorSprite, computerSprite, chairSprite, lampSprite, plantSprite, shelvesSprite, decorSprite, sofaSprite,
  paintFloor, paintWall } from './pixel-office.js';

let svgId = 0;
export const officeSvgId = () => `office-art-${++svgId}`;

export function officeEquipment(catalog, equipped) {
  const items = new Map((catalog?.items || []).map(item => [item.id, item]));
  return Object.fromEntries(Object.entries(catalog?.defaults || {}).map(([slot, starter]) => {
    const selected = items.get(equipped?.[slot]);
    return [slot, selected?.slot === slot ? selected : items.get(starter)];
  }));
}

const SPRITE = { desk: deskSprite, monitor: monitorSprite, computer: computerSprite, chair: chairSprite, lighting: lampSprite,
  plants: plantSprite, shelves: shelvesSprite, decor: decorSprite, sofa: sofaSprite };

/** The sprite that represents an item on its own (floors and walls become swatches). */
export function itemSprite(item) {
  if (item.slot === 'floor') return sprite(`swatch-floor:${item.id}:${item.palette}`, 64, 34, p => { paintFloor(p, 0, 0, 64, 30, item); p.rect(0, 30, 64, 4, '#6B5A4A'); p.outline('#2B2630'); }, { ox: 32, oy: 34 });
  if (item.slot === 'walls') return sprite(`swatch-wall:${item.id}:${item.palette}`, 64, 46, p => { paintWall(p, 0, 0, 64, 40, item); p.rect(0, 40, 64, 6, '#CDA97E'); p.hl(0, 40, 64, '#B88F63'); p.outline('#2B2630'); }, { ox: 32, oy: 46 });
  return SPRITE[item.slot]?.(item);
}

/** A framed pixel preview of one item (used in the furniture shop and the company inventory). */
export function pixelItemSvg(s) {
  if (!s) return '';
  const pad = 3, W = s.w + pad * 2, H = s.h + pad * 2;
  return `<svg class="office-item-svg pixel-item" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${place(s, s.ox + pad, s.oy + pad, 1)}</svg>`;
}
export function officeItemSvg(item) { return pixelItemSvg(itemSprite(item)); }
