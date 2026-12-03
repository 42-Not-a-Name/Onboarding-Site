// Isometric geometry shared by the office, its item previews, and the common space.
export const isoPoint = (x, y) => [500 + (x - y) * 46, 168 + (x + y) * 23];
export const pointList = points => points.map(p => p.map(n => n.toFixed(1)).join(',')).join(' ');
export const raise = (p, h) => [p[0], p[1] - h];
const I = isoPoint, P = pointList, up = raise;

export function box(x, y, w, d, h, top, left, right) {
  const a = I(x, y), b = I(x + w, y), c = I(x + w, y + d), e = I(x, y + d);
  return `<polygon points="${P([e, c, up(c, h), up(e, h)])}" fill="${left}"/><polygon points="${P([b, c, up(c, h), up(b, h)])}" fill="${right}"/><polygon points="${P([up(a, h), up(b, h), up(c, h), up(e, h)])}" fill="${top}"/>`;
}

export const rightWall = (x0, x1, h0, h1) => P([up(I(x0, 0), h0), up(I(x1, 0), h0), up(I(x1, 0), h1), up(I(x0, 0), h1)]);
export const leftWall = (y0, y1, h0, h1) => P([up(I(0, y0), h0), up(I(0, y1), h0), up(I(0, y1), h1), up(I(0, y0), h1)]);

export function floorShadow(x, y, w, d) {
  const outer = [I(x - .08, y - .06), I(x + w + .12, y - .06), I(x + w + .12, y + d + .16), I(x - .08, y + d + .16)];
  const contact = [I(x, y), I(x + w, y), I(x + w, y + d), I(x, y + d)];
  return `<g fill="#203B37" pointer-events="none"><polygon points="${P(outer)}" opacity=".14"/><polygon points="${P(contact)}" opacity=".13"/></g>`;
}

const color = value => /^#[0-9a-f]{6}$/i.test(value || '') ? value : null;
const palette = (item, fallback) => fallback.map((value, i) => color(item?.palette?.[i]) || value);
const stamp = item => item ? `data-office-slot="${item.slot.replace(/[^\w-]/g, '')}" data-office-item="${item.id.replace(/[^\w-]/g, '')}"` : '';
let svgId = 0;
export const officeSvgId = () => `office-art-${++svgId}`;

export function officeEquipment(catalog, equipped) {
  const items = new Map((catalog?.items || []).map(item => [item.id, item]));
  return Object.fromEntries(Object.entries(catalog?.defaults || {}).map(([slot, starter]) => {
    const selected = items.get(equipped?.[slot]);
    return [slot, selected?.slot === slot ? selected : items.get(starter)];
  }));
}

export function floorPattern(item, id) {
  const [base, seam, shade, detail] = palette(item, ['#CDA97E', '#B88F63', '#BFA078', '#E6C795']);
  if (item?.style === 'terrazzo') {
    return `<pattern id="${id}" width="46" height="23" patternUnits="userSpaceOnUse" patternTransform="translate(500 168)">
      <path d="M0 0h46v23H0z" fill="${base}"/><path d="M0 0h46M0 23h46M46 0v23" stroke="${seam}" stroke-width="1"/>
      <path d="m5 7 3-2 2 4-4 1zm26-3 5 1-2 3-5-1zm5 11 2-2 4 3-4 1zm-13 3 2-1 2 3-3 1z" fill="${shade}"/>
      <path d="m16 8 4 1-1 3-4-1zm8-5 2-1 2 2-2 2zm-15 13 3-2 3 3-4 2z" fill="${detail}"/>
    </pattern>`;
  }
  if (item?.style === 'parquet') {
    return `<pattern id="${id}" width="46" height="46" patternUnits="userSpaceOnUse" patternTransform="translate(500 168)">
      <path d="M0 0h46v46H0z" fill="${base}"/><path d="M0 0l23 11.5v11.5L0 11.5zM23 23l23-11.5V23L23 34.5zM0 34.5l23 11.5H0z" fill="${shade}"/>
      <path d="M23 0h23L23 11.5zM0 23l23 11.5V46L0 34.5zM23 23l23-11.5V0L23 11.5zM23 46l23-11.5V46z" fill="${detail}"/>
      <path d="M0 0l23 11.5L46 0M0 11.5 23 23l23-11.5M0 23l23 11.5L46 23M0 34.5 23 46l23-11.5M23 0v46" fill="none" stroke="${seam}" stroke-width=".75"/>
    </pattern>`;
  }
  return `<pattern id="${id}" width="46" height="23" patternUnits="userSpaceOnUse" patternTransform="translate(500 168)">
    <path d="M0 0h46v23H0z" fill="${base}"/><path d="M0 0l46 23M0 11.5 23 23M23 0l23 11.5M11.5 5.75l11.5-5.75m0 11.5-11.5 5.75m23 0 11.5-5.75" fill="none" stroke="${seam}" stroke-width=".85"/>
    <path d="M5 6l12 6m12-7 11 5m-13 9 5 2m-29-6 7 3m26-1 6 3" fill="none" stroke="${shade}" stroke-width=".83"/>
  </pattern>`;
}

export function room({ wallL, wallR, floor, walls, floorItem, detailed = Boolean(walls) }) {
  const [left, right, trim, cornice] = palette(walls, [wallL, wallR, '#2C9A73', '#1F7A5A']);
  const f = [I(0, 0), I(9, 0), I(9, 9), I(0, 9)];
  const front = [f[1], f[2], f[3]];
  let detail = '';
  if (walls?.style === 'sage') {
    detail = `<polygon points="${leftWall(0, 9, 38, 44)}" fill="${trim}"/><polygon points="${rightWall(0, 9, 38, 44)}" fill="${trim}"/>`;
  }
  if (walls?.style === 'panel') {
    detail = Array.from({ length: 22 }, (_, i) => {
      const a = 0.1 + (i % 11) * 0.81;
      const points = (i < 11 ? leftWall : rightWall)(a, a + 0.09, 8, 173);
      const groove = i < 11 ? leftWall(a + .1, a + .13, 8, 173) : rightWall(a + .1, a + .13, 8, 173);
      return `<polygon points="${points}" fill="${trim}" opacity=".72"/><polygon points="${groove}" fill="#151F26" opacity=".48"/>`;
    }).join('');
  }
  const shade = detailed ? officeSvgId() : '';
  return `${detailed ? `<defs><linearGradient id="${shade}" x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" stop-color="#FFF8DE" stop-opacity=".21"/><stop offset=".45" stop-color="#FFF8DE" stop-opacity="0"/>
      <stop offset="1" stop-color="#1C3935" stop-opacity=".16"/>
    </linearGradient></defs>` : ''}<g ${stamp(walls)}>
    <polygon points="${leftWall(0, 9, 0, 175)}" fill="${left}"/>
    <polygon points="${rightWall(0, 9, 0, 175)}" fill="${right}"/>
    ${detail}
    ${detailed ? `<polygon points="${leftWall(0, 9, 0, 175)}" fill="url(#${shade})"/><polygon points="${rightWall(0, 9, 0, 175)}" fill="url(#${shade})"/>
      <polygon points="${leftWall(0, 9, 0, 9)}" fill="${trim}" opacity=".82"/><polygon points="${rightWall(0, 9, 0, 9)}" fill="${trim}" opacity=".82"/>
      <polyline points="${P([up(I(0, 9), 9), up(I(0, 0), 9), up(I(9, 0), 9)])}" fill="none" stroke="#FFF8DE" stroke-opacity=".43" stroke-width="1.2"/>` : ''}
    <polygon points="${P([up(I(0, 9), 175), up(I(0, 0), 175), up(I(9, 0), 175), up(I(9, 0), 183), up(I(0, 0), 183), up(I(0, 9), 183)])}" fill="${cornice}"/>
  </g>${detailed ? `<polygon points="${P([...front, ...[...front].reverse().map(([x, y]) => [x, y + 9])])}" fill="${cornice}"/>` : ''}
  <polygon ${stamp(floorItem)} points="${P(f)}" fill="${floor}"/>
  ${detailed ? `<polyline points="${P(front)}" fill="none" stroke="#FFF8E3" stroke-opacity=".52" stroke-width="1.6"/>` : ''}
  <polyline points="${P([I(0, 9), I(0, 0), I(9, 0)])}" fill="none" stroke="${trim}" stroke-width="7"/>`;
}

const at = (x, y, height, art) => {
  const [px, py] = up(I(x, y), height);
  return `<g transform="translate(${px} ${py})">${art}</g>`;
};

const deskTop = (x, y, w, d, height, colors) =>
  `<g transform="translate(0 ${7 - height})">${box(x, y, w, d, 7, ...colors)}</g>`;

function desk(item) {
  const [top, face, side, detail] = palette(item, ['#F6E7CF', '#D9C3A0', '#C4A97F', '#897756']);
  const surface = [top, face, side];
  const shadow = floorShadow(3.22, 3.45, 2.92, 1.18);
  if (item?.style === 'standing') {
    return shadow + [3.33, 5.71].map(x =>
      box(x, 3.44, .23, 1.16, 5, face, side, detail)
      + box(x + .02, 3.94, .19, .23, 28, side, detail, face)).join('')
      + deskTop(3.19, 3.37, 2.96, 1.34, 33, surface)
      + at(3.19, 3.37, 33, `<path d="m8 7 125 62-54 27" fill="none" stroke="#FFF4D9" stroke-width="1.1" opacity=".66"/>
        <path d="m26 18 70 35m-44-31 60 30" fill="none" stroke="${face}" stroke-width="1.1" opacity=".46"/>`)
      + at(5.76, 4.72, 32, `<path d="m-11-3 19 9v8l-19-9z" fill="${detail}"/><path d="m-8 2 7 4" stroke="#BFE6C0" stroke-width="1.2"/><circle cx="4" cy="8" r="1.2" fill="#F9DBA2"/>`);
  }
  if (item?.style === 'executive') {
    const bank = x => box(x, 3.49, .72, 1.23, 27, top, face, side)
      + at(x, 4.73, 26, `<path d="m2 1 29 14v20l-29-14z" fill="${side}" opacity=".46"/>
        <path d="m3 8 26 13m-26-6 26 13" stroke="${top}" stroke-width="1.2"/>
        <path d="m12 9 10 5m-10 2 10 5m-10 2 10 5" stroke="${detail}" stroke-width="1.6" stroke-linecap="round"/>`);
    return shadow + box(3.31, 3.55, 2.65, .18, 26, top, face, side)
      + bank(3.19) + bank(5.45) + deskTop(3.05, 3.35, 3.2, 1.48, 34, surface)
      + at(3.05, 3.35, 34, `<path d="m6 5 128 64-49 24-128-64z" fill="none" stroke="${detail}" stroke-width="1.15"/>
        <path d="m6 12 103 51m-116-46 105 53m-116-46 104 52m-114-47 105 52" stroke="${side}" stroke-width=".92" opacity=".48"/>
        <path d="m15 43 40 20-20 10-40-20z" fill="${side}" opacity=".68"/>`);
  }
  return shadow + [3.35, 5.71].map(x => box(x, 3.53, .2, 1.01, 24, top, face, side)).join('')
    + box(3.55, 3.52, 2.18, .16, 19, top, face, side) + deskTop(3.2, 3.4, 2.9, 1.3, 30, surface)
    + at(3.2, 3.4, 30, `<path d="m8 7 116 58-43 22" fill="none" stroke="#FFF9E6" stroke-width="1.12" opacity=".76"/>
      <path d="m17 22 68 33m-87-26 80 40m-94-31 68 34" fill="none" stroke="${detail}" stroke-width=".8" opacity=".28"/>`);
}

function chair(item) {
  const [top, face, side, detail] = palette(item, ['#5B9079', '#3B6356', '#2B5147', '#A9D1BF']);
  if (!item || item.style === 'stool') {
    return floorShadow(4.05, 5.17, .85, .65)
      + [[4.13,5.25],[4.13,5.65],[4.72,5.25],[4.72,5.65]].map(([x,y]) => box(x, y, .12, .13, 16, side, side, face)).join('')
      + deskTop(4.05, 5.17, .85, .65, 21, [top, face, side])
      + at(4.05, 5.17, 21, `<path d="m6 3 27 14-22 11" fill="none" stroke="${detail}" stroke-width="1.2" opacity=".78"/>`);
  }
  const leather = item.style === 'executive';
  return at(4.58, 5.45, 0, `<ellipse cy="1" rx="26" ry="9" fill="#182D25" opacity=".2"/>
    <path d="M0-19V-4m0 1-19-4m19 4 18 2m-18-2-8 9m8-9 11-11" stroke="${side}" stroke-width="5" stroke-linecap="round"/>
    <path d="M-21-5h4M16 1h4m-30 6h4" stroke="${side}" stroke-width="5" stroke-linecap="round"/>
    <path d="M-6-20v-24" stroke="${side}" stroke-width="6"/>
    ${leather ? `<path d="m-23-24 2-36q2-10 12-7l19 9q6 3 7 12l1 31z" fill="${side}"/><path d="m-19-25 1-34q2-6 8-4l19 9q4 2 4 9l2 28z" fill="${face}" stroke="${detail}" stroke-width="1.2"/>
      <path d="m-17-55 27 13m-28 2 30 15m-25-24-1 16m20-7 1 16" stroke="${detail}" stroke-width="1" opacity=".76"/>
      <path d="m-13-61 20 10 1 5-22-10z" fill="${top}"/>`
      : `<path d="m-19-22 2-28q1-4 5-3l23 10 1 29z" fill="${face}" stroke="${side}" stroke-width="3"/><path d="m-15-45 24 11m-25-5 25 11m-25-5 25 11m-25-5 25 11m-23-32-1 25m8-22v25m8-22v25" stroke="${detail}" stroke-width=".85" opacity=".8"/>`}
    <path d="m-23-20 21-12 26 12-22 12z" fill="${top}" stroke="${side}" stroke-width="2"/><path d="m-23-20 25 12 22-12v5L3-3l-26-12z" fill="${face}"/>
    ${leather ? `<path d="m-20-24 8-4m27 6 8-4" stroke="${detail}" stroke-width="4" stroke-linecap="round"/>` : ''}`);
}

function computer(item) {
  const [top, face, side, detail] = palette(item, ['#C1CCC9', '#829592', '#566A68', '#4B9D81']);
  const style = item?.style || 'compact';
  const tall = style !== 'compact';
  const height = tall ? 55 : 25;
  return at(5.85, 3.62, 33, `<ellipse cx="1" cy="5" rx="26" ry="9" fill="#192F2A" opacity=".22"/>
    <path d="m-11 0-5-6v-${height}l17-9 21 7v${height + 5}L4 8z" fill="${side}"/><path d="m-16 -${height + 6} 17-9 21 7-18 10z" fill="${top}"/>
    <path d="m4 -${height - 2} 18-10v${height + 7}L4 8z" fill="${face}"/>
    <path d="m-12 -${height + 6} 16 6 14-8" fill="none" stroke="#F1F4E1" stroke-width="1.1" opacity=".61"/>
    ${style === 'glass' ? `<path d="m-14-58 16 8V5l-16-9z" fill="#344758" stroke="${detail}" stroke-width="1.2"/>
      <path d="m-13-55 14 7-14 20zM-13-19 1-28v9l-14 13z" fill="#D5EBF1" opacity=".17"/>
      <path d="M-10-45-4-43V-18L-10-20v-12l10 4v17" fill="none" stroke="${detail}" stroke-width="1.7" stroke-linejoin="round"/>
      <ellipse cx="-8" cy="-12" rx="3" ry="4.3" fill="#FCDAA1"/>
      <path d="m7-42 12-6m-12 10 12-6m-12 10 12-6m-12 32 12-6" fill="none" stroke="#E8CBF7" stroke-width="1.18"/>`
      : `<path d="m8 -${height - 4} 10-5m-10 10 10-5m-10 10 10-5" stroke="${side}" stroke-width="1.5"/>
        ${tall ? `<path d="m7-32 12-6v25l-12 6z" fill="${side}" opacity=".72"/><path d="m10-30 6-3m-6 7 6-3m-6 7 6-3m-6 7 6-3" stroke="${top}" stroke-width=".66"/>` : ''}
        <circle cx="14" cy="-3" r="2" fill="${detail}"/>`}
  `);
}

function monitor(item) {
  const [frame, metal, screen, text] = palette(item, ['#304941', '#869D94', '#7DDC9E', '#EDF2DD']);
  const style = item?.style || 'single';
  const panel = (x, y, w, h, round) => `<g transform="translate(${x} ${y})">
    <path d="M${w / 2} ${h}v10m-14 3h28" stroke="${metal}" stroke-width="5" stroke-linecap="round"/>
    <rect width="${w}" height="${h}" rx="${round}" fill="${frame}" stroke="${metal}" stroke-width="1.5"/>
    <rect x="4" y="4" width="${w - 8}" height="${h - 8}" rx="${Math.max(3, round - 3)}" fill="${screen}"/>
    <path d="M8 5H${w - 7}V8H9V${h - 8}H6V9z" fill="${text}" opacity=".35"/>
    <path d="M${w * .6} 6h${w * .16}L${w * .41} ${h - 6}h-${w * .16}z" fill="${text}" opacity=".13"/>
    <path d="M12 14h${w * .33}m-${w * .33} 8h${w * .53}m-${w * .53} 8h${w * .42}" stroke="${frame}" stroke-width="3.1" stroke-linecap="round" opacity=".61"/>
    <path d="m${w - 23} ${h - 14} 4 4 7-8" stroke="${text}" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  </g>`;
  const panels = style === 'dual' ? panel(-74, -64, 69, 48, 6) + panel(0, -68, 61, 43, 6)
    : style === 'curved' ? panel(-72, -67, 140, 50, 16) : panel(-54, -75, 105, 61, 8);
  return at(4.53, 3.91, 32, `<ellipse cy="17" rx="57" ry="9" fill="#203B37" opacity=".15"/>${panels}<path d="M-37 14H29l15 8h-67z" fill="${metal}" stroke="${frame}" stroke-width="1"/><path d="M-28 17h59m-54 2h59" stroke="${text}" stroke-width="1.25" opacity=".68"/>`);
}

function lighting(item) {
  const [shade, edge, stem, light] = palette(item, ['#CCC7A9', '#8F8B77', '#535E50', '#FFF1BD']);
  if (item?.style === 'task') {
    return at(3.42, 3.52, 34, `<ellipse cx="9" cy="-2" rx="25" ry="11" fill="${light}" opacity=".26"/><ellipse rx="12" ry="4" fill="${stem}"/><path d="M0 0-4-24 10-48l22 8" stroke="${edge}" stroke-width="4.5" stroke-linejoin="round" fill="none"/><circle cx="-4" cy="-24" r="4" fill="${stem}"/><path d="m26-44 10-2 11 13-21 1z" fill="${shade}" stroke="${stem}"/><path d="m26-34 21 1" stroke="${light}" stroke-width="2.8"/>`);
  }
  const arc = item?.style === 'arc';
  return at(7.87, 2.86, 0, `<ellipse cx="${arc ? -37 : -12}" cy="-2" rx="${arc ? 57 : 38}" ry="19" fill="${light}" opacity=".26"/>
    <ellipse cx="${arc ? -40 : -8}" cy="-2" rx="${arc ? 38 : 26}" ry="11" fill="${light}" opacity=".32"/>
    <ellipse rx="24" ry="8" fill="${stem}"/><path d="${arc ? 'M0-2v-72q0-60-52-54' : 'M0-2v-91'}" stroke="${edge}" stroke-width="${arc ? 6 : 4}" fill="none" stroke-linecap="round"/>
    ${arc ? `<path d="M-75-106q-4-29 23-29t27 29z" fill="${shade}" stroke="${edge}" stroke-width="1.5"/><ellipse cx="-50" cy="-106" rx="25" ry="7" fill="${light}"/><path d="m-68-114 19-15" stroke="${light}" opacity=".6" stroke-width="2"/>`
      : `<path d="M-13-105h26l7 25h-40z" fill="${shade}" stroke="${edge}" stroke-width="1.5"/><ellipse cy="-80" rx="20" ry="5" fill="${light}"/>`}
  `);
}

function plants(item, paired = true) {
  const [pot, side, leaf, vein] = palette(item, ['#D18662', '#9B5948', '#3C8B66', '#7DB47F']);
  const style = item?.style || 'fern';
  const ficus = style === 'ficus';
  const big = style !== 'fern';
  const foliage = (size = 1) => `<g transform="scale(${size})">
    <ellipse cy="1" rx="21" ry="7" fill="#162F26" opacity=".22"/><path d="M-18-23h36L11 0h-22z" fill="${pot}"/><path d="M0-23h18L11 0H0z" fill="${side}" opacity=".62"/>
    <ellipse cy="-23" rx="18" ry="6" fill="${side}"/><ellipse cy="-24" rx="13" ry="3" fill="#554139"/>
    <path d="M-15-17q11 6 28 1m-25 7q8 4 22 1" fill="none" stroke="#F3E9CB" stroke-width="1.15" opacity=".56"/>
    <path d="M0-24v-${big ? 64 : 34}m0 27-16-11m16 22 17-12" stroke="${vein}" fill="none" stroke-width="2.3" stroke-linecap="round"/>
    ${ficus ? `<ellipse cx="-11" cy="-59" rx="14" ry="8" fill="${leaf}" transform="rotate(23 -11 -59)"/><ellipse cx="14" cy="-69" rx="16" ry="9" fill="${vein}" transform="rotate(-23 14 -69)"/><ellipse cx="-4" cy="-82" rx="13" ry="8" fill="${leaf}" transform="rotate(22 -4 -82)"/><ellipse cx="12" cy="-90" rx="10" ry="6" fill="${vein}" transform="rotate(-23 12 -90)"/>`
      : style === 'monstera' ? `<path d="M0-58q-20-1-26-17-2-14 8-12l3 7 2-7q13 4 13 29zM0-66q4-26 24-23l-2 6 7-4q7 13-3 20l-7-2 3 5q-15 6-22-2zM-1-72q-15-17-9-27l6 4-1-8q14-3 18 9l-7 5 8-1q-2 14-15 18z" fill="${leaf}"/><path d="M0-58-20-81M0-66l22-16M-1-72l2-24" stroke="${vein}" stroke-width="2" stroke-linecap="round"/>`
        : `<path d="m0-31q-15-11-25-11 1-10 9-9 13 1 16 20zm1-7q4-21 23-19 6 11-9 13zm0-8q-8-18 2-26 10 7-2 26z" fill="${leaf}"/><path d="m0-32-18-14m19 8 18-12M1-46l2-17" stroke="${vein}" stroke-width="1.3" fill="none"/>`}
  </g>`;
  return (paired ? at(0.7, 8.15, 0, foliage(.8)) : '') + at(8.35, 8.15, 0, foliage());
}

function shelves(item) {
  const [top, face, side, trim] = palette(item, ['#A8764D', '#855937', '#A3744D', '#6F4A33']);
  const cabinet = item?.style === 'cabinet', open = item?.style === 'open';
  const h = cabinet ? 145 : open ? 118 : 128;
  const partitions = [25, 62, 96].map(n => `<polygon points="${P([up(I(.9, 1), n), up(I(.9, 3), n), up(I(.9, 3), n + 4), up(I(.9, 1), n + 4)])}" fill="${trim}"/>`).join('');
  const books = ['#E7A995', '#E3C47B', '#96BDD0', '#9EC3A4', '#B6A2D8', '#C9856D', '#92B0BB', '#DDC699'].map((c, i) => {
    const y = 1.12 + i % 4 * .42, z = (i < 4 ? 29 : 66);
    return `<polygon points="${P([up(I(.91, y), z), up(I(.91, y + .24), z), up(I(.91, y + .24), z + 18 + i % 3 * 3), up(I(.91, y), z + 18 + i % 3 * 3)])}" fill="${c}"/>`;
  }).join('');
  return box(.12, 1, .77, 2, h, top, face, side) + partitions + books
    + (open ? at(.95, 1, 96, `<path d="m-8-16-16-8-18 9 16 8z" fill="${trim}"/><path d="m-8-16-18 9v9l18-9z" fill="${face}"/><path d="m-26 2-16-8v-9l16 8z" fill="${top}"/>`)
      : cabinet ? `<polygon points="${P([up(I(.92, 1.08), 26), up(I(.92, 2.94), 26), up(I(.92, 2.94), 138), up(I(.92, 1.08), 138)])}" fill="#9DD8E0" fill-opacity=".26" stroke="${trim}" stroke-width="3"/>
        ${at(.94, 2.01, 82, `<path d="M0-51V54m-7-45v9m14-16v9" stroke="${trim}" stroke-width="2" stroke-linecap="round"/>`)}` : '');
}

function decor(item) {
  const [fill, frame, art, accent] = palette(item, ['#BC906B', '#775842', '#F2DBAA', '#769B82']);
  const frameAt = (a, b, low, high, paper) => `<polygon points="${leftWall(a, b, low, high)}" fill="${paper}" stroke="${frame}" stroke-width="3"/>`;
  const style = item?.style || 'notice';
  if (style === 'prints') return frameAt(3.75, 4.65, 107, 154, fill) + frameAt(4.78, 5.76, 107, 154, fill)
    + at(0, 4.24, 126, `<path d="m11-10-21 10v12L11 2zm-21 10 9 4m1-14v15m-11 6 22-11m-51-10 12 2-12 20-12-4z" fill="none" stroke="${art}" stroke-width="1.6" stroke-linejoin="round"/>`);
  if (style === 'gallery') return frameAt(3.7, 4.36, 112, 151, fill) + frameAt(4.48, 5.17, 107, 154, fill) + frameAt(5.3, 5.88, 112, 151, fill)
    + at(0, 4.8, 133, `<path d="m42-24-17 13 19 2z" fill="${art}"/><ellipse rx="8" ry="11" transform="rotate(22)" fill="${accent}"/><path d="m-28 7-17 10v10l17-10" fill="${art}"/>`);
  return frameAt(3.85, 5.62, 108, 146, fill)
    + `<polygon points="${leftWall(4.03, 4.49, 118, 138)}" fill="${art}"/><polygon points="${leftWall(4.77, 5.32, 113, 134)}" fill="${accent}"/>
    ${at(0, 4.36, 133, `<circle r="2.2" fill="${frame}"/><path d="m-4 8 12-6m-12 10 9-4" stroke="${frame}" stroke-width="1.05"/>`)}`;
}

function sofa(item) {
  const [top, face, side, trim] = palette(item, ['#709281', '#497162', '#34564C', '#9AB6A3']);
  const style = item?.style || 'bench';
  const shadow = floorShadow(6.42, 6.02, 2.25, 1.21);
  if (style === 'bench') return floorShadow(6.63, 6.4, 1.76, .64)
    + box(6.71, 6.51, 1.6, .54, 15, top, side, face)
    + deskTop(6.6, 6.38, 1.8, .74, 21, [top, face, side])
    + at(6.6, 7.12, 19, `<path d="m5 2 72 36" stroke="${trim}" stroke-width="1.5"/>`);
  const leather = style === 'leather';
  return shadow + box(6.46, 6.1, 2.12, 1.02, 7, trim, side, face)
    + box(6.4, 5.98, 2.24, .33, leather ? 57 : 49, top, face, side) + box(6.4, 6.23, 2.24, 1, 23, top, face, side)
    + box(6.4, 6.29, .25, .92, 38, top, face, side) + box(8.39, 6.29, .25, .92, 38, top, face, side)
    + at(6.64, 6.29, 22, `<path d="m2 0 79 39-35 18-79-39z" fill="${trim}" opacity=".55"/><path d="m40 20-34 17" stroke="${side}" stroke-width="1.4"/>
      ${leather ? `<path d="m4-22 76 38m-71-41v10m13-3v10m13-3v10m13-3V7m13-3v10m13-3v10" stroke="${trim}" stroke-width="1.25" fill="none"/>
        <path d="m-27 21 74 37 37-19" stroke="${trim}" stroke-width="2" fill="none"/>
        <path d="m11-21q4-3 9-1l14 7-1 13q-2 3-6 2l-15-8z" fill="#B69465" stroke="${face}" stroke-width="1.2"/>
        <path d="m15-19 16 8m-17 2 15 7" stroke="#E5C29A" stroke-width=".8" opacity=".7"/>`
        : `<path d="m11-17 18 6-2 18-18-7zM60 7l16 7v17l-15-7z" fill="${trim}" stroke="${face}" stroke-width="1.4"/>
        <path d="m12-13 14 6m-14-2 14 6m37 14 11 5m-11-1 11 5" stroke="#FFF5DB" stroke-width=".74" opacity=".64"/>`}
    `);
}

const DRAW = { desk, chair, computer, monitor, lighting, plants, shelves, decor, sofa };
const FRAMING = {
  desk: '404 267 244 169', chair: '403 325 98 102', computer: '572 276 64 97',
  monitor: '444 245 163 120', lighting: '672 301 93 139', plants: '475 437 73 126',
  shelves: '353 35 157 237', decor: '221 91 118 112', sofa: '442 384 198 167',
  floor: '-8 9 196 87', walls: '30 -69 940 714',
};
const LAMP_FRAMING = { task: '473 236 76 74', arc: '626 269 139 173' };

export function officeArt(slot, item) {
  return `<g ${stamp(item)}>${DRAW[slot](item)}</g>`;
}

export function officeItemSvg(item) {
  const floor = officeSvgId();
  const view = (item.slot === 'lighting' ? LAMP_FRAMING[item.style] : null) || FRAMING[item.slot];
  if (!view) return '';
  const art = item.slot === 'floor'
    ? `<defs>${floorPattern(item, floor)}</defs><path d="M5 53l44-32h82l44 32-44 31H49z" fill="url(#${floor})" stroke="#9DAB9D" stroke-width="2"/>`
    : item.slot === 'walls' ? room({ walls: item, floor: '#CFB793' })
      : item.slot === 'plants' ? plants(item, false) : officeArt(item.slot, item);
  return `<svg class="office-item-svg" viewBox="${view}" aria-hidden="true" focusable="false" style="overflow:hidden">${art}</svg>`;
}
