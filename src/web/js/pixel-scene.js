// Composes pixel sprites into an SVG scene: everything is sorted by the y of its floor contact
// (wall pieces first), so people walk behind desks and in front of chairs correctly.
import { place, badge } from './pixel.js';

/** items: { s (sprite) | svg (pre-rendered, already in SVG units), x, y (anchor, in pixels), z?, wrap?(svg) } */
export function compose(items, K) {
  return items.filter(Boolean).map((it, i) => ({ ...it, i }))
    .sort((a, b) => (a.z ?? a.y) - (b.z ?? b.y) || a.i - b.i)
    .map(it => {
      const inner = it.svg ?? place(it.s, it.x * K, it.y * K, K);
      return it.wrap ? it.wrap(inner) : inner;
    }).join('');
}
/** A bobbing pixel badge whose tail tip sits at (x, y) pixels. */
export function pxBadge(label, x, y, K, bg = '#F5C76B', fg = '#0E3A2F') {
  return `<g class="bob">${place(badge(label, bg, fg), x * K, y * K, K)}</g>`;
}
