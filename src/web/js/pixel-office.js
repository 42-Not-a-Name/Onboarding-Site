// Pixel-art furniture and rooms (front-facing 3/4 view, light from the top-left, one dark outline).
// Every catalog item in every style has a sprite; colours come from the item's palette, so the
// shop, the office, the company areas and the previews all show exactly the same object.
import { sprite, shade, mix, isHex, rng, text } from './pixel.js';

export const ROOM_K = 3; // SVG units per pixel in the office, common space and company areas
const OL = '#2B2630';
const pal = (item, f) => f.map((v, i) => isHex(item?.palette?.[i]) ? item.palette[i] : v);
const keyOf = (name, item, extra = '') => `${name}:${item?.id || ''}:${item?.style || ''}:${(item?.palette || []).join(',')}:${extra}`;

/** Soft floor shadow drawn into a sprite (kept outline-free by painting after the outline). */
function floorShadow(p, cx, cy, rx, ry = 2.5) { p.ellipse(cx, cy, rx, ry, '#1B2B28', .22); }

// ---------------------------------------------------------------- walls and floors (texture fillers)
export function paintWall(p, x, y, w, h, walls) {
  const [a, b, trim, cornice] = pal(walls, ['#EFE6D2', '#F8F1E2', '#2C9A73', '#1F7A5A']);
  const style = walls?.style || 'plaster';
  if (style === 'panel') {
    p.rect(x, y, w, h, a);
    for (let i = x; i < x + w; i += 10) { p.vl(i, y, h, shade(a, -.25)); p.vl(i + 1, y, h, shade(a, .12)); p.rect(i + 3, y + 6, 5, h - 14, b); p.hl(i + 3, y + 6, 5, shade(b, .15)); }
    p.rect(x, y + h - 6, w, 6, trim); p.hl(x, y + h - 6, w, shade(trim, .25));
  } else if (style === 'sage') {
    p.rect(x, y, w, h, b);
    const r = rng('sage' + w);
    for (let n = 0; n < w * h / 60; n++) p.set(x + Math.floor(r() * w), y + Math.floor(r() * h * .55), shade(b, -.06));
    p.rect(x, y + Math.round(h * .58), w, h - Math.round(h * .58), a);
    for (let i = x + 2; i < x + w; i += 6) p.vl(i, y + Math.round(h * .58) + 3, h - Math.round(h * .58) - 8, shade(a, -.14));
    p.hl(x, y + Math.round(h * .58), w, trim); p.hl(x, y + Math.round(h * .58) + 1, w, shade(trim, -.2));
    p.rect(x, y + h - 4, w, 4, cornice);
  } else {
    p.rect(x, y, w, h, b);
    const r = rng('plaster' + w);
    for (let n = 0; n < w * h / 45; n++) p.set(x + Math.floor(r() * w), y + Math.floor(r() * h), shade(b, -.05));
    p.rect(x, y + h - 5, w, 5, trim); p.hl(x, y + h - 5, w, shade(trim, .25)); p.hl(x, y + h - 1, w, shade(trim, -.25));
  }
  p.rect(x, y, w, 3, cornice); p.hl(x, y + 3, w, shade(cornice, -.25));
}

export function paintFloor(p, x, y, w, h, floor) {
  const [base, seam, sh, detail] = pal(floor, ['#CDA97E', '#B88F63', '#BFA078', '#E6C795']);
  const style = floor?.style || 'plank';
  p.rect(x, y, w, h, base);
  if (style === 'terrazzo') {
    for (let j = y; j < y + h; j += 16) p.hl(x, j, w, seam);
    for (let i = x; i < x + w; i += 16) p.vl(i, y, h, seam);
    const r = rng('terrazzo' + w + h);
    for (let n = 0; n < w * h / 26; n++) { const c = [sh, detail, shade(base, -.12), shade(base, .2)][n % 4]; p.set(x + Math.floor(r() * w), y + Math.floor(r() * h), c); }
  } else if (style === 'parquet') {
    for (let j = 0; j < h; j += 8) for (let i = 0; i < w; i += 8) {
      const vert = ((i + j) / 8) % 2 === 0;
      for (let k = 0; k < 8; k += 4) {
        if (vert) { p.rect(x + i + k, y + j, 4, 8, k ? sh : base); p.vl(x + i + k, y + j, 8, seam); }
        else { p.rect(x + i, y + j + k, 8, 4, k ? detail : sh); p.hl(x + i, y + j + k, 8, seam); }
      }
    }
  } else {
    for (let j = 0, row = 0; j < h; j += 6, row++) {
      p.hl(x, y + j, w, seam);
      const off = (row * 23) % 40;
      for (let i = -off; i < w; i += 40) if (i > 0) p.vl(x + i, y + j, 6, seam);
      const r = rng('plank' + row);
      for (let n = 0; n < w / 9; n++) p.set(x + Math.floor(r() * w), y + j + 2 + Math.floor(r() * 3), n % 3 ? sh : detail);
    }
  }
}

/** A diorama room: back wall, side wall caps and a floor slab with a visible front edge. */
export function roomSprite(key, W, H, { walls, floor, wallH = 78, floorFill = null }) {
  return sprite('room:' + key + JSON.stringify([walls?.palette, walls?.style, floor?.palette, floor?.style, W, H, wallH]), W, H, p => {
    const top = 8, side = 9, front = H - 10;
    paintWall(p, side, top, W - side * 2, wallH, walls);
    if (floorFill) floorFill(p, side, top + wallH, W - side * 2, front - top - wallH);
    else paintFloor(p, side, top + wallH, W - side * 2, front - top - wallH, floor);
    // light falling in from the left, shade toward the right wall
    for (let j = top + wallH; j < front; j++) p.set(side, j, shade(p.get(side + 1, j) || '#CCCCCC', -.18));
    const cap = '#3F5A52', capHi = '#6E8C80';
    p.rect(0, top - 6, W, 6, cap); p.hl(0, top - 6, W, capHi);
    p.rect(0, top - 6, side, front - top + 6, cap); p.vl(1, top - 6, front - top + 6, capHi);
    p.rect(W - side, top - 6, side, front - top + 6, cap); p.vl(W - 2, top - 6, front - top + 6, shade(cap, -.2));
    // floor slab edge
    const slab = floor ? pal(floor, ['#CDA97E', '#B88F63'])[1] : '#9FA9A3';
    p.rect(side, front, W - side * 2, 6, shade(slab, -.35)); p.hl(side, front, W - side * 2, shade(slab, -.15));
    p.rect(0, front - 0, side, 6, shade(cap, -.25)); p.rect(W - side, front, side, 6, shade(cap, -.35));
    p.hl(0, front + 6, W, shade(cap, -.5));
  }, { ox: 0, oy: 0, pad: 0 });
}

// ---------------------------------------------------------------- desks
export function deskSprite(item, w = 84) {
  const [top, face, side, detail] = pal(item, ['#F6E7CF', '#D9C3A0', '#C4A97F', '#897756']);
  const style = item?.style || 'basic';
  const tall = style === 'standing' ? 8 : 0;
  const H = 34 + tall;
  return sprite(keyOf('desk', item, w), w + 2, H + 3, p => {
    const ty = 1, depth = 9, lip = 3, legTop = ty + depth + lip;
    const legH = H - legTop;
    if (style === 'standing') {
      for (const x of [6, w - 10]) { p.block(x, legTop, 4, legH - 2, side); p.rect(x - 3, H - 3, 10, 2, detail); }
      p.block(10, legTop + 10, w - 18, 3, face);
      p.rect(w - 14, legTop + 2, 6, 3, detail); p.set(w - 13, legTop + 3, '#9BE7C0');
    } else if (style === 'executive') {
      p.block(1, legTop, 24, legH, face); p.block(w - 25, legTop, 24, legH, face);
      p.block(25, legTop, w - 50, legH - 10, shade(face, -.15));
      for (const x of [1, w - 25]) for (let k = 0; k < 3; k++) { p.frame(x + 3, legTop + 3 + k * 7, 18, 6, side); p.hl(x + 9, legTop + 5 + k * 7, 6, detail); }
      p.hl(1, H - 2, w, shade(face, -.4));
    } else {
      for (const x of [3, w - 7]) p.block(x, legTop, 4, legH, side);
      p.block(8, legTop, w - 16, 9, face); p.hl(w / 2 - 6, legTop + 4, 12, detail);
    }
    p.block(0, ty, w, depth, top, { hi: shade(top, .2), lo: shade(top, -.08) });
    if (style === 'executive') { p.rect(8, ty + 2, w - 16, depth - 4, mix(top, detail, .35)); p.hl(8, ty + 2, w - 16, detail); }
    p.block(0, ty + depth, w, lip, face, { hi: shade(face, .1), lo: shade(face, -.3) });
    p.outline(OL);
    floorShadow(p, w / 2 + 1, H + 1, w / 2 - 2, 1.6);
  }, { ox: Math.floor(w / 2) + 1, oy: H + 1 });
}
/** Where things sit on a desk sprite: y offset (from the floor contact) of the desk top. */
export const deskTopY = item => (item?.style === 'standing' ? 40 : 32);

// ---------------------------------------------------------------- monitors and computers
function screenUI(p, x, y, w, h, screen, txt) {
  p.rect(x, y, w, h, screen);
  p.hl(x, y, w, shade(screen, .25));
  p.hl(x + 2, y + 2, Math.min(w - 4, 8), txt); p.hl(x + 2, y + 4, Math.max(3, w - 9), shade(screen, -.3));
  p.hl(x + 2, y + 6, Math.max(3, Math.floor(w * .6)), shade(screen, -.3));
  if (h > 9) { p.rect(x + w - 7, y + h - 6, 4, 3, txt); p.hl(x + 2, y + 8, Math.max(2, Math.floor(w * .4)), shade(screen, -.3)); }
  p.set(x + 1, y + 1, '#FFFFFF');
}
export function monitorSprite(item) {
  const [frame, metal, screen, txt] = pal(item, ['#304941', '#869D94', '#7DDC9E', '#EDF2DD']);
  const style = item?.style || 'single';
  const W = style === 'dual' ? 54 : style === 'curved' ? 58 : 36, H = style === 'curved' ? 26 : 30;
  return sprite(keyOf('monitor', item), W, H, p => {
    const panel = (x, y, w, h) => { p.rect(x, y, w, h, frame); p.hl(x, y, w, shade(frame, .3)); screenUI(p, x + 2, y + 2, w - 4, h - 5, screen, txt); p.hl(x, y + h - 2, w, shade(frame, -.2)); };
    if (style === 'dual') {
      panel(1, 3, 25, 19); panel(28, 3, 25, 19);
      for (const x of [12, 39]) { p.rect(x, 22, 3, 5, metal); p.rect(x - 4, 27, 11, 2, metal); }
    } else if (style === 'curved') {
      p.rect(3, 2, W - 6, 17, frame); p.rect(1, 4, W - 2, 13, frame);
      p.hl(3, 2, W - 6, shade(frame, .3));
      screenUI(p, 4, 4, W - 8, 12, screen, txt);
      p.rect(2, 5, 1, 10, shade(screen, -.2)); p.rect(W - 3, 5, 1, 10, shade(screen, -.2));
      p.rect(W / 2 - 2, 19, 4, 4, metal); p.rect(W / 2 - 9, 23, 18, 2, metal);
    } else {
      panel(1, 1, 34, 22);
      p.rect(16, 23, 4, 4, metal); p.rect(10, 27, 16, 2, metal); p.hl(10, 27, 16, shade(metal, .3));
    }
    p.outline(OL);
  }, { ox: Math.floor(W / 2), oy: H });
}
export function computerSprite(item) {
  const [top, face, side, detail] = pal(item, ['#C1CCC9', '#829592', '#566A68', '#4B9D81']);
  const style = item?.style || 'compact';
  if (style === 'compact') {
    return sprite(keyOf('pc', item), 18, 10, p => {
      p.block(1, 1, 16, 7, face); p.hl(1, 1, 16, top); p.hl(3, 4, 6, side); p.set(13, 4, detail); p.set(14, 4, '#B9E3D0');
      p.outline(OL);
    }, { ox: 9, oy: 9 });
  }
  const glass = style === 'glass';
  return sprite(keyOf('pc', item), 18, 34, p => {
    p.block(1, 1, 16, 30, glass ? side : face);
    p.hl(1, 1, 16, top);
    if (glass) {
      p.rect(3, 4, 12, 24, '#1E2433'); p.frame(3, 4, 12, 24, detail);
      for (const cy of [10, 20]) { p.ellipse(9, cy, 4, 4, shade(detail, -.3)); p.ellipse(9, cy, 2, 2, detail); p.set(9, cy, '#FFFFFF'); }
      p.hl(4, 27, 10, '#E8CBF7');
    } else {
      for (let y = 5; y < 15; y += 3) p.hl(4, y, 10, side);
      p.rect(4, 20, 10, 6, side); p.set(13, 28, detail); p.set(11, 28, '#B9E3D0');
    }
    p.outline(OL);
    floorShadow(p, 9, 32, 8, 1.5);
  }, { ox: 9, oy: 32 });
}

// ---------------------------------------------------------------- chairs (seen from behind, in front of the desk)
export function chairSprite(item) {
  const [top, face, side, detail] = pal(item, ['#5B9079', '#3B6356', '#2B5147', '#A9D1BF']);
  const style = item?.style || 'stool';
  if (style === 'stool') {
    return sprite(keyOf('chair', item), 22, 22, p => {
      p.ellipse(11, 6, 9, 4, top); p.hl(5, 4, 12, detail); p.rect(3, 6, 16, 3, face); p.hl(3, 8, 16, side);
      for (const x of [5, 16]) p.vl(x, 9, 10, side); p.vl(10, 9, 11, side); p.hl(6, 15, 11, side);
      p.outline(OL); floorShadow(p, 11, 20, 9, 1.6);
    }, { ox: 11, oy: 20 });
  }
  const exec = style === 'executive';
  const H = exec ? 44 : 38;
  return sprite(keyOf('chair', item), 28, H + 2, p => {
    const bh = exec ? 26 : 21;
    p.rect(4, 1, 20, bh, face); p.rect(3, 3, 22, bh - 4, face);
    if (exec) {
      p.hl(4, 1, 20, shade(face, .25));
      for (let y = 6; y < bh; y += 6) for (let x = 7; x < 23; x += 5) { p.set(x, y, side); p.set(x + 1, y + 1, detail); }
      p.vl(3, 3, bh - 4, shade(face, .2)); p.vl(24, 3, bh - 4, side);
    } else {
      for (let y = 4; y < bh - 1; y += 2) for (let x = 5; x < 23; x += 2) p.set(x + (y % 4 ? 1 : 0), y, detail);
      p.frame(3, 2, 22, bh - 1, side);
    }
    p.rect(12, bh + 1, 4, 3, side);
    p.ellipse(14, bh + 6, 12, 3.4, top); p.hl(5, bh + 4, 18, shade(top, .25));
    p.rect(3, bh + 6, 22, 2, side);
    if (exec) { p.rect(0, bh - 2, 4, 7, side); p.rect(24, bh - 2, 4, 7, side); }
    p.rect(13, bh + 8, 2, H - bh - 10, '#4A4F55');
    p.hl(5, H - 2, 18, '#4A4F55'); p.set(5, H - 1, '#22252A'); p.set(22, H - 1, '#22252A'); p.set(14, H - 1, '#22252A');
    p.outline(OL); floorShadow(p, 14, H, 11, 1.6);
  }, { ox: 14, oy: H });
}

// ---------------------------------------------------------------- lighting
export function lampSprite(item) {
  const [shadeC, edge, stem, light] = pal(item, ['#CCC7A9', '#8F8B77', '#535E50', '#FFF1BD']);
  const style = item?.style || 'floor';
  if (style === 'task') {
    return sprite(keyOf('lamp', item), 22, 22, p => {
      p.rect(2, 18, 10, 3, stem); p.line(6, 18, 6, 10, edge); p.line(6, 10, 14, 4, edge); p.line(7, 10, 15, 4, edge);
      p.rect(12, 2, 9, 5, shadeC); p.hl(12, 2, 9, shade(shadeC, .3)); p.hl(13, 7, 7, light);
      p.outline(OL);
    }, { ox: 7, oy: 21 });
  }
  const arc = style === 'arc';
  return sprite(keyOf('lamp', item), arc ? 40 : 22, 64, p => {
    if (arc) {
      p.rect(28, 60, 11, 3, stem); p.vl(33, 26, 34, edge); p.vl(34, 26, 34, shade(edge, -.2));
      for (let a = 0; a <= 12; a++) { const x = 33 - a * 1.6, y = 26 - Math.sin(a / 12 * Math.PI) * 14 + a * .3; p.set(Math.round(x), Math.round(y), edge); p.set(Math.round(x), Math.round(y) + 1, shade(edge, -.2)); }
      p.ellipse(9, 30, 8, 5, shadeC); p.rect(1, 30, 17, 3, shadeC); p.hl(2, 33, 15, light); p.hl(3, 27, 9, shade(shadeC, .3));
    } else {
      p.rect(5, 60, 12, 3, stem); p.vl(10, 16, 44, edge); p.vl(11, 16, 44, shade(edge, -.2));
      p.rect(4, 2, 14, 13, shadeC); p.rect(2, 8, 18, 7, shadeC); p.hl(4, 2, 14, shade(shadeC, .3)); p.vl(4, 3, 10, shade(shadeC, .2));
      p.hl(3, 15, 16, light);
    }
    p.outline(OL);
    floorShadow(p, arc ? 33 : 11, 63, 7, 1.4);
  }, { ox: arc ? 33 : 11, oy: 63 });
}

// ---------------------------------------------------------------- plants
export function plantSprite(item, size = 1) {
  const [pot, potSide, leaf, vein] = pal(item, ['#D18662', '#9B5948', '#3C8B66', '#7DB47F']);
  const style = item?.style || 'fern';
  const W = 30, H = style === 'fern' ? 34 : 50;
  return sprite(keyOf('plant', item, size), W, H, p => {
    const py = H - 12;
    p.rect(8, py, 14, 10, pot); p.rect(7, py, 16, 3, shade(pot, .1)); p.hl(7, py, 16, shade(pot, .35));
    p.vl(20, py + 3, 7, potSide); p.vl(21, py + 3, 7, potSide); p.hl(9, py + 9, 12, potSide);
    p.hl(9, py + 1, 12, '#5A4238');
    const r = rng(style + (item?.id || ''));
    if (style === 'fern') {
      for (const [ang, len] of [[-2.4, 13], [-2.0, 15], [-1.57, 16], [-1.15, 15], [-.75, 13], [-2.8, 9], [-.35, 9]]) {
        for (let i = 2; i < len; i++) { const x = 15 + Math.cos(ang) * i, y = py + Math.sin(ang) * i + i * i * .03; p.set(x, y, i > len - 4 ? vein : leaf); if (i % 2) p.set(x + 1, y + 1, shade(leaf, -.15)); }
      }
    } else if (style === 'ficus') {
      p.vl(15, py - 20, 20, '#6B4E3A'); p.line(15, py - 12, 9, py - 22, '#6B4E3A'); p.line(15, py - 15, 21, py - 26, '#6B4E3A');
      for (let n = 0; n < 46; n++) { const x = 6 + r() * 18, y = py - 38 + r() * 26; p.rect(Math.round(x), Math.round(y), 2, 2, n % 3 ? leaf : vein); }
    } else {
      p.vl(15, py - 14, 14, shade(leaf, -.2));
      for (const [cx, cy, rx, ry] of [[9, py - 18, 7, 5], [21, py - 22, 7, 5], [14, py - 30, 7, 6], [7, py - 30, 5, 4], [23, py - 33, 5, 4]]) {
        p.ellipse(cx, cy, rx, ry, leaf); p.line(cx - rx + 2, cy, cx + rx - 2, cy, vein);
        p.clear(cx + 1, cy + ry - 1); p.clear(cx - 3, cy + ry - 1);
      }
    }
    p.outline(OL);
    floorShadow(p, 15, H - 1, 9, 1.5);
  }, { ox: 15, oy: H - 1 });
}

// ---------------------------------------------------------------- shelves
export function shelvesSprite(item) {
  const [top, face, side, trim] = pal(item, ['#A8764D', '#855937', '#A3744D', '#6F4A33']);
  const style = item?.style || 'basic';
  const W = 38, H = style === 'cabinet' ? 70 : style === 'open' ? 62 : 66;
  return sprite(keyOf('shelves', item), W, H + 2, p => {
    const books = ['#E7A995', '#E3C47B', '#96BDD0', '#9EC3A4', '#B6A2D8', '#C9856D', '#92B0BB', '#DDC699', '#78FAAE', '#0E3A2F'];
    const r = rng(item?.id || 'shelf');
    if (style === 'open') {
      for (const x of [1, W - 4]) p.block(x, 1, 3, H - 1, face);
      for (const y of [4, 22, 40, H - 5]) { p.block(1, y, W - 2, 3, top); }
      for (const y of [7, 25, 43]) { let x = 5; while (x < W - 7) { const w = 2 + Math.floor(r() * 2), h = 9 + Math.floor(r() * 5); if (r() < .2) { p.rect(x, y + 15 - 8, 6, 8, trim); x += 8; continue; } p.rect(x, y + 15 - h, w, h, books[Math.floor(r() * books.length)]); p.vl(x + w - 1, y + 15 - h, h, shade(p.get(x, y + 14) || '#888888', -.25)); x += w + (r() < .25 ? 2 : 0); } }
    } else {
      p.block(0, 0, W, H, face, { hi: shade(face, .2), lo: shade(face, -.3) });
      p.rect(3, 3, W - 6, H - 6, shade(face, -.35));
      const shelvesY = style === 'cabinet' ? [3, 23, 43] : [3, 24, 45];
      for (const y of shelvesY.slice(1)) p.block(3, y, W - 6, 2, top);
      for (const y0 of shelvesY) {
        let x = 4; const base = y0 + (style === 'cabinet' ? 19 : 20);
        while (x < W - 6) { const w = 2 + Math.floor(r() * 2), h = 10 + Math.floor(r() * 6); if (r() < .15) { p.rect(x, base - 6, 7, 6, trim); p.hl(x, base - 6, 7, shade(trim, .3)); x += 8; continue; } const c = books[Math.floor(r() * books.length)]; p.rect(x, base - h, w, h, c); p.hl(x, base - h, w, shade(c, .25)); p.hl(x, base - h + 3, w, shade(c, -.25)); x += w; }
      }
      p.rect(3, H - 6, W - 6, 3, shade(face, -.1));
      if (style === 'cabinet') {
        for (let y = 3; y < H - 6; y++) for (let x = 3; x < W - 3; x++) { const c = p.get(x, y); if (c) p.set(x, y, mix(c, '#BFE7EC', .35)); }
        p.vl(W / 2, 3, H - 9, trim); p.frame(3, 3, W - 6, H - 9, trim);
        p.line(6, 8, 12, 2, '#FFFFFF'); p.line(W - 14, 30, W - 8, 24, '#FFFFFF');
        p.rect(W / 2 - 3, H / 2, 2, 6, '#E7C77F'); p.rect(W / 2 + 2, H / 2, 2, 6, '#E7C77F');
      }
    }
    p.outline(OL);
    floorShadow(p, W / 2, H + 1, W / 2 - 1, 1.5);
  }, { ox: W / 2, oy: H + 1 });
}

// ---------------------------------------------------------------- wall decor
export function decorSprite(item) {
  const [fill, frame, art, accent] = pal(item, ['#BC906B', '#775842', '#F2DBAA', '#769B82']);
  const style = item?.style || 'notice';
  const W = style === 'gallery' ? 60 : style === 'prints' ? 52 : 40, H = 28;
  return sprite(keyOf('decor', item), W, H, p => {
    if (style === 'gallery') {
      const pieces = [[0, 4, 18, 20], [21, 0, 18, 26], [42, 6, 18, 18]];
      pieces.forEach(([x, y, w, h], i) => {
        p.block(x, y, w, h, frame); p.rect(x + 2, y + 2, w - 4, h - 4, fill);
        if (i === 0) { p.ellipse(x + 9, y + 10, 4, 5, accent); p.hl(x + 3, y + h - 6, w - 6, art); }
        if (i === 1) { p.rect(x + 4, y + 14, 10, 8, art); p.ellipse(x + 9, y + 8, 3, 3, '#F6E3A6'); p.line(x + 3, y + 21, x + 9, y + 12, accent); }
        if (i === 2) { p.rect(x + 3, y + 3, 6, 12, accent); p.rect(x + 9, y + 6, 6, 9, art); }
      });
    } else if (style === 'prints') {
      for (const [x, w] of [[0, 24], [28, 24]]) {
        p.block(x, 1, w, 26, frame); p.rect(x + 2, 3, w - 4, 22, fill);
        for (let i = x + 4; i < x + w - 3; i += 4) p.vl(i, 4, 20, shade(fill, .12));
        p.frame(x + 5, 7, w - 10, 10, art); p.line(x + 5, 17, x + w - 6, 7, art); p.hl(x + 5, 21, w - 12, accent);
      }
    } else {
      p.block(0, 0, W, H, frame); p.rect(2, 2, W - 4, H - 4, fill);
      const r = rng('cork');
      for (let n = 0; n < 60; n++) p.set(2 + Math.floor(r() * (W - 4)), 2 + Math.floor(r() * (H - 4)), shade(fill, -.12));
      for (const [x, y, w, h, c] of [[5, 5, 11, 9, art], [19, 4, 9, 11, '#FFFFFF'], [30, 6, 7, 7, accent], [8, 16, 12, 8, '#F7E7A8'], [24, 17, 11, 7, art]]) {
        p.rect(x, y, w, h, c); p.hl(x + 2, y + 3, w - 4, shade(c, -.3)); p.set(x + Math.floor(w / 2), y, '#D94F4F');
      }
    }
    p.outline(OL);
  }, { ox: W / 2, oy: H });
}

// ---------------------------------------------------------------- sofas
export function sofaSprite(item) {
  const [top, face, side, trim] = pal(item, ['#709281', '#497162', '#34564C', '#9AB6A3']);
  const style = item?.style || 'bench';
  if (style === 'bench') {
    return sprite(keyOf('sofa', item), 58, 22, p => {
      p.block(1, 1, 56, 8, top); p.hl(2, 2, 54, trim); p.block(1, 9, 56, 4, face);
      for (const x of [4, 50]) p.block(x, 13, 4, 7, side);
      p.outline(OL); floorShadow(p, 29, 20, 27, 1.5);
    }, { ox: 29, oy: 20 });
  }
  const leather = style === 'leather';
  return sprite(keyOf('sofa', item), 66, 36, p => {
    p.block(4, 1, 58, 15, face, { hi: shade(face, .2), lo: shade(face, -.25) });
    if (leather) for (let y = 4; y < 14; y += 5) for (let x = 9; x < 60; x += 8) { p.set(x, y, side); p.set(x + 4, y + 2, side); }
    else { p.rect(8, 3, 22, 11, trim); p.rect(36, 3, 22, 11, trim); p.hl(8, 3, 22, shade(trim, .25)); p.hl(36, 3, 22, shade(trim, .25)); }
    p.block(4, 15, 58, 8, top); p.vl(33, 15, 8, side);
    p.block(0, 8, 8, 20, face); p.block(58, 8, 8, 20, face);
    p.hl(0, 8, 8, shade(face, .3)); p.hl(58, 8, 8, shade(face, .3));
    p.block(4, 23, 58, 6, side);
    if (leather) { p.rect(4, 29, 3, 4, '#3C2A22'); p.rect(59, 29, 3, 4, '#3C2A22'); p.rect(12, 6, 12, 8, '#B69465'); p.hl(12, 6, 12, '#E5C29A'); }
    else { p.rect(6, 29, 3, 3, side); p.rect(57, 29, 3, 3, side); }
    p.outline(OL); floorShadow(p, 33, 34, 32, 1.8);
  }, { ox: 33, oy: 34 });
}

// ---------------------------------------------------------------- fixed room pieces
export function windowSprite(w = 56, h = 38, { sill = true } = {}) {
  return sprite(`window:${w}:${h}:${sill}`, w, h + (sill ? 4 : 0), p => {
    p.rect(0, 0, w, h, '#2C7A5E');
    for (let y = 2; y < h - 2; y++) p.hl(2, y, w - 4, mix('#9FD8FF', '#E6F7FF', (y - 2) / (h - 4)));
    p.ellipse(w * .7, h * .3, 4, 4, '#F5C76B'); p.ellipse(w * .7, h * .3, 2.5, 2.5, '#FFE7A1');
    for (let x = 2; x < w - 2; x++) { const hy = h - 9 + Math.round(Math.sin(x / 7) * 2 + Math.sin(x / 3.1)); for (let y = hy; y < h - 2; y++) p.set(x, y, y - hy < 2 ? '#6CCB98' : '#4DA97C'); }
    p.rect(Math.floor(w / 2) - 1, 2, 2, h - 4, '#2C7A5E'); p.hl(2, Math.floor(h / 2), w - 4, '#2C7A5E');
    p.line(5, 6, 10, 2, '#FFFFFF'); p.line(w - 12, 16, w - 7, 11, '#FFFFFF');
    if (sill) { p.rect(-1, h, w + 2, 3, '#E9DFC9'); p.hl(0, h, w, '#FFFFFF'); }
    p.outline(OL);
  }, { ox: 0, oy: 0 });
}
export function doorSprite(color = '#B07A4F') {
  return sprite('door:' + color, 26, 60, p => {
    p.rect(0, 0, 26, 60, '#2C7A5E'); p.hl(0, 0, 26, '#3E9A75');
    p.block(3, 3, 20, 57, color); p.frame(6, 7, 14, 18, shade(color, -.2)); p.frame(6, 30, 14, 24, shade(color, -.2));
    p.rect(18, 30, 2, 3, '#F5C76B'); p.set(18, 30, '#FFF0B8');
    p.outline(OL);
  }, { ox: 13, oy: 60 });
}
export function whiteboardSprite() {
  return sprite('whiteboard', 50, 36, p => {
    p.block(0, 0, 50, 32, '#B9C7C2'); p.rect(2, 2, 46, 28, '#FFFFFF');
    p.line(6, 22, 14, 14, '#2C9A73'); p.line(14, 14, 22, 18, '#2C9A73'); p.line(22, 18, 34, 7, '#2C9A73');
    p.rect(30, 20, 13, 3, '#F5C76B'); p.rect(30, 25, 9, 2, '#FF9A85'); p.rect(6, 5, 12, 2, '#3C6E9E'); p.rect(6, 8, 8, 1, '#9AB0BA');
    p.rect(10, 32, 30, 2, '#8FA19A'); p.rect(14, 31, 4, 1, '#E5484D'); p.rect(20, 31, 4, 1, '#2C9A73');
    p.outline(OL);
  }, { ox: 25, oy: 0 });
}
export function calendarSprite(n = 0) {
  return sprite('calendar:' + n, 18, 22, p => {
    p.rect(0, 2, 18, 20, '#FFFFFF'); p.rect(0, 2, 18, 6, '#E5484D'); p.hl(0, 2, 18, '#FF7C7C');
    p.set(4, 0, '#59626A'); p.set(4, 1, '#59626A'); p.set(13, 0, '#59626A'); p.set(13, 1, '#59626A');
    const s = String(n);
    text(p, s, Math.floor((18 - (s.length * 4 - 1)) / 2), 12, '#0E3A2F');
    p.rect(3, 19, 12, 1, '#D7DEDB');
    p.outline(OL);
  }, { ox: 9, oy: 0 });
}
export function trophiesSprite(colors = ['#F5C76B', '#C9D3DB', '#D79A5E']) {
  const list = colors.slice(0, 3);
  return sprite(`trophies:${list.join(',')}`, 44, 14, p => {
    [6, 19, 32].forEach((x, i) => {
      const c = list[i];
      if (!c) { p.hl(x, 10, 7, '#9AA59F'); p.hl(x + 1, 9, 5, '#B9C3BE'); return; } // empty spot: just a little stand
      p.rect(x, 1, 7, 5, c); p.set(x - 1, 2, c); p.set(x + 7, 2, c); p.rect(x + 2, 6, 3, 3, c); p.rect(x + 1, 9, 5, 2, shade(c, -.3));
      p.hl(x + 1, 1, 2, shade(c, .4));
    });
    p.outline(OL);
  }, { ox: 22, oy: 11 });
}
/** Wall frames that appear as the leader reaches new chapters. */
export function frameSprite(kind = 'certificate') {
  return sprite(`frame:${kind}`, 18, 22, p => {
    const wood = kind === 'star' ? '#C9A34E' : '#8A5A3B';
    p.rect(0, 0, 18, 22, wood); p.rect(2, 2, 14, 18, kind === 'star' ? '#0E3A2F' : '#FBF6E9');
    if (kind === 'star') {
      for (const [x, y] of [[8, 5], [9, 5], [7, 7], [8, 7], [9, 7], [10, 7], [5, 8], [6, 8], [7, 8], [8, 8], [9, 8], [10, 8], [11, 8], [12, 8], [6, 10], [7, 10], [8, 10], [9, 10], [10, 10], [11, 10], [7, 12], [8, 12], [9, 12], [10, 12], [6, 14], [7, 14], [10, 14], [11, 14], [8, 6], [9, 6], [7, 9], [8, 9], [9, 9], [10, 9], [11, 9], [6, 9], [7, 11], [8, 11], [9, 11], [10, 11], [6, 13], [7, 13], [10, 13], [11, 13]]) p.set(x, y, '#F5C76B');
      p.hl(4, 17, 10, '#78FAAE');
    } else {
      p.hl(5, 5, 8, '#0E3A2F'); p.hl(4, 8, 10, '#9AA59F'); p.hl(4, 10, 10, '#9AA59F'); p.hl(4, 12, 7, '#9AA59F');
      p.rect(11, 14, 4, 4, '#C74230'); p.set(12, 18, '#C74230'); p.set(14, 18, '#C74230');
    }
    p.hl(1, 1, 16, shade(wood, .3));
    p.outline(OL);
  }, { ox: 9, oy: 0 });
}
export function inboxSprite() {
  return sprite('inbox', 18, 10, p => {
    p.rect(2, 1, 12, 5, '#FFFFFF'); p.hl(2, 1, 12, '#F2F4F3'); p.hl(4, 3, 7, '#B7C3BF');
    p.rect(0, 5, 17, 4, '#C4A97F'); p.hl(0, 5, 17, '#DCC39B'); p.hl(0, 8, 17, '#A98B5F');
    p.outline(OL);
  }, { ox: 9, oy: 9 });
}
export function rugSprite(w, h, base = '#78FAAE', trim = '#FFF6E5') {
  return sprite(`rug:${w}:${h}:${base}:${trim}`, w, h, p => {
    p.rect(1, 0, w - 2, h, base); p.rect(0, 1, w, h - 2, base);
    p.frame(3, 3, w - 6, h - 6, trim);
    for (let x = 6; x < w - 6; x += 4) { p.set(x, 0, trim); p.set(x, h - 1, trim); }
    p.dither(5, 5, w - 10, h - 10, shade(base, -.05));
  }, { ox: 0, oy: 0 });
}

// ---------------------------------------------------------------- common space / company pieces
export function counterSprite(w = 104) {
  return sprite('counter:' + w, w, 64, p => {
    // upper cabinets
    p.block(0, 0, w, 18, '#E3EDE7'); for (let x = 0; x < w; x += 26) { p.frame(x + 2, 2, 22, 14, '#BFD3C8'); p.rect(x + 12, 12, 3, 2, '#7E9B8E'); }
    // backsplash tiles
    for (let y = 18; y < 34; y++) for (let x = 0; x < w; x++) p.set(x, y, (Math.floor(x / 6) + Math.floor((y - 18) / 4)) % 2 ? '#DDECE4' : '#EEF6F1');
    // worktop + base cabinets
    p.block(0, 34, w, 5, '#F3EEE2'); p.block(0, 39, w, 25, '#6D9A83');
    for (let x = 0; x < w; x += 26) { p.frame(x + 2, 41, 22, 21, '#5C8879'); p.rect(x + 11, 44, 4, 2, '#D8DFCB'); }
    // sink + tap
    p.rect(52, 35, 20, 3, '#9FB5AA'); p.rect(60, 27, 2, 8, '#8AA39A'); p.rect(60, 27, 6, 2, '#8AA39A');
    // coffee machine
    p.block(12, 18, 18, 17, '#2E5A4B'); p.rect(15, 21, 12, 5, '#78FAAE'); p.rect(18, 29, 6, 5, '#FFFFFF'); p.rect(19, 30, 4, 3, '#8B5A3C');
    p.outline(OL);
  }, { ox: 0, oy: 64 });
}
export function fridgeSprite() {
  return sprite('fridge', 22, 64, p => {
    p.block(0, 0, 22, 64, '#E8EEF0'); p.hl(0, 22, 22, '#B8C5C9'); p.rect(17, 6, 2, 10, '#9AABB0'); p.rect(17, 28, 2, 16, '#9AABB0');
    p.rect(4, 6, 6, 5, '#FFD37A'); p.rect(5, 30, 7, 4, '#9FD8FF');
    p.outline(OL); floorShadow(p, 11, 63, 10, 1.4);
  }, { ox: 11, oy: 63 });
}
export function boardSprite() {
  return sprite('noticeboard', 40, 30, p => {
    p.block(0, 0, 40, 30, '#8A5D3B'); p.rect(2, 2, 36, 26, '#C99B6A');
    for (const [x, y, w, h, c] of [[5, 5, 10, 8, '#FFF6E5'], [18, 4, 8, 10, '#F5C76B'], [29, 6, 7, 7, '#9FD8FF'], [7, 16, 12, 8, '#FF9A85'], [23, 17, 11, 8, '#FFF6E5']]) { p.rect(x, y, w, h, c); p.set(x + (w >> 1), y, '#D94F4F'); p.hl(x + 2, y + 3, w - 4, shade(c, -.3)); }
    p.outline(OL);
  }, { ox: 20, oy: 0 });
}
export function tableSprite(w = 70, color = '#F6E7CF', legs = '#C4A97F') {
  return sprite(`table:${w}:${color}`, w + 2, 26, p => {
    p.block(0, 1, w, 9, color, { hi: shade(color, .2), lo: shade(color, -.08) }); p.block(0, 10, w, 3, shade(color, -.18));
    for (const x of [4, w - 8]) p.block(x, 13, 4, 11, legs);
    p.outline(OL); floorShadow(p, w / 2 + 1, 25, w / 2 - 2, 1.5);
  }, { ox: Math.floor(w / 2) + 1, oy: 25 });
}
export function seatSprite(color = '#FF9A85', facing = 'front') {
  return sprite(`seat:${color}:${facing}`, 16, 26, p => {
    if (facing === 'back') { // seen from behind: the backrest covers the seat
      p.block(1, 12, 14, 5, shade(color, -.1)); p.vl(3, 17, 7, shade(color, -.35)); p.vl(12, 17, 7, shade(color, -.35));
      p.block(2, 1, 12, 13, color); p.hl(4, 4, 8, shade(color, .3));
    } else { // facing us: backrest behind, seat in front
      p.block(2, 1, 12, 12, shade(color, -.18)); p.hl(4, 4, 8, shade(color, .1));
      p.block(1, 12, 14, 5, shade(color, .08)); p.vl(3, 17, 7, shade(color, -.35)); p.vl(12, 17, 7, shade(color, -.35));
    }
    p.outline(OL); floorShadow(p, 8, 25, 7, 1.2);
  }, { ox: 8, oy: 25 });
}
export function sideTableSprite() {
  return sprite('sidetable', 22, 22, p => {
    p.block(1, 6, 20, 4, '#C9A57B'); p.vl(4, 10, 10, '#8E6B4A'); p.vl(17, 10, 10, '#8E6B4A'); p.hl(4, 16, 14, '#8E6B4A');
    p.rect(4, 2, 7, 2, '#3C6E9E'); p.rect(5, 0, 6, 2, '#E5484D'); p.rect(14, 1, 4, 5, '#FFFFFF'); p.vl(18, 2, 2, '#FFFFFF'); p.hl(15, 2, 2, '#8B5A3C');
    p.outline(OL); floorShadow(p, 11, 21, 9, 1.2);
  }, { ox: 11, oy: 21 });
}
export function coolerSprite() {
  return sprite('cooler', 14, 36, p => {
    p.ellipse(7, 7, 5, 6, '#9FD8FF'); p.rect(3, 3, 8, 8, '#BFE8FF'); p.hl(4, 4, 3, '#FFFFFF');
    p.block(1, 13, 12, 21, '#E8EEF0'); p.rect(4, 17, 2, 2, '#4DA3E8'); p.rect(8, 17, 2, 2, '#E5484D');
    p.outline(OL); floorShadow(p, 7, 35, 6, 1.2);
  }, { ox: 7, oy: 35 });
}
export function printerSprite() {
  return sprite('printer', 26, 28, p => {
    p.block(0, 14, 26, 12, '#DDE3E1'); p.block(2, 6, 22, 9, '#C6CFCC'); p.rect(5, 2, 16, 6, '#FFFFFF'); p.hl(6, 4, 12, '#C8D0CD');
    p.rect(18, 17, 4, 2, '#78FAAE'); p.rect(4, 21, 14, 2, '#A9B4B0');
    p.outline(OL); floorShadow(p, 13, 27, 12, 1.4);
  }, { ox: 13, oy: 27 });
}
export function rackSprite(item, index = 0) {
  const [top, face, side, ind] = pal(item, ['#C1CCC9', '#829592', '#566A68', '#4B9D81']);
  const style = item?.style || 'compact';
  const H = style === 'compact' ? 40 : style === 'glass' ? 66 : 58;
  return sprite(keyOf('rack', item, index), 30, H + 2, p => {
    p.block(0, 0, 30, H, face); p.hl(0, 0, 30, top);
    const bays = style === 'compact' ? 3 : 6;
    for (let b = 0; b < bays; b++) {
      const y = 4 + b * ((H - 8) / bays);
      p.rect(3, Math.round(y), 24, Math.round((H - 8) / bays) - 2, style === 'glass' ? '#2A3350' : '#263D48');
      p.hl(5, Math.round(y) + 2, 10, side); p.set(21, Math.round(y) + 2, ind); p.set(23, Math.round(y) + 2, (b + index) % 3 ? '#B9E3D0' : '#F5C76B');
    }
    if (style === 'glass') { for (let y = 3; y < H - 3; y++) for (let x = 2; x < 28; x++) if ((x + y) % 9 === 0) p.set(x, y, mix(p.get(x, y) || face, '#B9C3F0', .35)); p.frame(2, 2, 26, H - 4, ind); }
    p.outline(OL); floorShadow(p, 15, H + 1, 14, 1.5);
  }, { ox: 15, oy: H + 1 });
}
/** Meeting-room presentation wall (company "shelves" slot): whiteboard → screen → video wall. */
export function presentationSprite(item) {
  const [top, face, side, detail] = pal(item, ['#A8764D', '#855937', '#A3744D', '#6F4A33']);
  const style = item?.style || 'basic';
  const W = style === 'cabinet' ? 120 : style === 'open' ? 96 : 70, H = style === 'cabinet' ? 50 : 42;
  return sprite(keyOf('present', item), W, H, p => {
    const surf = style === 'cabinet' ? '#9DD5D7' : style === 'open' ? '#B9DDDB' : '#FAF1DB';
    p.block(0, 0, W, H, face); p.rect(3, 3, W - 6, H - 6, surf);
    p.line(8, H - 12, W * .35, H - 20, '#51889A'); p.line(W * .35, H - 20, W * .6, H - 16, '#51889A'); p.line(W * .6, H - 16, W - 10, H - 30, '#51889A');
    p.rect(8, 7, Math.floor(W * .3), 4, style === 'cabinet' ? '#478F91' : detail); p.hl(8, 13, Math.floor(W * .2), shade(surf, -.25));
    if (style === 'cabinet') { p.vl(W / 2, 3, H - 6, face); p.vl(W / 4, 3, H - 6, shade(face, -.1)); p.vl(W * 3 / 4, 3, H - 6, shade(face, -.1)); }
    p.outline(OL);
  }, { ox: W / 2, oy: 0 });
}
/** Reception branding wall (company "decor" slot). */
export function brandingSprite(item) {
  const [fill, frame, art, accent] = pal(item, ['#BC906B', '#775842', '#F2DBAA', '#769B82']);
  const style = item?.style || 'notice';
  const W = style === 'gallery' ? 120 : style === 'prints' ? 96 : 64, H = style === 'gallery' ? 44 : 36;
  return sprite(keyOf('brand', item), W, H, p => {
    p.block(0, 0, W, H, frame); p.rect(3, 3, W - 6, H - 6, fill);
    const lx = 10, ly = Math.floor(H / 2) - 7;
    p.ellipse(lx + 7, ly + 7, 7, 7, art); p.ellipse(lx + 7, ly + 7, 4, 4, accent); p.ellipse(lx + 7, ly + 7, 2, 2, fill);
    p.rect(lx + 18, ly + 3, W - lx - 30, 4, art); p.rect(lx + 18, ly + 10, Math.floor((W - lx - 30) * .6), 3, accent);
    if (style === 'gallery') { p.hl(3, 5, W - 6, '#F7DEAA'); p.hl(3, H - 6, W - 6, '#FFF1C7'); }
    p.outline(OL);
  }, { ox: W / 2, oy: 0 });
}
export function receptionSprite(color = '#E0D4B5', face = '#8B8A76', trim = '#C7D5B8') {
  return sprite(`reception:${color}`, 90, 34, p => {
    p.block(0, 1, 90, 7, color); p.block(0, 8, 90, 24, face); p.hl(0, 12, 90, trim);
    p.rect(60, 0, 18, 2, '#C7D8D0'); p.rect(62, -4, 14, 4, '#455B63');
    p.rect(30, 16, 30, 6, shade(face, .15)); p.ellipse(45, 19, 3, 3, '#78FAAE');
    p.outline(OL); floorShadow(p, 45, 33, 44, 1.5);
  }, { ox: 45, oy: 33 });
}
export function planterSprite(w = 60) {
  return sprite('planter:' + w, w, 30, p => {
    p.block(0, 16, w, 12, '#A6A887'); p.hl(0, 16, w, '#C4C4A5');
    for (let x = 4; x < w - 4; x += 7) { p.ellipse(x + 3, 12, 4, 6, x % 14 ? '#579074' : '#75A87A'); p.line(x + 3, 16, x + 3, 8, '#A3C393'); }
    p.outline(OL); floorShadow(p, w / 2, 29, w / 2 - 1, 1.4);
  }, { ox: w / 2, oy: 29 });
}

/** "Test your knowledge" kiosk for the common space: a standing touch screen with a question mark. */
export function kioskSprite() {
  return sprite('kiosk', 22, 44, p => {
    p.block(4, 38, 14, 4, '#3A4744'); p.hl(5, 38, 12, '#56655F');
    p.rect(9, 20, 4, 18, '#6F7E7A'); p.vl(9, 20, 18, '#93A29D');
    p.block(0, 0, 22, 22, '#0E3A2F'); p.hl(1, 1, 20, '#1B5A47');
    p.rect(2, 3, 18, 15, '#123F33');
    p.rect(3, 4, 16, 13, '#1D4F40');
    text(p, '?', 9, 6, '#78FAAE');
    p.hl(5, 15, 4, '#78FAAE'); p.hl(13, 15, 4, '#4EC48A');
    p.rect(9, 19, 4, 1, '#78FAAE');
    p.outline(OL); floorShadow(p, 11, 42, 8, 1.4);
  }, { ox: 11, oy: 42 });
}
