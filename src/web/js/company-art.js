// The shared company areas use the same isometric grid and materials as the office.
import { box, floorPattern, floorShadow, isoPoint, leftWall, officeArt, officeEquipment, officeItemSvg,
  officeSvgId, pointList, raise, rightWall, room } from './office-art.js';

const I = isoPoint, P = pointList, up = raise;
const ROOM_VIEW = '62 -28 876 626';

const FINISHES = {
  workstations: ['#DEE9DF', '#ECF1E5', '#B2AD91', '#9B947A'],
  technology: ['#BCCCD1', '#DEE9EA', '#92A6A7', '#788E91'],
  facilities: ['#E7DDD0', '#F3E9D7', '#BDA98E', '#AA977B'],
  meetings: ['#D3DFDF', '#EAF0EA', '#9DADA4', '#8A9B90'],
  reception: ['#EEE3D2', '#FBF1DF', '#C2AD90', '#AF997F'],
  environment: ['#EFE6D2', '#F8F1E2', '#CDA97E', '#B88F63'],
};

function at(x, y, h, art) {
  const [px, py] = up(I(x, y), h);
  return `<g transform="translate(${px} ${py})">${art}</g>`;
}

function shift(x, y, art) {
  return `<g transform="translate(${(x - y) * 46} ${(x + y) * 23})">${art}</g>`;
}

function material(item, defaults) {
  return defaults.map((value, i) => {
    const color = item?.palette?.[i];
    return /^#[0-9a-f]{6}$/i.test(color || '') ? color : value;
  });
}

function fixture(item, art) {
  if (!item) return art;
  const stamp = value => String(value).replace(/[^\w-]/g, '');
  return `<g data-office-slot="${stamp(item.slot)}" data-office-item="${stamp(item.id)}">${art}</g>`;
}

const polygon = (points, fill) => `<polygon points="${points}" fill="${fill}"/>`;
const face = (a, b, y, low, high) =>
  P([up(I(a, y), low), up(I(b, y), low), up(I(b, y), high), up(I(a, y), high)]);

function carpet(x, y, width, depth, base, trim) {
  const outline = pad => P([I(x + pad, y + pad), I(x + width - pad, y + pad), I(x + width - pad, y + depth - pad), I(x + pad, y + depth - pad)]);
  return `<polygon points="${outline(0)}" fill="${base}"/>
    <polygon points="${outline(.12)}" fill="none" stroke="${trim}" stroke-width="1.25" opacity=".8"/>`;
}

function windows(x, count = 3) {
  return Array.from({ length: count }, (_, i) => {
    const a = x + i * 1.53, b = a + 1.39;
    return `${polygon(rightWall(a - .048, b + .06, 57, 149), '#779287')}
      <polygon points="${rightWall(a, b, 62, 148)}" fill="#A4D7DC" stroke="#52877B" stroke-width="4"/>
      ${polygon(rightWall(a + .07, b - .07, 68, 96), '#6AAB91')}
      ${polygon(rightWall(a + .15, b - .15, 134, 139), '#E7F5E9')}
      <polygon points="${P([up(I(a + .13, 0), 67), up(I(a + .27, 0), 67), up(I(b - .18, 0), 144), up(I(b - .32, 0), 144)])}" fill="#EFF6D7" opacity=".25"/>`;
  }).join('');
}

function gridFloor(base, seam, id) {
  return `<pattern id="${id}" width="46" height="23" patternUnits="userSpaceOnUse" patternTransform="translate(500 168)">
    <path d="M0 0h46v23H0z" fill="${base}"/>
    <path d="M0 0l46 23M0 23 46 0" fill="none" stroke="${seam}" stroke-width=".78"/>
    <path d="m1 22 22-11 21 11" fill="none" stroke="#FFFFED" stroke-width=".62" stroke-opacity=".22"/>
  </pattern>`;
}

function workstations(gear) {
  const stationery = at(3.49, 4.24, 34, `<path d="m-7 0 16 8-11 6-16-8z" fill="#E8E8D0" stroke="#6D887A" stroke-width=".65"/>
    <path d="m-12 5 10 5m-8-7 10 5" fill="none" stroke="#779389" stroke-width=".8"/>`)
    + at(5.83, 3.64, 34, '<path d="M-5-12h10L4 0h-8z" fill="#759889"/><ellipse cy="-12" rx="5" ry="2" fill="#435C54"/><path d="M-2-12l-2-7m4 7 3-10m-1 10 4-5" stroke="#E4CB97" stroke-width="1.2"/>');
  const pod = officeArt('desk', gear.desk) + officeArt('monitor', gear.monitor) + stationery + officeArt('chair', gear.chair);
  return `${windows(2.1, 4)}
    ${polygon(leftWall(2, 4.65, 73, 138), '#688A74')}
    ${polygon(leftWall(2.13, 4.52, 80, 131), '#D5E4D1')}
    ${['#A8C793', '#E8C08A', '#9EBFBA', '#D6B6A1'].map((color, i) => polygon(leftWall(2.32 + .5 * i, 2.65 + .5 * i, 93, 113 + 8 * (i % 2)), color)).join('')}
    ${carpet(1.02, 2.1, 3.28, 2.5, '#8CA89A', '#CFE1CD')}
    ${carpet(4.68, 2.83, 3.25, 2.5, '#8CA89A', '#CFE1CD')}
    ${floorShadow(5.2, 7.7, 2.45, .65)}${box(5.2, 7.7, 2.45, .65, 29, '#DDD7C4', '#8B927C', '#9D9F87')}
    ${at(5.2, 8.36, 22, '<path d="m15 6 16 8m16 8 16 8m13 7 16 8" stroke="#68796E" stroke-width="1.6" stroke-linecap="round"/>')}
    ${shift(-2.05, -1.15, pod)}
    ${shift(1.75, -.5, pod)}
    ${officeArt('plants')}`;
}

function infrastructure(item) {
  const [top, faceColor, side, indicator] = material(item, ['#C1CCC9', '#829592', '#566A68', '#4B9D81']);
  const compact = item?.style === 'compact', glass = item?.style === 'glass';
  const count = compact ? 1 : glass ? 3 : 2;
  const height = compact ? 59 : glass ? 132 : 108;
  const spacing = compact ? 2 : 1.65;
  const width = compact ? 1.75 : 1.36;
  const start = 1.65, y = 1.05, d = .91;
  const racks = Array.from({ length: count }, (_, rack) => {
    const x = start + rack * spacing, front = y + d + .015;
    const bays = Array.from({ length: compact ? 3 : 6 }, (_, index) => {
      const z = height - 23 - index * (compact ? 12 : 14);
      return polygon(face(x + .1, x + width - .1, front, z - 6, z + 4), glass ? '#3A435B' : '#263D48')
        + polygon(face(x + .14, x + width - .14, front + .001, z + 2.6, z + 3.3), top)
        + polygon(face(x + .24, x + .72, front + .001, z - 2.1, z - .4), glass ? '#617092' : '#496272')
        + polygon(face(x + .98, x + 1.1, front + .001, z - .3, z + 2.2), indicator)
        + polygon(face(x + 1.14, x + 1.24, front + .001, z - .3, z + 2.2), '#B9E3D0');
    }).join('');
    return box(x, y, width, d, height, top, faceColor, side) + bays
      + polygon(face(x + .09, x + width - .09, front, height - 13, height - 8), glass ? indicator : '#A4BCBB')
      + at(x + width, y + .24, height - 15, `<path d="m-2 0-22 11m22-5-22 11m22-5-22 11" stroke="${top}" stroke-width="1.1" opacity=".74"/>`)
      + (glass ? `<polygon points="${face(x + .035, x + width - .035, front + .005, 9, height - 9)}" fill="#A9B3D9" fill-opacity=".12" stroke="${indicator}" stroke-width="1.75"/>
        ${polygon(face(x + .1, x + .24, front + .01, 11, height - 12), indicator)}` : '');
  }).join('');
  const trunk = box(start - .2, .88, width + spacing * (count - 1) + .4, 1.24, 5, '#656F78', '#4B5D65', '#52646E');
  return fixture(item, floorShadow(start - .2, .88, width + spacing * (count - 1) + .4, 1.24) + trunk + racks);
}

function technology(gear) {
  return `${polygon(leftWall(1.3, 5.2, 61, 143), '#69878E')}
    ${polygon(leftWall(1.48, 5.02, 69, 135), '#294C58')}
    ${[2.15, 3.2, 4.25].map(y => polygon(leftWall(y, y + .33, 100, 112), '#85BBB5')).join('')}
    <polyline points="${P([up(I(0, 2), 87), up(I(0, 3.1), 87), up(I(0, 3.1), 111), up(I(0, 4.5), 111), up(I(0, 4.5), 92)])}" fill="none" stroke="#9ED7C7" stroke-width="2.3"/>
    ${[2.3, 3.8, 5.3, 6.8].map(x => polygon(rightWall(x, x + .045, 16, 164), '#779092')).join('')}
    ${carpet(1.3, .64, 5.46, 1.8, '#798E91', '#BDCAA4')}
    ${infrastructure(gear.computer)}
    <polyline points="${P([I(3.1, 2.15), I(3.1, 4.04), I(5.12, 4.04), I(5.35, 4.92)])}" fill="none" stroke="#42666D" stroke-width="2.3" stroke-dasharray="4 5"/>
    ${floorShadow(5.35, 4.92, 2.64, .88)}
    ${box(5.35, 4.92, 2.64, .88, 39, '#ADC3BE', '#678A86', '#718F91')}
    ${shift(2.32, 1.63, officeArt('monitor'))}
    ${shift(2.18, .99, officeArt('chair'))}`;
}

function kitchenette() {
  const colors = ['#E8DCCB', '#6D9A83', '#5C8879'];
  return `${polygon(rightWall(.84, 5.54, 41, 79), '#A5C3AF')}
    ${Array.from({ length: 10 }, (_, i) => polygon(rightWall(.93 + .46 * i, .95 + .46 * i, 41, 79), '#8FB3A2')).join('')}
    ${polygon(rightWall(.86, 5.52, 59, 60), '#8FB3A2')}
    ${floorShadow(.9, .18, 4.86, 1.19)}
    ${box(.9, .18, 4.86, 1.19, 39, ...colors)}
    <polyline points="${P([up(I(2.52, 1.38), 3), up(I(2.52, 1.38), 35), up(I(4.15, 1.38), 35), up(I(4.15, 1.38), 3)])}" fill="none" stroke="#386354" stroke-width="1.6"/>
    ${at(2.28, .74, 39, `<rect x="-18" y="-35" width="36" height="33" rx="5" fill="#3C554D"/><path d="M-15-28h29v11h-29z" fill="#8EB4A3"/>
      <circle cx="7" cy="-24" r="2" fill="#F2D28D"/><path d="M-7-11h13v8H-7z" fill="#F6E8D4"/><path d="M-12 0h25" stroke="#557F6B" stroke-width="3"/>`)}
    ${[1.46, 2.81, 4.29, 5.2].map(x => at(x, 1.39, 29, '<path d="m-5-2 11 5.5" stroke="#D8DFCB" stroke-width="2" stroke-linecap="round"/>')).join('')}
    ${box(4.22, .43, .84, .63, 42, '#B1C4BB', '#768E87', '#87A29A')}
    ${at(4.29, .45, 42, '<path d="m2 2 28 14-20 10-28-14z" fill="#68847E" stroke="#D2E0D3" stroke-width="1"/>')}
    ${at(4.58, .62, 48, '<path d="M0 8V-6q0-6 7-5l5 3" fill="none" stroke="#658E83" stroke-width="3" stroke-linecap="round"/>')}`;
}

function facilities(gear) {
  const seating = officeArt('sofa', gear.sofa);
  const secondSofa = gear.sofa?.style === 'leather' ? shift(-4.15, -2.05, seating) : '';
  return `${kitchenette()}${windows(6.46, 1)}
    ${carpet(2.43, 4.2, 5.42, 3.71, '#ADBA9A', '#DEE0BE')}
    ${secondSofa}
    ${floorShadow(3.53, 5.24, 1.66, .8)}
    ${box(3.74, 5.36, 1.22, .58, 18, '#E7D7AE', '#9A8768', '#AE9B75')}
    <g transform="translate(0 -17)">${box(3.48, 5.2, 1.72, .87, 5, '#E7D7AE', '#9A8768', '#AE9B75')}</g>
    ${at(4.18, 5.58, 24, '<path d="M-8-7H4v7H-8z" fill="#FCF1D8"/><path d="M4-6q8-1 5 5H4" fill="none" stroke="#F0E2BA" stroke-width="2"/><ellipse cx="-2" cy="-7" rx="6" ry="2" fill="#9E643B"/>')}
    ${shift(-.88, .3, seating)}
    ${officeArt('plants')}`;
}

function presentation(item) {
  const [top, faceColor, side, detail] = material(item, ['#A8764D', '#855937', '#A3744D', '#6F4A33']);
  const full = item?.style === 'cabinet', display = item?.style === 'open';
  const a = full ? 1.42 : 1.55, b = full ? 6.96 : display ? 6.0 : 4.4;
  const low = full ? 63 : 70, high = full ? 154 : display ? 151 : 132;
  const surface = full ? '#9DD5D7' : display ? '#B9DDDB' : '#FAF1DB';
  const panel = `<polygon points="${rightWall(a, b, low, high)}" fill="${surface}" stroke="${faceColor}" stroke-width="${full ? 6 : 4}"/>
    ${polygon(rightWall(a + .14, b - .14, high - 9, high - 5), '#F0F6E5')}
    ${polygon(rightWall(a + .22, a + 1, high - 24, high - 17), full ? '#478F91' : detail)}
    <polyline points="${P([up(I(a + .25, 0), low + 15), up(I(a + .72, 0), low + 32), up(I(b - .9, 0), low + 27), up(I(b - .25, 0), low + 49)])}" fill="none" stroke="#51889A" stroke-width="3"/>
    ${full ? `<polyline points="${P([up(I(4.2, 0), low + 3), up(I(4.2, 0), high - 3)])}" stroke="${faceColor}" stroke-width="3"/>` : ''}`;
  const consoleDepth = full ? 1 : .72;
  const console = floorShadow(a, .23, b - a, consoleDepth)
    + box(a, .23, b - a, consoleDepth, full ? 50 : 41, top, faceColor, side)
    + Array.from({ length: full ? 4 : 2 }, (_, index) => {
      const start = a + .2 + index * (b - a - .16) / (full ? 4 : 2);
      return polygon(face(start, start + .4, .24 + consoleDepth, 31, 33), detail);
    }).join('');
  const units = full || display ? `${box(b - 1.04, .42, .72, .26, full ? 56 : 49, detail, side, faceColor)}
    ${at(a + .3, .39, 43, '<path d="M-5-3v-9h24v13L6-1z" fill="#455B63"/><circle cx="15" cy="-8" r="2" fill="#96DBBC"/>')}` : '';
  return fixture(item, panel + console + units);
}

function meetings(gear) {
  const seat = (x, y, front) => floorShadow(x, y, .69, .58)
    + box(x + .09, y + .09, .53, .42, 13, '#607A7C', '#445F64', '#527174')
    + box(x, y, .69, .58, 18, '#7C999B', '#577C7D', '#6E8989')
    + box(x, front ? y + .47 : y, .69, .12, 38, '#9EB6B0', '#527276', '#6B8688')
    + at(x, front ? y + .6 : y + .13, 31, '<path d="m6 3 19 10" stroke="#BAD1C8" stroke-opacity=".62" stroke-width="1"/>');
  return `${polygon(leftWall(1.1, 6.7, 85, 145), '#BACECB')}
    ${Array.from({ length: 10 }, (_, i) => polygon(leftWall(1.26 + .52 * i, 1.53 + .52 * i, 89, 142), '#D5E7E1')).join('')}
    ${presentation(gear.shelves)}
    ${carpet(2.27, 2.02, 4.6, 4.24, '#74938D', '#B4C7AF')}
    ${[3, 4.24, 5.48].map(x => seat(x, 2.32, false)).join('')}
    ${floorShadow(2.69, 3.14, 3.83, 1.74)}
    ${box(3.02, 3.47, 2.9, .52, 23, '#8EA098', '#557571', '#68827C')}
    <g transform="translate(0 -23)">${box(2.69, 3.14, 3.83, 1.74, 7, '#DFD9BE', '#7A9184', '#98A291')}</g>
    ${polygon(face(2.81, 6.39, 4.886, 27, 28.2), '#D1BE90')}
    ${[3.26, 4.48, 5.7].map(x => at(x, 3.87, 30, '<path d="m0 0 16 8-12 6-16-8z" fill="#F5E9CE" stroke="#8C9C8C" stroke-width=".75"/><path d="m-4 5 10 5m-6-7 10 5" stroke="#7D9489" stroke-width=".7"/><path d="M17 7v4q4 4 9 0V7" fill="#AEBAB2"/><ellipse cx="21.5" cy="7" rx="4.5" ry="2.1" fill="#E4E8DE"/>')).join('')}
    ${[3, 4.24, 5.48].map(x => seat(x, 5.35, true)).join('')}
    ${officeArt('plants')}`;
}

function branding(item) {
  const [fill, frame, art, accent] = material(item, ['#BC906B', '#775842', '#F2DBAA', '#769B82']);
  const gallery = item?.style === 'gallery', prints = item?.style === 'prints';
  const a = gallery ? 1.35 : 1.85, b = gallery ? 6.6 : prints ? 5.75 : 4.28;
  const low = gallery ? 69 : 82, high = gallery ? 151 : prints ? 143 : 132;
  const logo = (x, h, scale) => at(x, 0, h, `<g transform="scale(${scale})"><path d="m-20 1 11-27 21 9 10 16-23 13z" fill="${frame}"/><path d="m-16-2 17-17 14 6-14 3-9 12z" fill="${art}"/><path d="M-7 3 6-7l10 3L1 8z" fill="${accent}"/></g>`);
  return fixture(item, `<polygon points="${rightWall(a, b, low, high)}" fill="${fill}" stroke="${frame}" stroke-width="${gallery ? 6 : 4}"/>
    ${logo(a + .73, low + (high - low) * .46, gallery ? 1.37 : .8)}
    ${polygon(rightWall(a + 1.48, b - .34, low + 25, low + 31), gallery ? frame : art)}
    ${polygon(rightWall(a + 1.48, b - .6, low + 15, low + 19), accent)}
    ${gallery ? `<polyline points="${P([up(I(a + .14, 0), high - 5), up(I(b - .14, 0), high - 5)])}" stroke="#F7DEAA" stroke-width="3.5"/>
      <polyline points="${P([up(I(a + .14, 0), low + 6), up(I(b - .14, 0), low + 6)])}" stroke="#FFF1C7" stroke-width="2.4"/>`
    : prints ? `<polyline points="${P([up(I(a + 1.53, 0), high - 11), up(I(b - .31, 0), high - 11)])}" stroke="${art}" stroke-width="2"/>` : ''}`);
}

function reception(gear) {
  const style = gear.decor?.style;
  const counter = style === 'gallery' ? ['#E6C795', '#9A7951', '#B28D61']
    : style === 'prints' ? ['#D7E5D9', '#577B83', '#789497'] : ['#E0D4B5', '#8B8A76', '#A9A08B'];
  const trim = style === 'gallery' ? '#E6C795' : '#C7D5B8';
  return `${branding(gear.decor)}
    ${polygon(leftWall(2.1, 6.45, 60, 142), '#A9D4C0')}
    ${[3, 4.1, 5.2].map(y => polygon(leftWall(y, y + .07, 62, 141), '#739E90')).join('')}
    ${polygon(leftWall(2.18, 6.35, 127, 131), '#DBE5CA')}
    ${carpet(3, 4.13, 3.56, 2.69, '#ADBFA3', '#E1D9B3')}
    ${floorShadow(2, 2.6, 3.38, 1.21)}
    ${box(2, 2.6, 3.38, .91, 48, ...counter)}
    ${box(4.57, 2.61, .8, 1.19, 41, ...counter)}
    ${polygon(face(2.12, 4.57, 3.516, 5, 40), counter[2])}
    ${polygon(face(2.14, 4.54, 3.518, 34, 36), trim)}
    ${style === 'gallery' ? Array.from({ length: 14 }, (_, i) => {
      const x = 2.18 + i * .16;
      return polygon(face(x, x + .036, 3.519, 7, 33), '#866448') + polygon(face(x + .04, x + .056, 3.519, 7, 33), '#F2D2A0');
    }).join('') : polygon(face(2.22, 4.46, 3.519, 8, 10), trim)}
    ${box(3.18, 2.86, .51, .28, 52, '#C7D8D0', '#627F77', '#8C9C8C')}
    ${at(3.28, 3.04, 52, '<path d="m-3 2 17 8v-5l-17-8z" fill="#D1DFCE"/><path d="m-2 2 12 6" stroke="#799A85" stroke-width="1"/>')}
    ${shift(.75, -.14, officeArt('sofa'))}
    ${box(5.35, 6.64, .92, .58, 25, '#E1D2B3', '#93856F', '#A1927B')}
    ${officeArt('plants')}`;
}

function environment(gear) {
  const light = officeArt('lighting', gear.lighting);
  return `${windows(1.1, 4)}
    ${polygon(leftWall(2.15, 5.1, 85, 145), '#C4DED0')}
    ${polygon(leftWall(2.28, 4.97, 91, 139), '#94C4B0')}
    ${floorShadow(1.11, 3.15, 1.42, 3.63)}
    ${box(1.11, 3.15, 1.42, 3.63, 24, '#A6A887', '#587863', '#6C8C73')}
    ${box(1.25, 3.3, 1.14, 3.32, 25, '#617861', '#587863', '#6C8C73')}
    ${Array.from({ length: 5 }, (_, i) => at(1.79, 3.55 + i * .62, 26, `<path d="M1 0q-17-11-18-24 13 0 20 19Q3-22 14-30 20-16 1 0z" fill="${i % 2 ? '#579074' : '#75A87A'}"/>
      <path d="M1 0-9-17M1 0 13-21" fill="none" stroke="#A3C393" stroke-width="1" opacity=".8"/>`)).join('')}
    ${floorShadow(2.89, 2.83, 2.92, .91)}
    ${box(2.98, 2.97, 2.72, .62, 24, '#B2B99C', '#718B7D', '#8CA18F')}
    <g transform="translate(0 -24)">${box(2.89, 2.83, 2.92, .91, 7, '#D2C6A6', '#8C9A80', '#A2AD8F')}</g>
    ${at(3.01, 3.7, 29, '<path d="m3 1 118 59" stroke="#F0DBA8" stroke-width="1.5" opacity=".8"/>')}
    ${light}
    ${gear.lighting?.style === 'task' ? shift(1.32, 0, light) : ''}
    ${officeArt('plants', gear.plants)}
    ${box(6.1, 6.49, 1.56, .56, 20, '#C4C4A5', '#869D83', '#9DA78A')}`;
}

const AREA_ART = { workstations, technology, facilities, meetings, reception, environment };

export function companyAreaSvg(catalog, equipped, areaId) {
  const key = Object.hasOwn(AREA_ART, areaId) ? areaId : 'workstations';
  const gear = officeEquipment(catalog, equipped);
  const [wallL, wallR, base, seam] = FINISHES[key];
  const id = officeSvgId();
  const environment = key === 'environment';
  const floor = environment ? floorPattern(gear.floor, id) : gridFloor(base, seam, id);
  return `<svg class="world-svg company-area-svg" viewBox="${ROOM_VIEW}" aria-hidden="true" focusable="false">
    <defs>${floor}</defs>
    ${room({ wallL, wallR, floor: `url(#${id})`, walls: environment ? gear.walls : null, floorItem: environment ? gear.floor : null, detailed: true })}
    ${AREA_ART[key](gear)}
  </svg>`;
}

export function companyItemSvg(item) {
  const profiles = {
    computer: [infrastructure, { compact: '447 159 198 159', tower: '443 106 264 245', glass: '439 78 348 315' }],
    shelves: [presentation, { wood: '502 53 218 259', open: '500 32 295 319', cabinet: '478 21 367 363' }],
    decor: [branding, { notice: '573 65 136 133', prints: '569 50 212 186', gallery: '543 27 280 245' }],
  };
  const profile = profiles[item.slot];
  if (!profile) return officeItemSvg(item);
  const [draw, frames] = profile;
  const frame = frames[item.style] || Object.values(frames)[0];
  return `<svg class="office-item-svg" viewBox="${frame}" aria-hidden="true" focusable="false">${draw(item)}</svg>`;
}
