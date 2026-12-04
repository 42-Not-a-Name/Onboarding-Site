// Pixel-art people. One 26×40 sprite per look: body, outfit, hair, face (with mood), glasses,
// headwear and accessories are painted as layers on the same grid, then outlined together,
// so every cosmetic lines up with every hairstyle and body. The feet sit at (13, 37).
import { sprite, place, shade, mix, isHex } from './pixel.js';

export const FIG_W = 26, FIG_H = 40, FIG_OX = 13, FIG_OY = 37;
/** SVG units per pixel in "figure space" (the old vector figure was ~74 units tall). */
export const FIG_K = 2;
const OUTLINE = '#2B2236';
const PANTS = '#34425E', SHOES = '#2E2532', EYE = '#241C2B', MOUTH = '#8E3B45';

const col = (v, f) => isHex(v) ? v : f;
const pal = (item, f) => [col(item?.palette?.[0], f[0]), col(item?.palette?.[1], f[1]), col(item?.palette?.[2], f[2])];

// ---------------------------------------------------------------- body
function head(p, skin) {
  const sh = shade(skin, -.22), hi = shade(skin, .18);
  const rows = { 3: [9, 16], 4: [8, 17], 13: [8, 17], 14: [9, 16] };
  for (let y = 3; y <= 14; y++) { const [a, b] = rows[y] || [7, 18]; p.rect(a, y, b - a + 1, 1, skin); }
  for (let y = 5; y <= 12; y++) p.set(18, y, sh);
  p.set(17, 13, sh); p.set(16, 14, sh); p.hl(10, 14, 6, sh);
  p.set(8, 5, hi); p.set(8, 6, hi);
  p.rect(6, 9, 1, 2, skin); p.rect(19, 9, 1, 2, sh);
  p.rect(11, 15, 4, 1, sh); // neck
}

function face(p, mood, skin, brow) {
  const blush = mix(skin, '#F0736B', .45);
  const eye = (x, y = 9) => p.rect(x, y, 1, 2, EYE);
  const brows = (l, r) => { l.forEach(([x, y]) => p.set(x, y, brow)); r.forEach(([x, y]) => p.set(x, y, brow)); };
  switch (mood) {
    case 'happy':
      [[9, 10], [10, 9], [11, 10], [14, 10], [15, 9], [16, 10]].forEach(([x, y]) => p.set(x, y, EYE));
      p.hl(11, 12, 4, MOUTH); p.hl(12, 13, 2, MOUTH); p.set(8, 11, blush); p.set(17, 11, blush);
      break;
    case 'neutral':
      eye(10); eye(15); p.hl(11, 12, 4, MOUTH);
      break;
    case 'worried':
      eye(10); eye(15); brows([[9, 8], [10, 7]], [[15, 7], [16, 8]]);
      p.set(11, 13, MOUTH); p.set(12, 12, MOUTH); p.set(13, 13, MOUTH); p.set(14, 12, MOUTH);
      break;
    case 'sad':
      eye(10); eye(15); brows([[9, 8], [10, 7]], [[15, 7], [16, 8]]);
      p.set(11, 13, MOUTH); p.hl(12, 12, 2, MOUTH); p.set(14, 13, MOUTH); p.rect(9, 11, 1, 2, '#7FC8F8');
      break;
    case 'angry':
      eye(10); eye(15); brows([[9, 7], [10, 8]], [[15, 8], [16, 7]]);
      p.set(11, 13, MOUTH); p.hl(12, 12, 2, MOUTH); p.set(14, 13, MOUTH);
      p.set(8, 11, '#E0514F'); p.set(17, 11, '#E0514F'); p.set(8, 10, blush); p.set(17, 10, blush);
      break;
    case 'surprised':
      p.rect(9, 8, 2, 3, EYE); p.rect(15, 8, 2, 3, EYE); p.set(9, 8, '#FFFFFF'); p.set(15, 8, '#FFFFFF');
      p.rect(12, 12, 2, 2, MOUTH);
      break;
    default:
      eye(10); eye(15); p.hl(12, 12, 2, MOUTH); p.set(11, 11, MOUTH); p.set(14, 11, MOUTH);
      p.set(8, 11, blush); p.set(17, 11, blush);
  }
}

function legs(p, pants = PANTS, shoes = SHOES) {
  const dk = shade(pants, -.25);
  p.rect(8, 27, 10, 2, pants);
  p.rect(8, 29, 4, 6, pants); p.rect(14, 29, 4, 6, pants);
  p.vl(11, 29, 6, dk); p.vl(17, 27, 8, dk); p.vl(12, 27, 2, dk);
  p.rect(7, 35, 5, 2, shoes); p.rect(14, 35, 5, 2, shoes);
  p.hl(8, 35, 3, shade(shoes, .3)); p.hl(15, 35, 3, shade(shoes, .3));
}

// ---------------------------------------------------------------- outfits
/** Arms: sleeve colour down to `cuff`, then skin; hands are always skin. */
function arms(p, sleeve, skin, cuff = 24, cuffColor = null) {
  const sd = shade(sleeve, -.22);
  for (const [x, dark] of [[5, false], [19, true]]) {
    p.rect(x, 16, 2, cuff - 16, sleeve); p.vl(dark ? x + 1 : x, 16, cuff - 16, dark ? sd : shade(sleeve, .12));
    if (cuff < 25) p.rect(x, cuff, 2, 25 - cuff, skin);
    if (cuffColor) p.hl(x, cuff - 1, 2, cuffColor);
    p.rect(x, 25, 2, 2, skin); p.set(dark ? x + 1 : x, 26, shade(skin, -.2));
  }
}
function torso(p, main, { from = 15, to = 26, wide = 0 } = {}) {
  const hi = shade(main, .16), lo = shade(main, -.22);
  p.rect(8 - wide, from, 10 + wide * 2, 1, main);
  p.rect(7 - wide, from + 1, 12 + wide * 2, to - from, main);
  p.vl(7 - wide, from + 1, to - from, hi);
  p.vl(18 + wide, from + 1, to - from, lo); p.vl(17 + wide, from + 4, to - from - 4, lo);
  p.hl(7 - wide, to, 12 + wide * 2, lo);
}

const OUTFITS = {
  tee(p, [m, d, t], skin) {
    torso(p, m); arms(p, m, skin, 19, d);
    p.rect(11, 15, 4, 1, shade(skin, -.22)); p.hl(10, 16, 6, d); p.set(10, 15, d); p.set(15, 15, d);
    p.rect(14, 19, 3, 2, d); p.hl(14, 19, 3, t);
  },
  shirt(p, [m, d, t], skin) { // NPC button-up
    torso(p, m); arms(p, m, skin, 24, d);
    p.set(11, 15, t); p.set(14, 15, t); p.set(10, 16, t); p.set(15, 16, t); p.rect(12, 15, 2, 1, shade(skin, -.22));
    p.vl(12, 17, 9, d); [18, 21, 24].forEach(y => p.set(13, y, t)); p.rect(15, 18, 2, 2, d);
  },
  blouse(p, [m, d, t], skin) { // NPC
    torso(p, m); arms(p, m, skin, 22, t);
    p.rect(11, 15, 4, 2, shade(skin, -.22)); p.set(12, 17, shade(skin, -.22)); p.set(13, 17, shade(skin, -.22));
    p.set(10, 15, t); p.set(15, 15, t); p.set(10, 16, t); p.set(15, 16, t); p.set(11, 17, t); p.set(14, 17, t);
    p.hl(7, 23, 12, d);
  },
  cardigan(p, [m, d, t], skin) { // NPC: cardigan over a light top
    torso(p, m); arms(p, m, skin, 24, d);
    p.rect(11, 15, 4, 1, shade(skin, -.22)); p.rect(11, 16, 4, 10, t); p.vl(11, 16, 10, d); p.vl(14, 16, 10, d);
    [18, 21, 24].forEach(y => p.set(10, y, t));
  },
  sweater(p, [m, d, t], skin) {
    torso(p, m); arms(p, m, skin, 24, t);
    p.rect(11, 15, 4, 1, shade(skin, -.22)); p.hl(10, 15, 1, t); p.hl(15, 15, 1, t); p.hl(10, 16, 6, t);
    for (let x = 7; x <= 18; x++) p.rect(x, 25, 1, 2, x % 2 ? d : t);
    for (let x = 8; x <= 17; x += 3) { p.set(x, 19, t); p.set(x + 1, 20, t); }
  },
  hoodie(p, [m, d, t], skin) {
    torso(p, m, { wide: 1 }); arms(p, m, skin, 24, d);
    p.rect(8, 14, 10, 2, d); p.rect(7, 15, 1, 2, d); p.rect(18, 15, 1, 2, d); p.rect(11, 15, 4, 1, shade(skin, -.22));
    p.vl(11, 16, 3, t); p.vl(14, 16, 3, t);
    p.rect(9, 21, 8, 4, d); p.hl(9, 21, 8, shade(d, .2));
  },
  jacket(p, [m, d, t], skin) {
    torso(p, m); arms(p, m, skin, 24, d);
    p.rect(11, 15, 4, 11, t); p.rect(12, 15, 2, 1, shade(skin, -.22));
    p.line(10, 15, 12, 20, d); p.line(15, 15, 13, 20, d); p.set(9, 16, d); p.set(16, 16, d);
    p.vl(11, 20, 7, d); p.vl(14, 20, 7, d); p.set(15, 22, t); p.set(15, 24, t);
    p.rect(8, 21, 2, 1, d); p.rect(16, 21, 2, 1, d);
  },
  suit(p, [m, d, t], skin) { // NPC: suit with tie
    torso(p, m); arms(p, m, skin, 24, d);
    p.rect(11, 15, 4, 11, '#F1F0EA'); p.rect(12, 15, 2, 1, shade(skin, -.22));
    p.rect(12, 16, 2, 7, t); p.set(12, 23, t); p.hl(12, 16, 2, shade(t, -.2));
    p.line(10, 15, 11, 21, d); p.line(15, 15, 14, 21, d); p.vl(11, 21, 6, d); p.vl(14, 21, 6, d);
    p.set(16, 19, '#F1F0EA');
  },
  hivis(p, [m, d, t], skin) { // NPC: production hi-vis vest over a shirt
    torso(p, m); arms(p, m, skin, 22, d);
    p.rect(8, 16, 3, 10, '#F4D23C'); p.rect(15, 16, 3, 10, '#F4D23C'); p.rect(7, 22, 12, 1, '#E7E9EE'); p.rect(7, 24, 12, 1, '#F4D23C');
    p.vl(8, 16, 10, '#FFE772'); p.vl(17, 16, 10, '#D9B42A'); p.rect(11, 15, 4, 1, shade(skin, -.22)); p.hl(8, 22, 3, '#E7E9EE'); p.hl(15, 22, 3, '#E7E9EE');
  },
  vest(p, [m, d, t], skin) {
    torso(p, t); arms(p, t, skin, 24, shade(t, -.2));
    p.rect(7, 16, 4, 10, m); p.rect(15, 16, 4, 10, m); p.rect(11, 19, 4, 7, m);
    p.line(10, 16, 12, 19, d); p.line(15, 16, 13, 19, d); p.vl(12, 19, 7, d);
    p.set(13, 20, d); p.set(13, 22, d); p.set(13, 24, d); p.vl(18, 16, 10, shade(m, -.25)); p.vl(7, 16, 10, shade(m, .15));
    p.rect(11, 15, 4, 1, shade(skin, -.22)); p.set(12, 16, d); p.set(13, 16, d);
  },
  wrap(p, [m, d, t], skin) {
    torso(p, m, { to: 30 }); arms(p, m, skin, 24, d);
    p.rect(11, 15, 4, 1, shade(skin, -.22));
    p.line(9, 16, 16, 23, t); p.line(9, 17, 15, 23, d);
    p.rect(7, 23, 12, 2, d); p.hl(7, 23, 12, t); p.set(16, 24, t);
    p.hl(7, 30, 12, t);
  },
  tailcoat(p, [m, d, t], skin) {
    torso(p, m); arms(p, m, skin, 24, t);
    p.rect(11, 15, 4, 11, '#EFE8DA'); p.rect(12, 15, 2, 1, shade(skin, -.22)); p.rect(12, 16, 2, 1, t);
    p.line(10, 15, 11, 20, d); p.line(15, 15, 14, 20, d); p.vl(11, 20, 7, d); p.vl(14, 20, 7, d);
    [19, 22, 25].forEach(y => { p.set(9, y, t); p.set(16, y, t); });
  },
  regalia(p, [m, d, t], skin) {
    torso(p, m, { to: 30 }); arms(p, d, skin, 24, t);
    p.rect(4, 15, 6, 3, d); p.rect(16, 15, 6, 3, d); p.hl(4, 15, 6, t); p.hl(16, 15, 6, t); p.hl(4, 17, 6, shade(d, -.2)); p.hl(16, 17, 6, shade(d, -.2));
    p.rect(11, 15, 4, 1, shade(skin, -.22));
    p.line(8, 18, 16, 26, t); p.line(9, 18, 17, 26, t);
    p.rect(12, 21, 2, 2, t); p.set(12, 21, '#B8F2FF');
    p.hl(7, 30, 12, t); p.hl(7, 28, 12, d);
  },
};
/** Pieces that hang behind the body (long coats). */
const OUTFIT_BACK = {
  tailcoat(p, [m, d]) { p.rect(7, 26, 3, 7, d); p.rect(16, 26, 3, 7, d); p.vl(7, 26, 7, m); },
};

// ---------------------------------------------------------------- hair (front + back), on a 16-wide grid starting at x = 5
const H_MAP = (h) => ({ h, d: shade(h, -.3), l: shade(h, .28), s: mix(h, '#E5BE9C', .55) });
const HAIR = {
  crop: [null, [
    '................',
    '....hhhhhhhh....',
    '...hhhllhhhhhh..',
    '..hhhhhhhhhhhhd.',
    '..hhhhhhhhhhhdd.',
    '..hdh.h..h.hhdd.',
    '..d..........dd.',
    '..d...........d.',
  ]],
  'side-part': [null, [
    '................',
    '....hhhhhhhh....',
    '...hhhhhlhhhhh..',
    '..hhhhhhhhhhhhd.',
    '..hhhhhhhhhh.hd.',
    '..hhhhhhhhd...d.',
    '..hd.........dd.',
    '..d...........d.',
  ]],
  waves: [[
    '................', '................', '................', '................', '................', '................',
    '................', '.hh...........hd', '.hh...........hd', 'hhd...........hhd', 'hhd...........hhd', 'hdh...........hdd',
    'hhh...........hhd', 'hhd...........hdd', '.hd...........hd.', '.dhh........hhd..', '..dd........dd...',
  ], [
    '................',
    '....hhhhhhhh....',
    '...hhlhhhhhhhh..',
    '..hhhhhhhhhhhhh.',
    '.hhhhhhhhhhhhhhd',
    '.hhhdh.....hdhhd',
    '.hhd.........hhd',
    '.hd...........hd',
    '.hd...........hd',
    '.hh...........hd',
    '.hh...........hd',
    '.dhh.........hhd',
    '.dhh.........hdd',
    '..hd.........hd.',
    '..hh.........hd.',
    '..dh.........dd.',
    '..d...........d.',
  ]],
  curls: [null, [
    '.....hhhhhh.....',
    '...hhhhhhhhhh...',
    '..hhlhhhhlhhhh..',
    '.hhhhhhhhhhhhhh.',
    '.hhhhdhhhhdhhhhd',
    '.hhdhhhhdhhhhdhd',
    '.hhhd.hh..hd.hhd',
    '.hd..........hdd',
    '.hd...........d.',
  ]],
  bob: [[
    '................', '................', '................', '................', '................', '................',
    '................', '.hh...........hd', '.hd...........hd', '.hd...........hd', '.hd...........hd', '.hd...........hd',
    '.hh...........hd', '.dhh.........hdd', '..dd.........dd.',
  ], [
    '................',
    '....hhhhhhhh....',
    '...hhhlhhhhhhh..',
    '..hhhhhhhhhhhhd.',
    '.hhhhhhhhhhhhhhd',
    '.hhhhhhhhhhhhhhd',
    '.hhd.........hhd',
    '.hd...........hd',
  ]],
  bun: [null, [
    '......hhhh......',
    '.....hhlhhh.....',
    '......dhhd......',
    '...hhhhhhhhhh...',
    '..hhhlhhhhhhhd..',
    '..hhhhhhhhhhhdd.',
    '..hd........hdd.',
    '..d..........d..',
  ]],
  shaved: [null, [
    '................',
    '................',
    '....ssssssss....',
    '...sdsdsdsdss...',
    '..ssssssssssss..',
    '..s..........s..',
  ]],
  ponytail: [[ // NPC
    '................', '................', '................', '................', '................', '................',
    '..............dh', '..............hh', '...............hd', '...............hd', '...............hd', '..............hd.',
    '..............d..',
  ], [
    '................',
    '....hhhhhhhh....',
    '...hhhlhhhhhhh..',
    '..hhhhhhhhhhhhd.',
    '..hhhhhhhhhhhdd.',
    '..hd.hh.....hdd.',
    '..d..........d..',
  ]],
};
const HAIR_Y = { curls: 0, bun: 0 };

function hairLayer(p, style, color, back) {
  const def = HAIR[style] || HAIR.crop;
  const rows = back ? def[0] : def[1];
  if (!rows) return;
  p.stamp(rows, H_MAP(color), 5, back ? 0 : (HAIR_Y[style] ?? 1));
}
function beard(p, color) {
  const m = H_MAP(color);
  p.hl(11, 11, 4, m.h); p.rect(7, 11, 1, 2, m.d); p.rect(18, 11, 1, 2, m.d);
  p.rect(7, 12, 4, 1, m.h); p.rect(15, 12, 4, 1, m.h); p.hl(8, 13, 10, m.h); p.hl(9, 14, 8, m.d); p.set(11, 13, m.l);
}

// ---------------------------------------------------------------- gear
function eyewear(p, item) {
  if (!item) return;
  const [m, d, t] = pal(item, ['#41404C', '#302F38', '#E1F7F9']);
  if (item.shape === 'visor') {
    p.rect(7, 8, 12, 3, m); p.hl(7, 8, 12, shade(m, .35)); p.hl(8, 9, 3, t); p.hl(14, 9, 3, t); p.hl(7, 10, 12, d);
    p.set(6, 9, d); p.set(19, 9, d);
  } else if (item.shape === 'mask') {
    p.rect(7, 8, 12, 3, m); p.rect(10, 9, 1, 2, EYE); p.rect(15, 9, 1, 2, EYE); p.set(9, 9, d); p.set(16, 9, d);
    p.hl(7, 8, 12, t); p.set(12, 10, d); p.set(13, 10, d); p.set(6, 9, d); p.set(19, 9, d);
  } else { // round frames
    p.hl(9, 8, 3, m); p.hl(14, 8, 3, m); p.set(9, 9, m); p.set(11, 9, m); p.set(14, 9, m); p.set(16, 9, m);
    p.hl(12, 9, 2, m); p.set(8, 9, d); p.set(17, 9, d); p.set(9, 8, shade(m, .45)); p.set(14, 8, shade(m, .45));
  }
}
function headwear(p, item) {
  if (!item) return;
  const [m, d, t] = pal(item, ['#D8C2A0', '#695344', '#F8E9CC']);
  if (item.shape === 'crown') {
    p.rect(8, 3, 10, 3, m); p.hl(8, 5, 10, d); p.hl(8, 3, 10, shade(m, .3));
    [[8, 1], [8, 2], [10, 2], [12, 0], [12, 1], [13, 0], [13, 1], [12, 2], [13, 2], [15, 2], [17, 1], [17, 2]].forEach(([x, y]) => p.set(x, y, m));
    p.rect(12, 3, 2, 2, t); p.set(12, 3, '#9FF3E0'); p.set(9, 4, t); p.set(16, 4, t);
  } else { // cap
    p.rect(8, 1, 10, 2, m); p.rect(7, 3, 12, 3, m); p.hl(9, 1, 7, shade(m, .25)); p.vl(18, 3, 3, d);
    p.rect(6, 6, 14, 1, d); p.hl(7, 6, 12, shade(d, -.1)); p.rect(12, 0, 2, 1, t); p.rect(11, 3, 3, 2, t);
  }
}
const ACC_BACK = {
  cape(p, [m, d]) { p.rect(3, 16, 20, 17, d); p.rect(4, 17, 18, 16, m); p.vl(4, 17, 16, shade(m, .2)); p.hl(4, 32, 18, d); },
  'dawn-cape'(p, [m, d, t]) {
    p.rect(2, 16, 22, 18, d); p.rect(3, 17, 20, 17, m); p.vl(3, 17, 17, shade(m, .2));
    for (let x = 3; x <= 22; x += 3) { p.clear(x, 33); p.set(x + 1, 34, m); }
    p.set(3, 22, t); p.set(22, 22, t); p.set(3, 28, t); p.set(22, 28, t);
  },
};
const ACC_FRONT = {
  lanyard(p, [m, d, t]) { p.line(10, 16, 12, 20, m); p.line(15, 16, 13, 20, m); p.rect(11, 21, 4, 4, t); p.hl(11, 21, 4, m); p.hl(12, 23, 2, d); },
  pin(p, [m, d, t]) { p.rect(15, 18, 2, 2, m); p.set(16, 18, t); p.set(15, 19, d); },
  cape(p, [m, d, t]) { p.rect(6, 15, 4, 2, m); p.rect(16, 15, 4, 2, m); p.hl(6, 15, 4, shade(m, .25)); p.hl(16, 15, 4, shade(m, .25)); p.hl(9, 16, 8, d); p.rect(12, 16, 2, 2, t); },
  'dawn-cape'(p, [m, d, t]) { p.rect(5, 15, 5, 2, m); p.rect(16, 15, 5, 2, m); p.hl(5, 15, 5, t); p.hl(16, 15, 5, t); p.hl(9, 16, 8, d); p.rect(12, 16, 2, 2, t); p.set(12, 16, '#FFFFFF'); },
};

// ---------------------------------------------------------------- composition
/** look: { skin, hair, hairColor, outfit:{shape,palette}, headwear, eyewear, accessory, beard, pants } (colours resolved). */
export function personSprite(look, mood = 'default') {
  const key = 'person:' + JSON.stringify([look, mood]);
  return sprite(key, FIG_W, FIG_H, p => {
    const skin = look.skin, hair = look.hairColor;
    const out = look.outfit || { shape: 'tee', palette: ['#78FAAE', '#2B9474', '#D1FFE1'] };
    const colors = pal(out, ['#78FAAE', '#2B9474', '#D1FFE1']);
    const acc = look.accessory, accColors = pal(acc, ['#317E6C', '#144A40', '#E8F7E5']);
    if (acc && ACC_BACK[acc.shape]) ACC_BACK[acc.shape](p, accColors);
    if (look.hair !== 'shaved') hairLayer(p, look.hair, hair, true);
    OUTFIT_BACK[out.shape]?.(p, colors);
    legs(p, look.pants || PANTS, look.shoes || SHOES);
    (OUTFITS[out.shape] || OUTFITS.tee)(p, colors, skin);
    if (acc && ACC_FRONT[acc.shape]) ACC_FRONT[acc.shape](p, accColors);
    head(p, skin);
    face(p, mood, skin, shade(hair, -.1));
    if (look.beard) beard(p, hair);
    hairLayer(p, look.hair, hair, false);
    eyewear(p, look.eyewear);
    headwear(p, look.headwear);
    p.outline(OUTLINE);
    // soft contact shadow under the feet (after the outline so it stays outline-free)
    for (let x = 6; x <= 19; x++) for (const y of [37, 38]) if (!p.get(x, y) && !(y === 38 && (x < 8 || x > 17))) p.set(x, y, '#10202A', .32);
  }, { ox: FIG_OX, oy: FIG_OY });
}

/** SVG for a person with feet at (0,0) in figure space (2 units per pixel). */
export function personSvg(look, mood) {
  return place(personSprite(look, mood), 0, 0, FIG_K);
}

// ---------------------------------------------------------------- player look from the cosmetics catalogue
export function playerLook(catalog, appearance) {
  const chosen = { ...catalog?.defaults, ...appearance };
  const options = catalog?.options || {};
  const item = slot => catalog?.items?.find(i => i.slot === slot && i.id === chosen[slot]) || null;
  return {
    skin: col(options.skin?.find(o => o.id === chosen.skin)?.color, '#E5BE9C'),
    hair: chosen.hair || 'crop',
    hairColor: col(options.hairColor?.find(o => o.id === chosen.hairColor)?.color, '#422A22'),
    outfit: item('clothing') || { shape: 'tee', palette: ['#78FAAE', '#2B9474', '#D1FFE1'] },
    headwear: item('headwear'), eyewear: item('eyewear'), accessory: item('accessory'),
  };
}

// ---------------------------------------------------------------- cast: every colleague has their own look
const NPC = {
  tomas: { hair: 'side-part', outfit: 'shirt', eyewear: 'round', accessory: 'lanyard' },
  jana: { hair: 'bob', outfit: 'cardigan', accessory: 'pin' },
  petr: { hair: 'shaved', outfit: 'hivis', beard: true },
  martin: { hair: 'side-part', outfit: 'suit', tie: '#1F7A5A' },
  eva: { hair: 'bun', outfit: 'blouse', eyewear: 'round', accessory: 'lanyard' },
  ondrej: { hair: 'curls', outfit: 'hivis', headwear: 'cap' },
  lucie: { hair: 'waves', outfit: 'hoodie' },
  radek: { hair: 'crop', outfit: 'jacket', beard: true },
  karel: { hair: 'side-part', outfit: 'sweater', beard: true, eyewear: 'round' },
  ivana: { hair: 'ponytail', outfit: 'shirt', eyewear: 'visor', accessory: 'lanyard' },
};
const SHAPES = ['shirt', 'sweater', 'cardigan', 'jacket', 'blouse', 'hoodie'];
const STYLES = ['crop', 'side-part', 'bob', 'curls', 'waves', 'bun', 'ponytail'];
const slug = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');

export function npcLook(c = {}) {
  const key = slug(c.name);
  let h = 0; for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const def = NPC[key] || { hair: STYLES[h % STYLES.length], outfit: SHAPES[(h >> 3) % SHAPES.length], eyewear: h % 5 === 0 ? 'round' : null };
  const shirt = col(c.shirt, '#5C7A8C');
  const trim = def.outfit === 'suit' ? (def.tie || '#1F7A5A') : def.outfit === 'cardigan' ? '#F2EBDD' : def.outfit === 'blouse' ? shade(shirt, .55) : shade(shirt, .45);
  return {
    skin: col(c.skin, '#E5BE9C'), hair: def.hair, hairColor: col(c.hair, '#3B2A20'),
    outfit: { shape: def.outfit, palette: [shirt, shade(shirt, -.3), trim] },
    eyewear: def.eyewear ? { shape: def.eyewear, palette: def.eyewear === 'visor' ? ['#8FD9E8', '#2F5566', '#F2FFFF'] : ['#3A3644', '#2A2733', '#DFF4F7'] } : null,
    headwear: def.headwear ? { shape: def.headwear, palette: ['#F2C230', '#9E7A12', '#FFF0A6'] } : null,
    accessory: def.accessory ? { shape: def.accessory, palette: def.accessory === 'pin' ? ['#78FAAE', '#0E3A2F', '#FFFFFF'] : ['#0E3A2F', '#071F18', '#F3F6F2'] } : null,
    beard: !!def.beard,
    pants: def.outfit === 'suit' ? shade(shirt, -.15) : def.outfit === 'hivis' ? '#3B4A5E' : PANTS,
  };
}

// ---------------------------------------------------------------- Sprout, the AI mentor (pixel version for scenes)
export function sproutSprite(frame = 0) {
  return sprite('sprout:' + frame, 18, 20, p => {
    const g = '#78FAAE', gd = '#3DBE82', gl = '#C9FFE0', leaf = '#4DC495', dark = '#0E3A2F';
    p.stamp(['...ll...ll...', '..llll.llll..', '...lll.lll...', '......s......'], { l: leaf, s: gd }, 2, 0 + frame);
    p.ellipse(9, 12 + frame, 7, 6.2, g);
    p.rect(4, 8 + frame, 3, 2, gl); p.set(5, 7 + frame, gl);
    for (let x = 3; x <= 15; x++) p.set(x, 17 + frame, gd);
    p.rect(6, 11 + frame, 1, 2, dark); p.rect(11, 11 + frame, 1, 2, dark); p.hl(8, 14 + frame, 2, dark);
    p.set(5, 13 + frame, '#F2A3A3'); p.set(12, 13 + frame, '#F2A3A3');
    p.outline('#1C4A3A');
  }, { ox: 9, oy: 20 });
}
