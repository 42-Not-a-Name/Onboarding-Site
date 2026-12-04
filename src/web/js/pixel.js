// Tiny pixel-art engine: sprites are painted into a pixel buffer at their native resolution,
// turned into PNG data URLs once (cached) and placed in the SVG scenes as <image> elements that
// the browser scales with nearest-neighbour sampling. Every scene uses one pixel size, so
// characters, furniture and rooms always share the same pixel grid.

const HEX = /^#([0-9a-f]{6})$/i;
export const isHex = v => HEX.test(v || '');

function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const toHex = (r, g, b) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

/** Blend two colours (t = 0 → a, 1 → b). */
export function mix(a, b, t) {
  const x = rgb(a), y = rgb(b);
  return toHex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t);
}
/** Darken (amt < 0) or lighten (amt > 0) with a slight hue shift, as pixel artists do:
 *  shadows lean cool/purple, highlights lean warm. */
export function shade(hex, amt) {
  return amt < 0 ? mix(hex, '#1E1830', -amt) : mix(hex, '#FFF6DC', amt);
}

export class Painter {
  constructor(w, h, pad = 0) {
    this.tx = pad; this.ty = pad;
    w += pad * 2; h += pad * 2;
    this.w = w; this.h = h;
    this.px = new Array(w * h).fill(null);
    this.alpha = new Float32Array(w * h).fill(1);
  }
  set(x, y, c, a = 1) { return this._raw(Math.round(x) + this.tx, Math.round(y) + this.ty, c, a); }
  _raw(x, y, c, a = 1) {
    if (!c || x < 0 || y < 0 || x >= this.w || y >= this.h) return this;
    const i = y * this.w + x;
    this.px[i] = c; this.alpha[i] = a;
    return this;
  }
  get(x, y) { x += this.tx; y += this.ty; return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.px[y * this.w + x]; }
  clear(x, y) { x += this.tx; y += this.ty; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = null; return this; }
  rect(x, y, w, h, c, a = 1) {
    if (!c) return this;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c, a);
    return this;
  }
  hl(x, y, w, c) { return this.rect(x, y, w, 1, c); }
  vl(x, y, h, c) { return this.rect(x, y, 1, h, c); }
  frame(x, y, w, h, c) { this.hl(x, y, w, c); this.hl(x, y + h - 1, w, c); this.vl(x, y, h, c); this.vl(x + w - 1, y, h, c); return this; }
  /** Filled block lit from the top-left: light top row/left column, dark bottom row/right column. */
  block(x, y, w, h, c, { hi = shade(c, .28), lo = shade(c, -.28), edge = true } = {}) {
    this.rect(x, y, w, h, c);
    if (edge) { this.hl(x, y, w, hi); this.vl(x, y, h, hi); this.hl(x, y + h - 1, w, lo); this.vl(x + w - 1, y + 1, h - 1, lo); }
    return this;
  }
  line(x0, y0, x1, y1, c) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (;;) {
      this.set(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
    return this;
  }
  ellipse(cx, cy, rx, ry, c, a = 1) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const nx = (x + .5 - cx) / rx, ny = (y + .5 - cy) / ry;
      if (nx * nx + ny * ny <= 1) this.set(x, y, c, a);
    }
    return this;
  }
  /** Paint a hand-drawn bitmap. `rows` are strings; each character is looked up in `map`
   *  ('.' or ' ' or a missing key = transparent). */
  stamp(rows, map, x = 0, y = 0, { flip = false } = {}) {
    rows.forEach((row, j) => {
      const r = flip ? [...row].reverse().join('') : row;
      [...r].forEach((ch, i) => { const c = map[ch]; if (c) this.set(x + i, y + j, c); });
    });
    return this;
  }
  /** Composite another painter on top. */
  draw(p, x = 0, y = 0) {
    for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) {
      const k = j * p.w + i; if (p.px[k]) this.set(x + i - p.tx, y + j - p.ty, p.px[k], p.alpha[k]);
    }
    return this;
  }
  /** Add a 1px outline around everything painted (the classic sprite outline). */
  outline(c, { inner = null } = {}) {
    const add = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.px[y * this.w + x] && this.alpha[y * this.w + x] === 1) continue;
      if (this.px[y * this.w + x]) continue;
      const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= this.w || yy >= this.h) return false;
        const k = yy * this.w + xx; return this.px[k] && this.alpha[k] === 1;
      });
      if (n) add.push([x, y]);
    }
    add.forEach(([x, y]) => this._raw(x, y, c));
    if (inner) { /* reserved for selective outlines */ }
    return this;
  }
  /** Checkerboard dither of colour c over a rectangle (used for soft light and wear). */
  dither(x, y, w, h, c, phase = 0) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((i + j + phase) % 2 === 0) this.set(x + i, y + j, c);
    return this;
  }
  toURL() {
    const cv = document.createElement('canvas');
    cv.width = this.w; cv.height = this.h;
    const g = cv.getContext('2d');
    const img = g.createImageData(this.w, this.h);
    for (let i = 0; i < this.px.length; i++) {
      const c = this.px[i]; if (!c) continue;
      const [r, gg, b] = rgb(c);
      img.data[i * 4] = r; img.data[i * 4 + 1] = gg; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = Math.round(this.alpha[i] * 255);
    }
    g.putImageData(img, 0, 0);
    return cv.toDataURL('image/png');
  }
}

// ---------------------------------------------------------------- caching + SVG placement
const CACHE = new Map();
/** Build (once) a sprite: `paint(p)` draws into a Painter of w×h. ox/oy is the anchor (e.g. the feet). */
export function sprite(key, w, h, paint, { ox = Math.floor(w / 2), oy = h, pad = 1 } = {}) {
  let s = CACHE.get(key);
  if (!s) {
    const p = new Painter(w, h, pad); // 1px margin so outlines never get clipped
    paint(p);
    s = { url: p.toURL(), w: w + pad * 2, h: h + pad * 2, ox: ox + pad, oy: oy + pad };
    CACHE.set(key, s);
    if (CACHE.size > 900) CACHE.delete(CACHE.keys().next().value);
  }
  return s;
}

/** Place a sprite in an SVG so its anchor lands on (x, y); `k` = SVG units per pixel. */
export function place(s, x, y, k, attrs = '') {
  return `<image class="px" href="${s.url}" x="${(x - s.ox * k).toFixed(2)}" y="${(y - s.oy * k).toFixed(2)}" width="${(s.w * k).toFixed(2)}" height="${(s.h * k).toFixed(2)}" preserveAspectRatio="none" image-rendering="pixelated" ${attrs}/>`;
}

// ---------------------------------------------------------------- 5-row pixel font + tiny icons for badges
const GLYPHS = {
  0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'],
  3: ['111', '001', '011', '001', '111'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'], 8: ['111', '101', '111', '101', '111'],
  9: ['111', '101', '111', '001', '111'], '!': ['1', '1', '1', '0', '1'], '?': ['111', '001', '011', '000', '010'],
  '+': ['000', '010', '111', '010', '000'], '-': ['000', '000', '111', '000', '000'], '✓': ['00001', '00010', '10100', '01000', '00000'],
  cup: ['11110', '10011', '10011', '11110', '01100'], pad: ['0111110', '1101011', '1000001', '1101011', '0111110'],
  case: ['00100', '11111', '10101', '11111', '11111'],
};
const glyphsOf = str => (GLYPHS[str] ? [str] : [...String(str)]).filter(ch => GLYPHS[ch]);
export function text(p, str, x, y, c) {
  let cx = x;
  for (const ch of glyphsOf(str)) {
    const g = GLYPHS[ch];
    g.forEach((row, j) => [...row].forEach((v, i) => { if (v === '1') p.set(cx + i, y + j, c); }));
    cx += g[0].length + 1;
  }
  return p;
}
export const textWidth = str => glyphsOf(str).reduce((w, ch) => w + GLYPHS[ch][0].length + 1, 0) - 1;

/** A pixel speech-bubble badge (counts, "!", "?", ticks, tiny icons) – anchored at its tail tip. */
export function badge(label, bg = '#F5C76B', fg = '#0E3A2F') {
  const tw = Math.max(1, textWidth(label)), w = Math.max(11, tw + 6), h = 11;
  return sprite(`badge:${label}:${bg}:${fg}`, w + 2, h + 4, p => {
    p.rect(2, 1, w - 2, h, bg); p.rect(1, 2, w, h - 2, bg);
    p.hl(2, 1, w - 2, shade(bg, .35)); p.hl(2, h, w - 2, shade(bg, -.25));
    const cx = Math.floor((w + 2) / 2);
    p.set(cx - 1, h + 1, bg); p.set(cx, h + 1, bg); p.set(cx, h + 2, bg);
    text(p, label, Math.floor((w + 2 - tw) / 2), 4, fg);
    p.outline('#1B2A26');
  }, { ox: Math.floor((w + 2) / 2), oy: h + 4 });
}

/** Deterministic pseudo-random generator for scatter details. */
export function rng(seed) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
