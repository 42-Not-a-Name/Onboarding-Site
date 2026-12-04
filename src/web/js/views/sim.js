import { S, L, sim, topic, simState, canPlaySim, lockReasons, mandatory, done, save, completeSim, settings, mission, resource, RES, RES_ICON, resColor, resText, simRequirements, cap, fastTrackTarget, simXpFor } from '../state.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { playerFigure } from '../character.js';
import { personSvg, npcLook } from '../pixel-people.js';
import { sprite, place, badge, shade, mix } from '../pixel.js';
import { compose } from '../pixel-scene.js';
import { paintFloor } from '../pixel-office.js';
import { esc, $, $$, rewardOverlay, hexPoints, mentorAvatar, modal, resBar, resChip, reasonText, reqTitle, shuffled, toast } from '../ui.js';
import { go, releaseSimLock } from '../app.js';

// ---------------------------------------------------------------- pixel-art floor plan of the workplace
// Grid units (0…12 × 0…12) keep the scene logic simple; iso() maps them to SVG units on a 3/4 top-down map.
// One map pixel = SK SVG units – the same as the people (figure pixels ×1.3), so everything shares one grid.
export const SK = 2.6;
export const iso = (x, y) => [20 + x * 80, 66 + y * 44];
const PX = (x, y) => [(20 + x * 80 - 20) / SK, (66 + y * 44 + 10) / SK]; // grid → map pixels
const U = (X, Y) => [X * SK / 80, (Y * SK - 76) / 44];                   // map pixels → grid
const ZONES = {
  office: [0, 0, 3.8, 3.8], meeting: [8.2, 0, 12, 3.8], team: [4, 4, 8, 8], production: [0, 8.2, 3.8, 12], hr: [8.2, 8.2, 12, 12],
};
const P = list => list.map(([X, Y]) => U(X, Y));
const SPOTS = {
  office: { you: U(50, 84), cast: P([[84, 62], [104, 86], [22, 86], [70, 44], [112, 58], [76, 90]]) },
  meeting: { you: U(266, 86), cast: P([[356, 70], [342, 46], [282, 46], [338, 92], [306, 94], [312, 46]]) },
  team: { you: U(186, 163), cast: P([[186, 126], [240, 132], [130, 132], [156, 163], [216, 163], [240, 106]]) },
  production: { you: U(56, 214), cast: P([[24, 206], [98, 210], [76, 230], [14, 230], [40, 232], [112, 226]]) },
  hr: { you: U(272, 216), cast: P([[330, 206], [352, 214], [262, 194], [300, 228], [334, 230], [286, 202]]) },
};
const OBJECTS = { 'office:tracker': U(40, 50), 'office:policy': U(104, 50), 'team:calendar': U(146, 104), 'team:policy': U(236, 116) };

export function poly(pts) { return pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' '); }
function zoneLabel(id) { return t('zone_' + id); }

const MAP_W = 370, MAP_H = 240;
const ZONE_FLOOR = {
  office: { style: 'plank', palette: ['#CDA97E', '#B88F63', '#BFA078', '#E6C795'] },
  meeting: { style: 'parquet', palette: ['#9FB3B8', '#86989D', '#B4C6CA', '#8FA3A8'] },
  team: { style: 'terrazzo', palette: ['#CFE3D6', '#B2C9BA', '#9BB8A8', '#E6CBA8'] },
  production: { style: 'terrazzo', palette: ['#B7B9B2', '#9C9E97', '#8B8D86', '#C9B98F'] },
  hr: { style: 'plank', palette: ['#E3C9A8', '#C9AC88', '#D6BA97', '#F0DABA'] },
};
function mapBackground() {
  return sprite('sim-map', MAP_W, MAP_H, p => {
    // building: back wall with windows, corridor floor
    p.rect(0, 0, MAP_W, 30, '#EFE6D2'); p.rect(0, 0, MAP_W, 3, '#1F7A5A'); p.rect(0, 26, MAP_W, 4, '#2C9A73'); p.hl(0, 26, MAP_W, '#4DB38A');
    p.rect(0, 30, MAP_W, MAP_H - 30, '#DCDDD6');
    for (let y = 30; y < MAP_H; y += 12) p.hl(0, y, MAP_W, '#CDCEC6');
    for (let x = 0; x < MAP_W; x += 12) p.vl(x, 30, MAP_H - 30, '#CDCEC6');
    // zones: floor, partition wall face on top (glass), side and bottom edges
    for (const [id, [x0, y0, x1, y1]] of Object.entries(ZONES)) {
      const [X0, Y0] = PX(x0, y0).map(Math.round), [X1, Y1] = PX(x1, y1).map(Math.round);
      paintFloor(p, X0, Y0, X1 - X0, Y1 - Y0, ZONE_FLOOR[id]);
      if (y0 > 0) { // glass partition seen from the front
        const top = Y0 - 12;
        p.rect(X0, top, X1 - X0, 12, '#5C7D74'); p.rect(X0 + 1, top + 2, X1 - X0 - 2, 7, '#BFE3E6');
        for (let x = X0 + 1; x < X1 - 1; x += 9) p.vl(x, top + 2, 7, '#5C7D74');
        p.line(X0 + 4, top + 7, X0 + 8, top + 3, '#FFFFFF'); p.hl(X0, top, X1 - X0, '#7FA197');
      }
      p.rect(X0 - 2, Y0 - (y0 > 0 ? 12 : 0), 2, Y1 - Y0 + (y0 > 0 ? 12 : 0), '#4E6D64'); p.rect(X1, Y0 - (y0 > 0 ? 12 : 0), 2, Y1 - Y0 + (y0 > 0 ? 12 : 0), '#3F5A52');
      const door = Math.round((X0 + X1) / 2);
      p.rect(X0 - 2, Y1, door - 12 - X0 + 2, 3, '#3F5A52'); p.rect(door + 12, Y1, X1 + 2 - door - 12, 3, '#3F5A52');
    }
    // safety marking in production
    const [pa, pb] = [PX(0.2, 9.9), PX(3.6, 9.9)];
    for (let x = Math.round(pa[0]); x < pb[0]; x++) p.rect(x, Math.round(pa[1]), 1, 2, Math.floor(x / 4) % 2 ? '#F4D23C' : '#2B2630');
  }, { ox: 0, oy: 0, pad: 0 });
}
// Compact furniture for the floor plan (people are as tall here as in the office, rooms are smaller).
const OLC = '#2B2630';
const mini = (key, w, h, paint, ox = Math.floor(w / 2), oy = h) => sprite('sim-' + key, w, h, p => { paint(p); p.outline(OLC); }, { ox, oy });
const miniDesk = (w, top = '#F6E7CF', face = '#D9C3A0', leg = '#C4A97F') => mini(`desk:${w}:${top}`, w, 15, p => {
  p.block(0, 0, w, 4, top); p.block(0, 4, w, 3, face); p.block(2, 7, 3, 8, leg); p.block(w - 5, 7, 3, 8, leg); p.rect(6, 7, w - 12, 3, shade(face, -.2));
});
const miniMonitor = (screen = '#7DDC9E') => mini('mon:' + screen, 14, 12, p => {
  p.rect(0, 0, 14, 9, '#304941'); p.rect(1, 1, 12, 6, screen); p.hl(2, 2, 5, '#EDF2DD'); p.hl(2, 4, 8, shade(screen, -.3)); p.rect(6, 9, 2, 2, '#869D94'); p.hl(4, 11, 6, '#869D94');
});
const miniChair = (c, back) => mini(`chair:${c}:${back}`, 10, 14, p => {
  if (back) { p.block(1, 7, 8, 3, shade(c, -.1)); p.vl(2, 10, 4, shade(c, -.4)); p.vl(7, 10, 4, shade(c, -.4)); p.block(1, 0, 8, 8, c); }
  else { p.block(1, 0, 8, 7, shade(c, -.2)); p.block(0, 6, 10, 3, c); p.vl(1, 9, 5, shade(c, -.4)); p.vl(8, 9, 5, shade(c, -.4)); }
});
const miniTable = (w, top = '#F6F0E1', leg = '#C4B89C') => mini(`table:${w}:${top}`, w, 13, p => { p.block(0, 0, w, 5, top); p.block(0, 5, w, 2, shade(top, -.18)); p.block(2, 7, 3, 6, leg); p.block(w - 5, 7, 3, 6, leg); });
const miniPlant = (leaf = '#3C8B66') => mini('plant:' + leaf, 12, 18, p => {
  p.rect(3, 12, 6, 6, '#D18662'); p.hl(2, 12, 8, '#E39D7A'); p.vl(8, 13, 5, '#9B5948');
  p.ellipse(6, 7, 5, 5, leaf); p.ellipse(3, 9, 2.5, 2.5, shade(leaf, .2)); p.ellipse(9, 5, 2.5, 2.5, shade(leaf, .25)); p.set(5, 3, shade(leaf, .35));
});
const miniSofa = (c = '#9D8779', cushion = '#71988A') => mini('sofa:' + c, 32, 15, p => {
  p.block(2, 0, 28, 7, c); p.rect(5, 2, 10, 4, cushion); p.rect(17, 2, 10, 4, cushion); p.block(2, 7, 28, 4, shade(c, .12));
  p.block(0, 3, 3, 9, c); p.block(29, 3, 3, 9, c); p.rect(3, 11, 2, 3, '#4A3A30'); p.rect(27, 11, 2, 3, '#4A3A30');
});
const miniCabinet = () => mini('cabinet', 12, 20, p => { p.block(0, 0, 12, 20, '#9AA8A4'); for (const y of [2, 8, 14]) { p.frame(1, y, 10, 5, '#7A8884'); p.hl(4, y + 2, 4, '#E7E9EE'); } });
const miniShelf = () => mini('shelf', 18, 24, p => {
  p.block(0, 0, 18, 24, '#855937'); p.rect(2, 2, 14, 20, '#5E3F28'); p.hl(2, 9, 14, '#A8764D'); p.hl(2, 16, 14, '#A8764D');
  [['#E7A995', 3], ['#96BDD0', 5], ['#78FAAE', 7], ['#E3C47B', 10], ['#B6A2D8', 12]].forEach(([c, x], i) => { p.rect(x, 3, 2, 6, c); p.rect(x + (i % 2), 10, 2, 6, c); p.rect(x, 17, 2, 5, c); });
});
const miniCooler = () => mini('cooler', 10, 22, p => { p.ellipse(5, 4, 4, 4, '#9FD8FF'); p.hl(3, 2, 2, '#FFFFFF'); p.block(1, 8, 8, 14, '#E8EEF0'); p.set(3, 11, '#4DA3E8'); p.set(6, 11, '#E5484D'); });
const miniCalendar = () => mini('cal', 10, 10, p => { p.rect(0, 0, 10, 10, '#FFFFFF'); p.rect(0, 0, 10, 3, '#E5484D'); p.hl(2, 5, 6, '#B7C3BF'); p.hl(2, 7, 4, '#B7C3BF'); }, 5, 0);
const miniWindow = w => mini('win:' + w, w, 16, p => { p.rect(0, 0, w, 16, '#2C7A5E'); for (let y = 1; y < 15; y++) p.hl(1, y, w - 2, mix('#9FD8FF', '#E6F7FF', y / 15)); p.rect(1, 11, w - 2, 4, '#5DBB8A'); p.vl(w >> 1, 1, 14, '#2C7A5E'); p.line(3, 5, 6, 2, '#FFFFFF'); }, 0, 0);
const miniTv = () => mini('tv', 34, 18, p => { p.block(0, 0, 34, 17, '#2D3B4F'); p.rect(2, 2, 30, 12, '#B9DDDB'); p.line(4, 11, 12, 6, '#51889A'); p.line(12, 6, 18, 9, '#51889A'); p.line(18, 9, 29, 4, '#51889A'); p.rect(4, 3, 8, 2, '#0E3A2F'); }, 17, 0);
function carSprite() {
  return mini('car', 40, 17, p => {
    p.rect(10, 1, 18, 7, '#E9EEF0'); p.rect(12, 2, 6, 5, '#9FD8FF'); p.rect(20, 2, 6, 5, '#9FD8FF');
    p.rect(2, 7, 36, 6, '#0E3A2F'); p.hl(2, 7, 36, '#2C7A5E'); p.rect(34, 9, 3, 2, '#F5C76B'); p.rect(3, 9, 2, 2, '#E5484D'); p.hl(14, 10, 12, '#78FAAE');
    p.ellipse(10, 14, 3, 3, '#22252A'); p.ellipse(30, 14, 3, 3, '#22252A'); p.set(10, 14, '#9AA3A8'); p.set(30, 14, '#9AA3A8');
  });
}
function conveyorSprite(w) {
  return mini('conveyor:' + w, w, 12, p => { p.block(0, 1, w, 5, '#4A5753'); for (let x = 2; x < w; x += 5) p.vl(x, 2, 3, '#2F3936'); for (const x of [3, w / 2, w - 6]) p.rect(x, 6, 3, 6, '#333F3B'); }, 0, 12);
}
function robotSprite() {
  return mini('robot', 18, 26, p => {
    p.block(3, 21, 12, 5, '#F2A03D'); p.rect(7, 12, 4, 9, '#F2A03D'); p.line(9, 12, 14, 5, '#F2A03D'); p.line(10, 12, 15, 5, '#D9862A');
    p.rect(13, 2, 4, 4, '#4A5753'); p.rect(14, 6, 1, 2, '#4A5753'); p.rect(16, 6, 1, 2, '#4A5753'); p.ellipse(9, 12, 2.5, 2.5, '#D9862A');
  });
}

function sceneStatic() {
  const at = (s, X, Y, z) => ({ s, x: X, y: Y, z });
  const team = '#CFE3D6';
  const items = [
    ...[66, 160, 206, 300].map(x => at(miniWindow(30), x, 5, -5)),
    // manager office: executive desk, shelf, cabinet (policies), plant
    at(miniShelf(), 14, 50), at(miniDesk(36, '#82553E', '#624131', '#4A312A'), 40, 52), { ...at(miniMonitor(), 40, 41), z: 52.2 },
    at(miniChair('#BC704A', true), 40, 63), at(miniCabinet(), 104, 48), at(miniPlant('#366A56'), 10, 92),
    // meeting room: screen, table, chairs
    at(miniTv(), 310, 6, -4),
    ...[296, 324].map(x => at(miniChair('#7C999B', false), x, 58)),
    at(miniTable(48), 310, 72),
    ...[296, 324].map(x => at(miniChair('#7C999B', true), x, 84)),
    at(miniPlant(), 362, 46),
    // team space: four desks with monitors and chairs
    ...[[154, 114], [214, 114], [154, 146], [214, 146]].flatMap(([x, y]) => [at(miniDesk(30), x, y), { ...at(miniMonitor(), x, y - 11), z: y + .2 }, at(miniChair('#5897A0', true), x, y + 10)]),
    at(miniCalendar(), 146, 87, -3), at(miniPlant('#23674F'), 128, 104),
    // production line
    at(conveyorSprite(84), 6, 190), at(carSprite(), 46, 184), at(robotSprite(), 102, 192),
    // HR: desk, cabinet, sofa, plant
    at(miniDesk(34), 300, 190), { ...at(miniMonitor('#B9DDDB'), 300, 179), z: 190.2 }, at(miniChair('#7A5BA6', true), 300, 200),
    at(miniCabinet(), 352, 188), at(miniPlant(), 362, 232), at(miniSofa(), 266, 234),
    // corridor
    at(miniPlant(), 120, 40), at(miniPlant(), 248, 40), at(miniCooler(), 240, 186), at(miniPlant('#366A56'), 122, 232),
  ];
  const zones = Object.entries(ZONES).map(([id, [x0, y0, x1, y1]]) => {
    const pts = [iso(x0, y0), iso(x1, y0), iso(x1, y1), iso(x0, y1)];
    return `<g class="zone" data-zone="${id}"><polygon class="zone-floor" points="${poly(pts)}"/></g>`;
  }).join('');
  const labels = Object.entries(ZONES).map(([id, [x0, , x1, y1]]) => {
    const [lx, ly] = iso((x0 + x1) / 2, y1 + .3); const txt = zoneLabel(id); const w = txt.length * 8.2 + 20;
    return `<g class="zone" data-zone="${id}"><g class="zone-tag" transform="translate(${lx} ${ly})"><rect x="${-w / 2}" y="-12" width="${w}" height="22" rx="3" fill="rgba(14,58,47,.9)"/><text class="zone-label" y="4" text-anchor="middle">${esc(txt)}</text></g></g>`;
  }).join('');
  return `<g transform="translate(20 -10)">${place(mapBackground(), 0, 0, SK)}${compose(items, SK)}</g>${zones}${labels}`;
}

const MOOD_EMOJI = { happy: '😊', neutral: '😐', worried: '😟', sad: '😢', angry: '😠', surprised: '😮' };
/** A colleague (or the player) as a pixel figure, feet at (0,0) – each colleague has their own look. */
export function figure(c, you = false, mood = 'default') {
  if (you) return playerFigure({ mood });
  return `<g class="a-body">${personSvg(npcLook(c), mood)}</g>`;
}
function actorInner(id, c, { you = false, hot = false, mood } = {}) {
  const name = you ? t('you') : c.name;
  const w = name.length * 7.4 + 16;
  return `${hot ? '<circle class="glowring" cx="0" cy="-40" r="44" fill="none" stroke="#F5C76B" stroke-width="2"/>' : ''}
    <rect x="-26" y="-112" width="52" height="118" rx="18" fill="transparent"/>
    <g class="fig"><g transform="scale(1.3)">${figure(c, you, mood)}</g></g>
    <g transform="translate(0 -110)"><rect class="tag-bg" x="${-w / 2}" y="-11" width="${w}" height="20" rx="4" ${you ? 'stroke="#78FAAE"' : ''}/><text class="tag" text-anchor="middle" y="4">${esc(name)}</text></g>
    ${hot ? `<g transform="translate(${w / 2 + 10} -100)"><g class="bob">${place(badge('?'), 0, 0, SK)}</g></g>` : ''}`;
}
function actorSvg(id, c, [x, y], opts = {}) {
  const [px, py] = iso(x, y);
  const name = opts.you ? t('you') : c.name;
  return `<g class="actor ${opts.hot ? 'hot' : ''}" data-actor="${id}" style="transform:translate(${px}px,${py}px)" tabindex="0" role="button" aria-label="${esc(name)}${c.role ? ', ' + esc(L(c.role)) : ''}">${actorInner(id, c, opts)}</g>`;
}
function objPos(id, zone, idx = 0) {
  const [x0, y0] = ZONES[zone] || ZONES.team;
  return OBJECTS[`${zone}:${id}`] || [x0 + 0.55 + idx * 1.1, y0 + 0.45];
}
function objectHot(id, label, zone, idx) {
  const [px, py] = iso(...objPos(id, zone, idx));
  return `<g class="hot" data-obj="${id}" tabindex="0" role="button" aria-label="${esc(label)}" transform="translate(${px} ${py - 40})"><circle class="glowring" r="24" fill="none" stroke="#F5C76B" stroke-width="2"/><g class="bob">${place(badge('?'), 0, 12, SK)}</g></g>`;
}

// ---------------------------------------------------------------- run state + scoring
function newRun() {
  return {
    node: null, meters: { ...S.p.res }, start: { ...S.p.res }, officeSpent: S.p.officeSpent || 0,
    log: [], flags: [], comps: {}, inv: {}, inbox: [], moods: {}, phase: 'lines', reply: null, started: Date.now(),
  };
}
const choiceScore = c => Object.values(c.comp || {}).reduce((a, b) => a + b, 0) + Object.values(c.effects || {}).reduce((a, b) => a + b, 0) / 5;
const clamp = (v, a = 0, b = Math.max(100, cap())) => Math.max(a, Math.min(b, v));
function resolveNext(next, flags) {
  if (!Array.isArray(next)) return next;
  for (const n of next) if (!n.if || flags.includes(n.if)) return n.goto;
  return next[next.length - 1].goto;
}
const asList = v => (v == null ? [] : Array.isArray(v) ? v : [v]);
function lineVisible(l, flags) { return asList(l.if).every(f => flags.includes(f)) && !asList(l.ifNot).some(f => flags.includes(f)); }
function moodFor(c) {
  const sc = choiceScore(c);
  return sc >= 2 ? 'happy' : sc >= 0 ? 'neutral' : sc >= -2 ? 'worried' : (c.effects?.reputation || 0) <= -5 ? 'angry' : 'sad';
}

export function analyse(s, run) {
  const comps = {};
  for (const c of settings().competencies) comps[c.id] = clamp(Math.round(50 + 7 * (run.comps[c.id] || 0)), 5, 100);
  const m = run.meters;
  const start = run.start || { ...S.p.res };
  const net = RES.reduce((a, r) => a + (m[r] - start[r]), 0);
  const req = s.pass?.requireAny || [];
  const flagOk = !req.length || req.some(f => run.flags.includes(f));
  const passed = net >= (s.pass?.minNetChange ?? 0) && flagOk;
  const timeline = run.log.map(d => {
    const node = s.nodes[d.node];
    const best = [...node.choices].sort((a, b) => choiceScore(b) - choiceScore(a))[0];
    return { ...d, grade: d.score >= 2 ? 'good' : d.score <= -2 ? 'bad' : 'mixed', best: best.id !== d.choice ? { label: L(best.label), note: L(best.note) } : null };
  });
  const strengths = timeline.filter(d => d.grade === 'good').map(d => d.note);
  const improvements = timeline.filter(d => d.grade !== 'good').map(d => d.note);
  const invCount = Object.keys(run.inv).length;
  if (invCount >= 2) strengths.push(t('strengthInvestigate', { n: invCount }));
  else if (invCount === 0) improvements.push(t('improveInvestigate'));
  const low = Object.entries(comps).sort((a, b) => a[1] - b[1]).slice(0, 2).map(([k]) => k);
  const recIds = [...new Set(low.flatMap(k => settings().competencies.find(c => c.id === k)?.lessons || []))].filter(id => mission(id)).slice(0, 3);
  return { passed, net, flagOk, comps, timeline, strengths, improvements, recommended: recIds, meters: { ...m }, start: { ...start }, grade: simGrade(passed, timeline) };
}

function pathRange(s) {
  const memo = {};
  const walk = (id, depth = 0) => {
    const n = s.nodes[id]; if (!n || n.end || depth > 60) return [0, 0];
    if (memo[id]) return memo[id];
    let lo = Infinity, hi = 0;
    for (const c of n.choices || []) for (const nx of Array.isArray(c.next) ? c.next.map(x => x.goto) : [c.next]) { const [a, b] = walk(nx, depth + 1); lo = Math.min(lo, a + 1); hi = Math.max(hi, b + 1); }
    return (memo[id] = [lo === Infinity ? 0 : lo, hi]);
  };
  const [lo, hi] = walk(s.start);
  return lo === hi ? `${lo}` : `${lo}–${hi}`;
}

// ---------------------------------------------------------------- intro
function intro(el, s) {
  const tp = topic(s.topic); const st = simState(tp);
  const run = S.p.simRun[s.id];
  const chars = Object.entries(s.characters);
  el.innerHTML = `<div class="content">
    <a href="#/journey?node=sim:${s.id}" class="small row" style="gap:6px;margin-bottom:14px;width:max-content">${icon('chevLeft', 'sm')} ${t('backToJourney')}</a>
    <div class="card glow" style="overflow:hidden;padding:0">
      <div style="display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr)" class="sim-intro-grid">
        <div style="padding:30px">
          <div class="row wrap" style="gap:8px"><span class="chip gold">${icon("controller", "sm")} ${t("workplaceSimulation")}</span><span class="chip boss-chip">${icon('crown', 'sm')} ${t('bossFight')}</span><span class="chip">${esc(L(tp.title))}</span>${S.p.sims[s.id]?.bestGrade ? `<span class="chip">${t('bestGrade')}: <b>${S.p.sims[s.id].bestGrade}</b></span>` : ''}</div>
          <h1 style="font-size:34px;margin:14px 0 6px">${esc(L(s.title))}</h1>
          <p class="gold" style="font-weight:600">${esc(L(s.tagline))}</p>
          <p class="muted">${esc(L(s.briefing))}</p>
          <div class="meta-grid" style="grid-template-columns:repeat(3,1fr)"><div><span>${t('duration')}</span><b>~${s.minutes} min</b></div><div><span>${t('decisions')}</span><b>${pathRange(s)}</b></div>
            <div title="${t('simXpLine', { s: simXpFor('S'), a: simXpFor('A'), b: simXpFor('B') })} · ${t('simXpImprove')}"><span>${t('reward')}</span><b class="gold">${S.p.sims[s.id]?.xpEarned ? t('simXpEarned', { n: S.p.sims[s.id].xpEarned, max: simXpFor('S') }) : t('upToXp', { xp: simXpFor('S') })}</b></div></div>
          <div class="tiny muted" style="margin-top:6px">${icon('bolt', 'sm')} ${t('simXpReward')}: ${t('simXpLine', { s: simXpFor('S'), a: simXpFor('A'), b: simXpFor('B') })}. ${t('simXpImprove')}</div>
          <h3>${t('objectives')}</h3>${s.objectives.map(o => `<div class="obj">${icon('target', 'sm')}<span>${esc(L(o))}</span></div>`).join('')}
          ${fastTrackTarget(s) ? `<div class="fast-box">${icon('bolt', 'sm')}<div><b>${t('fastTrack')}</b><div class="small">${t('fastTrackIntro', { n: fastTrackTarget(s).depth, title: esc(L(fastTrackTarget(s).title)) })}</div></div></div>` : ''}
          <div class="row wrap" style="margin-top:22px">
            ${!canPlaySim(s) ? `<button class="btn" disabled>${icon('lock')} ${t(st === 'completed' ? 'replayLocked' : 'locked')}</button>` : run
              ? `<a class="btn gold lg" href="#/sim/${s.id}/play">${icon('play')} ${t('resume')}</a><button class="btn" data-act="restart">${icon('refresh')} ${t('restart')}</button>`
              : `<a class="btn gold lg" href="#/sim/${s.id}/play">${icon('play')} ${st === 'completed' ? t('replaySim') : t('startSim')}</a>`}
            ${S.p.sims[s.id]?.last ? `<a class="btn ghost" href="#/sim/${s.id}/review">${icon('chart')} ${t('lastResult')}</a>` : ''}
          </div>
          ${!canPlaySim(s) ? `<div class="lock-box" style="margin-top:16px"><b class="small">${t('lockedBecause')}</b><ul class="small muted" style="margin:6px 0 0;padding-left:1.2em">${lockReasons({ t: tp }).map(r => `<li>${reasonText(r)}</li>`).join('')}</ul></div>` : ''}
        </div>
        <div style="background:radial-gradient(400px 300px at 50% 50%, rgba(120, 250, 174,.18), transparent 70%), var(--bg-2);border-left:1px solid var(--line);padding:24px;display:flex;flex-direction:column;gap:16px">
          <svg class="scene" viewBox="40 0 920 600" style="width:100%;height:auto">${sceneStatic()}${chars.map(([id, c], i) => actorSvg(id, c, SPOTS[c.home].cast[i % 3])).join('')}</svg>
          <div><div class="upper" style="margin-bottom:8px">${t('cast')}</div><div class="grid" style="grid-template-columns:1fr 1fr;gap:8px">${chars.map(([, c]) => `<div class="row small"><svg width="30" height="38" viewBox="-22 -76 44 82">${figure(c)}</svg><div><b>${esc(c.name)}</b><div class="tiny muted">${esc(L(c.role))}</div></div></div>`).join('')}</div></div>
          <div><div class="upper" style="margin-bottom:4px">${reqTitle(s)}</div><p class="tiny muted" style="margin:0 0 6px">${t('simStartsFrom')}</p>
            ${simRequirements(s).map(x => x.kind === 'res'
              ? `<div style="margin:10px 0 4px" class="row small"><span style="color:${resText(x.r)}">${icon(RES_ICON[x.r], 'sm')} <b>${t('m_' + x.r)}</b> <span class="muted">– ${t('m_' + x.r + '_d')}</span></span><b style="margin-left:auto;color:${x.ok ? 'var(--mint)' : 'var(--text)'}">${x.have} / ${x.need}</b></div>${resBar(x.r, x.have, { req: x.need })}`
              : `<div class="req ${x.ok ? 'ok' : ''}" style="margin-top:10px">${icon(x.ok ? 'check' : 'book', 'sm')} ${t('lessonsInTopic', { title: esc(L(tp.title)) })} <b style="margin-left:auto">${x.have}/${x.need}</b></div>`).join('')}
            <p class="small" style="margin:12px 0 0;color:var(--gold)">${icon('info', 'sm')} ${t('simStakes', { pct: Math.round((settings().resources?.simFailPenalty ?? .1) * 100) })}</p></div>
        </div>
      </div></div></div>
    <style>@media (max-width:900px){.sim-intro-grid{grid-template-columns:minmax(0,1fr)!important}}</style>`;
  const rs = el.querySelector('[data-act="restart"]');
  if (rs) rs.onclick = () => { delete S.p.simRun[s.id]; save(); go(`#/sim/${s.id}/play`); };
  // simulations run full screen
  $$('a[href$="/play"], [data-act="restart"]', el).forEach(b => b.addEventListener('click', enterFullscreen));
}

// ---------------------------------------------------------------- play
const FULL_VB = [20, -10, 960, 620];
/** The zone plus the wall behind it (back wall for the top rooms, glass partition for the others). */
function zoneRect(z) {
  const [x0, y0, x1, y1] = ZONES[z] || ZONES.team;
  const [ax, ay] = iso(x0, y0), [bx, by] = iso(x1, y1);
  return [ax - 6, y0 > 0 ? ay - 12 * SK - 2 : -10, bx + 6, by + 8];
}
function zoneView(z) {
  const [a, b, c, d] = zoneRect(z);
  const minX = a - 40, maxX = c + 40, minY = Math.min(b, (ZONES[z] || ZONES.team)[1] > 0 ? b - 70 : b) - 20, maxY = d + 20;
  return [minX, minY, maxX - minX, maxY - minY];
}
/** S/A/B/C: S = passed with (almost) only strong decisions and none bad, A = mostly strong, B = passed, C = not passed yet. */
export function simGrade(passed, timeline) {
  if (!passed) return 'C';
  const n = timeline.length || 1;
  const good = timeline.filter(d => d.grade === 'good').length, bad = timeline.filter(d => d.grade === 'bad').length;
  return !bad && good / n >= 0.8 ? 'S' : good / n >= 0.55 && bad <= 1 ? 'A' : 'B';
}
/** "Boss fight" opener: a short 3-2-1 over the scene when a simulation starts fresh. */
function bossIntro(el, s) {
  if (reducedMotion()) return;
  const box = document.createElement('div'); box.className = 'boss-intro';
  box.innerHTML = `<div class="boss-card"><div class="boss-kicker">${t('bossFight')}</div><h2>${esc(L(s.title))}</h2><div class="boss-count">3</div><div class="tiny">${t('bossGoal')}</div></div>`;
  (el.querySelector('.sim') || el).append(box);
  const n = box.querySelector('.boss-count');
  [['2', 700], ['1', 1400], [t('bossGo'), 2100]].forEach(([v, ms]) => setTimeout(() => { n.textContent = v; n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); }, ms));
  setTimeout(() => box.classList.add('out'), 2700); setTimeout(() => box.remove(), 3100);
  box.onclick = () => box.remove();
}
/** A 1200×630 picture of the result to download and share (no personal data beyond the display name). */
function resultCard(s, a, rec) {
  const g = a.grade || simGrade(a.passed, a.timeline);
  const c = document.createElement('canvas'); c.width = 1200; c.height = 630; const x = c.getContext('2d');
  const font = (w, px) => `${w} ${px}px SKODA Next, Inter, system-ui, sans-serif`;
  x.fillStyle = '#0E3A2F'; x.fillRect(0, 0, 1200, 630);
  x.fillStyle = '#78FAAE'; x.beginPath(); x.moveTo(820, 0); x.lineTo(1200, 0); x.lineTo(1200, 380); x.closePath(); x.globalAlpha = .12; x.fill(); x.globalAlpha = 1;
  x.fillStyle = '#78FAAE'; x.font = font(700, 26); x.fillText('LEADQUEST · ŠKODA LEADERSHIP JOURNEY', 70, 90);
  x.fillStyle = '#FFFFFF'; x.font = font(300, 64); x.fillText(L(s.title), 70, 190);
  x.font = font(400, 30); x.fillStyle = '#CFE9DD'; x.fillText(`${a.passed ? t('simComplete') : t('simNotYet')} · ${t('attempt')} ${rec.attempts} · ${a.timeline.length} ${t('decisionsLower')}`, 70, 245);
  const col = { S: '#F5C76B', A: '#78FAAE', B: '#9CC8F5', C: '#B9C4C0' }[g];
  x.fillStyle = col; x.beginPath(); x.roundRect?.(860, 170, 240, 240, 36); if (!x.roundRect) x.rect(860, 170, 240, 240); x.fill();
  x.fillStyle = '#0E3A2F'; x.font = font(900, 170); x.textAlign = 'center'; x.fillText(g, 980, 355); x.font = font(800, 22); x.fillText(t('grade').toUpperCase(), 980, 395); x.textAlign = 'left';
  const res = [['reputation', '#E5484D'], ['budget', '#F5A524'], ['productivity', '#3E8EF7']];
  res.forEach(([r, color], i) => {
    const d = a.meters[r] - a.start[r]; const y = 330 + i * 70;
    x.fillStyle = color; x.beginPath(); x.arc(92, y - 10, 16, 0, 7); x.fill();
    x.fillStyle = '#FFFFFF'; x.font = font(600, 30); x.fillText(t('m_' + r), 125, y);
    x.font = font(800, 30); x.fillStyle = d >= 0 ? '#78FAAE' : '#FF8A80'; x.fillText(`${d >= 0 ? '+' : ''}${d}`, 400, y);
  });
  x.fillStyle = '#CFE9DD'; x.font = font(400, 24); x.fillText(`${S.p.profile.name} · ${new Date().toLocaleDateString(S.lang)}`, 70, 580);
  x.textAlign = 'right'; x.fillText(t('grade_' + g), 1130, 580); x.textAlign = 'left';
  c.toBlob(blob => { const u = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = u; link.download = `leadquest-${s.id}-${g}.png`; link.click(); setTimeout(() => URL.revokeObjectURL(u), 1500); toast(t('cardSaved')); });
}
export function enterFullscreen() { try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch(() => {}); } catch { /* not supported */ } }
const reducedMotion = () => !!S.p.settings?.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;

function play(el, s) {
  const tp = topic(s.topic);
  if (!canPlaySim(s)) { // e.g. a retry without enough resources: back to the briefing, which explains why
    releaseSimLock();
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    return go(`#/sim/${s.id}`);
  }
  const freshRun = !S.p.simRun[s.id];
  let run = S.p.simRun[s.id] || Object.assign(newRun(), { node: s.start });
  if (freshRun) setTimeout(() => bossIntro(el, s), 0);
  run.moods ||= {};
  S.p.simRun[s.id] = run;
  let tab = 'dialog';
  let camMode = 'zoom';
  // fewest decisions left from a node to the end (paths branch, so the total adapts to the route taken)
  const remaining = from => {
    const seen = new Set([from]); let q = [from], d = 0;
    while (q.length) {
      if (q.some(id => s.nodes[id]?.end)) return d;
      const nq = [];
      for (const id of q) for (const c of s.nodes[id]?.choices || []) for (const nx of Array.isArray(c.next) ? c.next.map(x => x.goto) : [c.next]) if (!seen.has(nx)) { seen.add(nx); nq.push(nx); }
      q = nq; d++;
    }
    return d;
  };
  const persist = () => save();
  const shownMoods = { ...run.moods };
  const visLines = n => (n.lines || []).filter(l => lineVisible(l, run.flags));

  function enterNode(id) {
    run.node = id; run.phase = 'lines'; run.reply = null; run.shownLines = 1;
    const n = s.nodes[id];
    (n.inbox || []).forEach(msg => run.inbox.unshift({ ...msg, node: id, new: true }));
    persist();
  }
  if (!run.entered) { enterNode(run.node); run.entered = true; }

  el.innerHTML = `<div class="sim">
    <div class="sim-top">
      <span class="sim-brand">${icon('controller', 'sm')}</span>
      <div style="min-width:0"><div class="upper gold">${t('workplaceSimulation')}</div><b>${esc(L(s.title))}</b></div>
      <div class="meters" id="meters" aria-live="polite"></div>
      <div class="small muted" id="stepc" style="white-space:nowrap"></div>
    </div>
    <div class="sim-body">
      <div class="scene-wrap" id="wrap">
        <svg class="scene" id="scene" viewBox="${FULL_VB.join(' ')}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${t('officeAria')}">${sceneStatic()}<path id="dim" fill="rgba(6,24,18,.42)" fill-rule="evenodd" style="pointer-events:none"/><g id="actors"></g><g id="objs"></g></svg>
        <div class="scene-flash" id="flash"></div>
        <div class="scene-overlay" id="ov" aria-hidden="true"></div>
        <div class="objective-bar"><div class="card flat">${icon('target', 'sm')}<div><div class="tiny muted"><span id="room"></span> · ${t('currentObjective')}</div><b id="objective" class="small"></b></div></div></div>
        <div class="sim-timer" id="timer" hidden><div class="row small" style="justify-content:space-between"><b></b>${icon('clock', 'sm')}</div><div class="progress"><i></i></div></div>
        <div class="scene-tools"><button class="btn sm ghost" id="cam">${icon('eye', 'sm')} <span></span></button><span class="tiny muted" id="hint"></span></div>
        <div class="outcome" id="outcome"></div>
      </div>
      <div class="sim-panel">
        <div class="tabs" role="tablist"><button data-tab="dialog" role="tab">${t('dialogue')}</button><button data-tab="inbox" role="tab">${t('inbox')} <span class="chip mint" id="inboxc"></span></button><button data-tab="res" role="tab">${t('policies')}</button></div>
        <div id="pane" style="flex:1;min-height:0;display:flex;flex-direction:column"></div>
      </div>
    </div></div>`;
  const meters = $('#meters', el), pane = $('#pane', el), actors = $('#actors', el), objs = $('#objs', el);
  const svg = $('#scene', el), wrap = $('#wrap', el), ov = $('#ov', el);

  // ------------------------------------------------------------ camera
  let vb = [...FULL_VB], camRaf = 0;
  function setCamera(target, instant = false) {
    cancelAnimationFrame(camRaf);
    const from = [...vb], t0 = performance.now(), dur = instant || reducedMotion() ? 0 : 1150;
    const step = now => {
      const k = dur ? Math.min(1, (now - t0) / dur) : 1;
      const e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      vb = from.map((v, i) => v + (target[i] - v) * e);
      svg.setAttribute('viewBox', vb.map(v => v.toFixed(1)).join(' '));
      layout();
      if (k < 1) camRaf = requestAnimationFrame(step);
    };
    camRaf = requestAnimationFrame(step);
  }
  const camTarget = () => camMode === 'zoom' ? zoneView(s.nodes[run.node].location) : FULL_VB;
  function drawCamButton() {
    svg.classList.toggle('zoomed', camMode === 'zoom');
    $('#cam span', el).textContent = camMode === 'zoom' ? t('overview') : t('zoomIn');
  }
  $('#cam', el).onclick = e => { e.stopPropagation(); camMode = camMode === 'zoom' ? 'overview' : 'zoom'; drawCamButton(); setCamera(camTarget()); };

  // ------------------------------------------------------------ overlay (speech bubbles, pop-ups, reactions)
  const anchors = {};
  function toScreen(x, y) {
    const m = svg.getScreenCTM(); if (!m) return [0, 0];
    const pt = svg.createSVGPoint(); pt.x = x; pt.y = y;
    const p = pt.matrixTransform(m), r = wrap.getBoundingClientRect();
    return [p.x - r.left, p.y - r.top];
  }
  function layout() {
    const W = wrap.clientWidth;
    ov.querySelectorAll('[data-at]').forEach(b => {
      const a = anchors[b.dataset.at]; if (!a) { b.style.display = 'none'; return; }
      b.style.display = '';
      const [ax, ay] = toScreen(a[0] + +(b.dataset.ax || 0), a[1] + +(b.dataset.ay || 0));
      let x = ax + +(b.dataset.dx || 0), y = ay;
      if (b.classList.contains('bubble')) {
        const w = b.offsetWidth, h = b.offsetHeight;
        const cx = Math.max(w / 2 + 10, Math.min(W - w / 2 - 10, x));
        b.style.setProperty('--tail', `${Math.max(-w / 2 + 18, Math.min(w / 2 - 18, x - cx))}px`);
        x = cx; y = Math.max(h + 66, y);
      }
      b.style.left = `${x}px`; b.style.top = `${y}px`;
    });
  }
  let typer = null, lastSaid = null;
  const finishTyping = () => typer?.done();
  function clearStage() { finishTyping(); ov.querySelectorAll('.bubble, .caption').forEach(b => b.remove()); lastSaid = null; }
  function say(id, text, { speed = 16 } = {}) {
    finishTyping();
    ov.querySelectorAll('.bubble.old, .caption.old').forEach(b => b.remove());
    ov.querySelectorAll('.bubble, .caption').forEach(b => b.classList.add('old'));
    const isCap = id === 'narrator' || (!anchors[id]);
    const b = document.createElement('div');
    b.className = isCap ? 'caption' : `bubble ${id === 'you' ? 'you' : ''}`;
    if (!isCap) b.dataset.at = id;
    const name = id === 'narrator' ? '' : id === 'you' ? t('you') : s.characters[id]?.name || '';
    b.innerHTML = `${name && !isCap ? `<b>${esc(name)}</b>` : ''}<span class="tx"><span class="shown"></span><span class="rest"></span></span>`;
    ov.appendChild(b);
    const shown = b.querySelector('.shown'), rest = b.querySelector('.rest');
    return new Promise(res => {
      if (reducedMotion() || !speed) { shown.textContent = text; layout(); res(); return; }
      let i = 0; rest.textContent = text; layout();
      const done = () => { clearInterval(iv); shown.textContent = text; rest.textContent = ''; if (typer?.done === done) typer = null; res(); };
      const iv = setInterval(() => { i += 2; shown.textContent = text.slice(0, i); rest.textContent = text.slice(i); if (i >= text.length) done(); }, speed);
      typer = { done };
    });
  }
  const POP_COLOR = { reputation: '#E52E3A', budget: '#E08600', productivity: '#0B6BD3' };
  function pop(id, k, v, i, n) {
    const p = document.createElement('div');
    p.className = `pop ${v > 0 ? 'up' : 'down'}`; p.dataset.at = id; p.dataset.ay = 8; p.dataset.dx = (i - (n - 1) / 2) * 78;
    p.style.setProperty('--c', POP_COLOR[k]); p.style.animationDelay = `${i * 200}ms`;
    p.innerHTML = `${v > 0 ? '+' : '−'}${Math.abs(v)} ${icon(RES_ICON[k], 'sm')}`;
    p.title = t('m_' + k);
    ov.appendChild(p); layout(); setTimeout(() => p.remove(), 2700 + i * 200);
  }
  function emote(id, mood) {
    const e = document.createElement('div');
    e.className = 'emo'; e.dataset.at = id; e.dataset.ax = 30; e.dataset.ay = 36;
    e.textContent = MOOD_EMOJI[mood] || '';
    ov.appendChild(e); layout(); setTimeout(() => e.remove(), 2400);
  }
  function flash(grade) {
    if (reducedMotion()) return;
    const f = $('#flash', el); f.className = 'scene-flash'; void f.offsetWidth; f.className = `scene-flash ${grade}`;
    if (grade === 'bad') { wrap.classList.remove('shake'); void wrap.offsetWidth; wrap.classList.add('shake'); }
  }
  function outcome(grade) {
    const o = $('#outcome', el);
    o.className = 'outcome'; void o.offsetWidth;
    o.className = `outcome show ${grade}`;
    o.innerHTML = `${icon(grade === 'good' ? 'check' : grade === 'bad' ? 'x' : 'info', 'sm')} ${t('outcome_' + grade)}`;
  }

  // ------------------------------------------------------------ meters + actors
  function drawMeters(delta = {}) {
    const maxV = Math.max(cap(), 1);
    meters.innerHTML = ['reputation', 'budget', 'productivity'].map(k => {
      const v = run.meters[k];
      const d = delta[k];
      const anim = d && !reducedMotion() ? (d > 0 ? 'anim-up bump-up' : 'anim-down bump-down') : '';
      const pct = (v / Math.max(maxV, v)) * 100;
      return `<div class="meter ${k} ${v < 15 ? 'low' : ''} ${anim}" title="${t('m_' + k + '_d')}"><div class="m-head"><span>${icon(RES_ICON[k], 'sm')} ${t('m_' + k)}</span><b>${v}</b></div><div class="progress"><i style="width:${pct.toFixed(1)}%;background:${resColor(k)}"></i></div>${d ? `<span class="delta ${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : ''}${d}</span>` : ''}</div>`;
    }).join('');
    const done = run.log.length + (run.phase === 'reply' ? 0 : 1);
    $('#stepc', el).innerHTML = s.nodes[run.node].end ? t('wrapUp') : `${t('step')} <b>${done}</b> / ${run.log.length + (run.phase === 'reply' ? 0 : 0) + remaining(run.phase === 'reply' ? run.pendingNext : run.node)}`;
  }

  function drawScene() {
    const n = s.nodes[run.node];
    $$('.zone', el).forEach(z => z.classList.toggle('on', z.dataset.zone === n.location));
    const [ra, rb, rc, rd] = zoneRect(n.location);
    $('#dim', el).setAttribute('d', `M-400 -400H1400V1100H-400Z M${ra} ${rb} L${rc} ${rb} L${rc} ${rd} L${ra} ${rd}Z`);
    const hotTargets = run.phase === 'decide' ? (n.investigate || []).filter(i => !run.inv[run.node + ':' + i.target]).map(i => i.target) : [];
    const cast = n.cast || [];
    const next = {};
    const want = [];
    for (const [id, c] of Object.entries(s.characters)) {
      let spot;
      if (cast.includes(id)) spot = SPOTS[n.location].cast[cast.indexOf(id) % SPOTS[n.location].cast.length];
      else {
        const z = SPOTS[c.home] ? c.home : 'team';
        if (next[z] == null) next[z] = z === n.location ? cast.length : 0;
        const list = SPOTS[z].cast; spot = list[next[z]++ % list.length];
      }
      want.push([id, c, spot, { hot: hotTargets.includes(id), mood: shownMoods[id], idle: !cast.includes(id) }]);
    }
    want.push(['you', { name: t('you') }, SPOTS[n.location].you, { you: true }]);
    for (const [id, c, spot, opts] of want) {
      const [px, py] = iso(...spot);
      anchors[id] = [px, py - 124];
      let g = actors.querySelector(`[data-actor="${id}"]`);
      const sig = JSON.stringify([opts.hot, opts.mood, opts.you]);
      if (!g) { actors.insertAdjacentHTML('beforeend', actorSvg(id, c, spot, opts)); g = actors.lastElementChild; g.dataset.sig = sig; g.dataset.pos = `${px},${py}`; }
      else {
        if (g.dataset.pos !== `${px},${py}`) {
          g.dataset.pos = `${px},${py}`; g.style.transform = `translate(${px}px,${py}px)`;
          g.classList.add('walk'); setTimeout(() => g.classList.remove('walk'), 1000);
        }
        if (g.dataset.sig !== sig) { g.innerHTML = actorInner(id, c, opts); g.dataset.sig = sig; }
      }
      g.classList.toggle('hot', !!opts.hot); g.classList.toggle('idle', !!opts.idle);
    }
    // depth sort: draw actors further back first
    [...actors.children].sort((a, b) => +a.dataset.pos.split(',')[1] - +b.dataset.pos.split(',')[1]).forEach(g => actors.appendChild(g));
    const objTargets = hotTargets.filter(id => !s.characters[id]);
    objs.innerHTML = objTargets.map((id, i) => objectHot(id, L((n.investigate || []).find(x => x.target === id)?.label), n.location, i)).join('');
    for (const id of objTargets) { const [px, py] = iso(...objPos(id, n.location, objTargets.indexOf(id))); anchors[id] = [px, py - 70]; }
    $('#objective', el).textContent = L(n.objective) || L(s.title);
    $('#room', el).textContent = zoneLabel(n.location);
  }

  // ------------------------------------------------------------ stage for the current state (no replays on redraw)
  let cine = 0, cinePlaying = false;
  function stage() {
    if (cinePlaying) return;
    const n = s.nodes[run.node];
    if (run.phase === 'lines' || run.phase === 'decide') {
      const lines = visLines(n);
      const idx = run.phase === 'lines' ? Math.min(run.shownLines || 1, lines.length) - 1 : lines.length - 1;
      const key = `${run.node}:${idx}`;
      if (key === lastSaid || idx < 0) return;
      lastSaid = key;
      const l = lines[idx]; say(l.speaker, L(l.text));
    } else if (run.phase === 'reply') {
      const key = `${run.node}:reply`; if (key === lastSaid) return; lastSaid = key;
      const rl = (run.reply?.lines || []).filter(l => lineVisible(l, run.flags));
      const l = rl[rl.length - 1];
      if (l) say(l.speaker, L(l.text), { speed: 0 }); else say('you', run.reply?.label || '', { speed: 0 });
    }
    $('#hint', el).textContent = run.phase === 'lines' || run.phase === 'reply' ? t('clickToContinue') : '';
  }
  const sleep = ms => new Promise(r => setTimeout(r, reducedMotion() ? Math.min(ms, 120) : ms));
  async function cinematic(c, delta, changes, timedOut) {
    const tok = ++cine; cinePlaying = true; lastSaid = `${run.node}:reply`;
    $('#hint', el).textContent = t('clickToContinue');
    const alive = () => tok === cine;
    if (timedOut) await say('narrator', t('simTimedOut'));
    else await say('you', L(c.label), { speed: 9 });
    await sleep(450); if (!alive()) return;
    // reaction moment: faces change, resources pop over the people you are talking to
    const sc = choiceScore(c); const grade = sc >= 1.5 ? 'good' : sc <= -1.5 ? 'bad' : 'mixed';
    const replyLines = (c.reply || []).filter(l => lineVisible(l, run.flags));
    const n = s.nodes[run.node];
    const main = replyLines.find(l => s.characters[l.speaker])?.speaker || (n.cast || []).find(id => anchors[id]) || 'you';
    Object.assign(shownMoods, run.moods); drawScene();
    Object.entries(changes).forEach(([id, m], i) => setTimeout(() => alive() && anchors[id] && emote(id, m), i * 140));
    const eff = Object.entries(c.effects || {}).filter(([, v]) => v);
    eff.forEach(([k, v], i) => pop(main, k, v, i, eff.length));
    flash(grade); outcome(grade);
    await sleep(900); if (!alive()) return;
    for (const l of replyLines) {
      await say(l.speaker, L(l.text)); if (!alive()) return;
      await sleep(1000); if (!alive()) return;
    }
    cinePlaying = false;
  }
  function stopCinematic() { cine++; cinePlaying = false; }

  // ------------------------------------------------------------ timer for pressured decisions
  let timerIv = null;
  function stopTimer() { clearInterval(timerIv); timerIv = null; $('#timer', el).hidden = true; }
  function maybeStartTimer() {
    const n = s.nodes[run.node];
    if (timerIv || !n.timer || !n.timeout || run.phase !== 'decide' || S.p.settings?.simTimers === false) return;
    const total = n.timer * 1000, end = Date.now() + total, bar = $('#timer', el);
    bar.hidden = false;
    const tick = () => {
      const left = Math.max(0, end - Date.now());
      bar.querySelector('i').style.width = `${left / total * 100}%`;
      bar.querySelector('b').textContent = t('decideIn', { s: Math.ceil(left / 1000) });
      bar.classList.toggle('urgent', left < 6000);
      if (!left) { stopTimer(); choose(n.timeout, true); }
    };
    tick(); timerIv = setInterval(tick, 200);
  }

  // ------------------------------------------------------------ side panel
  function lineHtml(l) {
    if (l.speaker === 'narrator') return `<div class="line narrator"><div class="say">${esc(L(l.text))}</div></div>`;
    if (l.speaker === 'you') return `<div class="line you"><div class="who"><svg viewBox="-30 -82 60 88" width="36" height="40" aria-hidden="true">${playerFigure({ player: false })}</svg></div><div class="say"><b>${t('you')}</b>${esc(L(l.text))}</div></div>`;
    const c = s.characters[l.speaker] || { name: l.speaker };
    return `<div class="line"><div class="who"><svg viewBox="-22 -76 44 82" width="36" height="40">${figure(c, false, shownMoods[l.speaker])}</svg></div><div class="say"><b>${esc(c.name)} · <span style="color:var(--text-2);font-weight:500">${esc(L(c.role))}</span></b>${esc(L(l.text))}</div></div>`;
  }

  function drawDialog() {
    const n = s.nodes[run.node];
    const lines = visLines(n);
    if (run.phase === 'lines') run.shownLines = Math.max(1, Math.min(run.shownLines || 1, lines.length || 1));
    const shown = run.phase === 'lines' ? lines.slice(0, run.shownLines) : lines;
    let html = `<div class="dialog" id="dlg">${shown.map(lineHtml).join('')}`;
    for (const inv of n.investigate || []) if (run.inv[run.node + ':' + inv.target]) html += `<div class="finding"><b class="small gold">${icon('search', 'sm')} ${esc(L(inv.label))}</b><div>${esc(L(inv.text))}</div></div>`;
    if (run.reply) {
      html += run.reply.timedOut
        ? `<div class="line narrator"><div class="say">${esc(t('simTimedOut'))}</div></div>`
        : `<div class="line you"><div class="who"><svg viewBox="-30 -82 60 88" width="36" height="40" aria-hidden="true">${playerFigure({ player: false })}</svg></div><div class="say"><b>${t('you')}</b>${esc(run.reply.label)}</div></div>`;
      html += (run.reply.lines || []).filter(l => lineVisible(l, run.flags)).map(lineHtml).join('');
      if (run.reply.effects) html += `<div class="row wrap" style="gap:6px;justify-content:flex-end">${Object.entries(run.reply.effects).filter(([, v]) => v).map(([k, v]) => resChip(k, v)).join('')}</div>`;
      // the same verdict that pops over the scene, kept here until the conversation moves on
      if (run.phase === 'reply' && run.reply.grade) html += `<div class="pane-outcome ${run.reply.grade}">${icon(run.reply.grade === 'good' ? 'check' : run.reply.grade === 'bad' ? 'x' : 'info', 'sm')} ${t('outcome_' + run.reply.grade)}</div>`;
    }
    html += '</div><div style="padding:14px 16px;border-top:1px solid var(--line);max-height:58%;overflow:auto">';
    if (run.phase === 'lines') {
      const more = run.shownLines < lines.length;
      html += `<button class="btn primary" style="width:100%" data-act="${more ? 'more' : 'decide'}">${more || n.end ? t('continue') : t('whatDoYouDo')} ${icon('arrowRight')}</button>`;
    } else if (run.phase === 'decide' && n.end) {
      html += `<button class="btn gold lg" style="width:100%" data-act="finish">${icon('chart')} ${t('seeResults')}</button>`;
    } else if (run.phase === 'decide') {
      const inv = (n.investigate || []);
      if (n.timer && S.p.settings?.simTimers !== false) html += `<div class="explain small" style="margin-bottom:10px">${icon('clock', 'sm')} ${t('timedDecision')}</div>`;
      if (inv.length) html += `<div class="upper" style="margin-bottom:6px">${t('investigate')}</div><div class="investigate" style="margin-bottom:12px">${inv.map(i => `<button class="inv-btn ${run.inv[run.node + ':' + i.target] ? 'done' : ''}" data-inv="${i.target}">${icon(run.inv[run.node + ':' + i.target] ? 'check' : 'search', 'sm')} ${esc(L(i.label))}</button>`).join('')}</div>`;
      if (!run.order || run.order.node !== run.node) { run.order = { node: run.node, ids: shuffled(n.choices.map(c => c.id)) }; persist(); }
      const ordered = run.order.ids.map(id => n.choices.find(c => c.id === id)).filter(Boolean);
      html += `<div class="upper" style="margin-bottom:6px">${t('yourDecision')}</div><div class="choices">${ordered.map((c, i) => `<button class="choice-btn" data-choice="${c.id}"><span class="key">${i + 1}</span><span>${esc(L(c.label))}</span></button>`).join('')}</div>`;
    } else if (run.phase === 'reply') {
      html += `<button class="btn primary" style="width:100%" data-act="next">${t('continue')} ${icon('arrowRight')}</button>`;
    }
    html += '</div>';
    pane.innerHTML = html;
    const dlg = $('#dlg', pane); dlg.scrollTop = dlg.scrollHeight;
    pane.querySelectorAll('[data-inv]').forEach(b => { b.onclick = () => investigate(b.dataset.inv); });
    pane.querySelectorAll('[data-choice]').forEach(b => { b.onclick = () => choose(b.dataset.choice); });
    const a = pane.querySelector('[data-act]');
    if (a) a.onclick = () => primary(a.dataset.act);
    pane.querySelector('[data-act], .choice-btn')?.focus({ preventScroll: true });
  }
  function primary(act) {
    ({ more: () => { run.shownLines++; persist(); redraw(); }, decide: () => { run.phase = 'decide'; persist(); redraw(); }, next: advance, finish })[act]?.();
  }

  function drawInbox() {
    pane.innerHTML = `<div style="overflow:auto;padding-top:14px">${run.inbox.length ? run.inbox.map(m => {
      const from = m.from === 'system' ? 'eAbsence' : s.characters[m.from]?.name || m.from;
      return `<div class="inbox-item ${m.new ? 'new' : ''}"><div class="row" style="justify-content:space-between"><b class="small">${icon('mail', 'sm')} ${esc(from)}</b>${m.new ? `<span class="chip mint">${t('new')}</span>` : ''}</div><div style="font-weight:650;margin:6px 0 4px">${esc(L(m.subject))}</div><div class="small muted">${esc(L(m.body))}</div></div>`;
    }).join('') : `<div class="empty">${t('inboxEmpty')}</div>`}</div>`;
    run.inbox.forEach(m => { m.new = false; }); persist(); drawTabs();
  }

  function drawRes() {
    pane.innerHTML = `<div style="overflow:auto;padding:16px" class="stack"><p class="small muted">${t('policiesHint')}</p>${(s.resources || []).map(id => {
      const m = mission(id), r = resource(id);
      if (m) return `<a class="card flat lib-item" style="padding:12px" href="#/mission/${m.id}"><div class="row small">${icon('book', 'sm')} <b>${esc(L(m.title))}</b></div><div class="tiny muted">${t('type_' + m.type)} · ${done(m.id) ? t('state_completed') : t('state_available')}</div></a>`;
      if (r) return `<div class="card flat" style="padding:12px"><div class="row small">${icon({ policy: 'file', contact: 'user', tool: 'cpu', guide: 'book' }[r.kind] || 'file', 'sm')} <b>${esc(L(r.title))}</b></div><div class="tiny muted" style="margin-top:4px">${esc(L(r.desc))}</div></div>`;
      return '';
    }).join('')}</div>`;
  }

  function drawTabs() {
    $$('[data-tab]', el).forEach(b => { b.classList.toggle('on', b.dataset.tab === tab); b.setAttribute('aria-selected', b.dataset.tab === tab); });
    const unread = run.inbox.filter(m => m.new).length;
    const c = $('#inboxc', el); c.textContent = unread || ''; c.style.display = unread ? '' : 'none';
  }
  function redraw(delta) {
    drawMeters(delta); drawScene(); drawTabs();
    if (tab === 'dialog') drawDialog(); else if (tab === 'inbox') drawInbox(); else drawRes();
    stage(); layout(); maybeStartTimer();
  }

  function investigate(target) {
    const n = s.nodes[run.node]; const inv = (n.investigate || []).find(i => i.target === target);
    if (!inv || run.inv[run.node + ':' + target]) return;
    run.inv[run.node + ':' + target] = true;
    if (inv.flag) run.flags.push(inv.flag);
    for (const [k, v] of Object.entries(inv.comp || {})) run.comps[k] = (run.comps[k] || 0) + v;
    persist(); tab = 'dialog'; redraw();
    // the finding appears over the person (or as a caption for documents)
    let text = L(inv.text);
    const who = s.characters[target];
    if (who) text = text.replace(new RegExp(`^${who.name}:\\s*`), '').replace(/^["„“]|["“”]$/g, '');
    lastSaid = `inv:${target}`;
    say(who ? target : 'narrator', who ? text : `🔍 ${L(inv.label)} – ${text}`);
  }
  function choose(cid, timedOut = false) {
    const n = s.nodes[run.node]; const c = n.choices.find(x => x.id === cid);
    if (!c || run.phase !== 'decide') return;
    stopTimer();
    const delta = {};
    for (const [k, v] of Object.entries(c.effects || {})) { run.meters[k] = clamp(run.meters[k] + v); delta[k] = v; }
    for (const [k, v] of Object.entries(c.comp || {})) run.comps[k] = (run.comps[k] || 0) + v;
    run.flags.push(...(c.flags || []));
    if (timedOut) run.flags.push('timed_out');
    // moods: authored per choice, otherwise derived from how good the decision was
    const targets = c.mood || Object.fromEntries((n.cast || []).map(id => [id, moodFor(c)]));
    const changes = {};
    for (const [id, m] of Object.entries(targets)) { if (shownMoods[id] !== m || run.moods[id] !== m) changes[id] = m; run.moods[id] = m; }
    run.log.push({ node: run.node, objective: L(n.objective), choice: c.id, label: timedOut ? `${t('simTimedOutShort')} → ${L(c.label)}` : L(c.label), note: L(c.note), effects: c.effects || {}, score: Math.round(choiceScore(c) * 10) / 10 });
    const sc0 = choiceScore(c);
    run.reply = { label: L(c.label), lines: c.reply || [], effects: c.effects || {}, timedOut, grade: sc0 >= 1.5 ? 'good' : sc0 <= -1.5 ? 'bad' : 'mixed' };
    run.pendingNext = resolveNext(c.next, run.flags);
    run.phase = 'reply'; persist();
    cinePlaying = true; lastSaid = `${run.node}:reply`;
    redraw(delta);
    cinematic(c, delta, changes, timedOut);
  }
  // ------------------------------------------------------------ resource crisis
  // A resource at 0: rescue once by sacrificing a big part of another one, or stop. Out again = the run fails.
  const rescueCfg = () => ({ costPct: 0.5, minCost: 8, rate: 0.5, minGain: 3, ...(settings().resources?.simRescue || {}) });
  const rescueOffers = r0 => { const c = rescueCfg(); return RES.filter(r => r !== r0).map(r => { const cost = Math.max(c.minCost, Math.round(run.meters[r] * c.costPct)); return { r, cost, gain: Math.max(c.minGain, Math.round(cost * c.rate)), ok: run.meters[r] - cost > 0 }; }); };
  function crisisCheck() {
    if (el.querySelector('.sim-crisis')) return true;
    const out = RES.filter(r => run.meters[r] <= 0);
    if (!out.length) return false;
    if (run.rescue || out.length > 1) { run.bankrupt = { res: out[0], why: run.rescue ? 'again' : 'multi' }; persist(); crisisCard(out[0], 'over'); return true; }
    crisisCard(out[0], 'rescue'); return true;
  }
  function crisisCard(r0, mode) {
    stopTimer();
    const box = document.createElement('div'); box.className = 'sim-crisis'; box.setAttribute('role', 'alertdialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'crisis-t');
    const res = t('m_' + r0);
    const offers = mode === 'rescue' ? rescueOffers(r0) : [];
    box.innerHTML = `<div class="crisis-card ${mode}">
      <div class="crisis-ico ${r0}">${icon(RES_ICON[r0])}</div>
      <div class="upper crisis-kicker">${mode === 'rescue' ? t('crisisKicker') : t('crisisOverKicker')}</div>
      <h2 id="crisis-t">${t(mode === 'rescue' ? 'crisisTitle' : run.bankrupt?.why === 'multi' ? 'crisisMultiTitle' : 'crisisAgainTitle', { res })}</h2>
      <p class="small">${t(mode === 'rescue' ? 'crisisText' : 'crisisOverText', { res })}</p>
      ${offers.length ? `<div class="crisis-offers">${offers.map(o => `<button class="crisis-opt" data-rescue="${o.r}" ${o.ok ? '' : 'disabled'}>
          <span class="co-give ${o.r}">${icon(RES_ICON[o.r], 'sm')} −${o.cost} ${t('m_' + o.r)}</span><span class="co-arrow">${icon('arrowRight', 'sm')}</span><span class="co-get ${r0}">+${o.gain} ${res}</span>
          <span class="tiny muted co-have">${o.ok ? t('crisisHave', { n: run.meters[o.r] }) : t('crisisTooLow', { n: run.meters[o.r] })}</span></button>`).join('')}</div>
        <div class="tiny crisis-warn">${icon('alert', 'sm')} ${t('crisisOnce')}</div>` : ''}
      <div class="row wrap" style="gap:8px;justify-content:center;margin-top:14px">
        ${mode === 'rescue' ? `<button class="btn" data-crisis="stop">${t('crisisStop')}</button>` : `<button class="btn primary" data-crisis="results">${icon('chart', 'sm')} ${t('seeResults')}</button>`}</div></div>`;
    (el.querySelector('.sim') || el).append(box);
    box.querySelector('button:not([disabled])')?.focus();
    box.querySelectorAll('[data-rescue]').forEach(b => {
      b.onclick = () => {
        const o = offers.find(x => x.r === b.dataset.rescue); if (!o?.ok) return;
        run.meters[o.r] -= o.cost; run.meters[r0] += o.gain;
        run.rescue = { from: o.r, to: r0, cost: o.cost, gain: o.gain };
        persist(); box.remove();
        redraw({ [o.r]: -o.cost, [r0]: o.gain });
        pop('you', o.r, -o.cost, 0, 2); pop('you', r0, o.gain, 1, 2);
        setTimeout(advance, reducedMotion() ? 0 : 900);
      };
    });
    const stop = box.querySelector('[data-crisis="stop"]');
    if (stop) stop.onclick = () => { run.gaveUp = r0; persist(); box.remove(); finish(); };
    const res2 = box.querySelector('[data-crisis="results"]');
    if (res2) res2.onclick = () => { box.remove(); finish(); };
  }
  function advance() {
    if (crisisCheck()) return;
    stopCinematic(); clearStage();
    const prevLoc = s.nodes[run.node].location;
    enterNode(run.pendingNext);
    Object.assign(shownMoods, run.moods);
    const moved = s.nodes[run.node].location !== prevLoc;
    if (moved && camMode === 'zoom') {
      // pull out briefly, then dive into the next room
      setCamera(FULL_VB);
      setTimeout(() => setCamera(camTarget()), reducedMotion() ? 0 : 650);
    }
    cinePlaying = true; redraw();
    setTimeout(() => { cinePlaying = false; stage(); }, moved && !reducedMotion() ? 1500 : 250);
  }
  function finish() {
    stopTimer();
    const result = { ...analyse(s, run), officeSpent: run.officeSpent || 0 };
    if (run.rescue) result.rescue = run.rescue;
    if (run.bankrupt || run.gaveUp) Object.assign(result, { passed: false, grade: 'C', outOf: run.bankrupt?.res || run.gaveUp, gaveUp: !run.bankrupt });
    const reward = completeSim(s, result);
    sessionStorage.setItem('lq.reward', JSON.stringify(reward));
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    go(`#/sim/${s.id}/review`);
  }

  // ------------------------------------------------------------ input
  svg.addEventListener('click', e => {
    const a = e.target.closest('[data-actor]'), o = e.target.closest('[data-obj]');
    const n = s.nodes[run.node];
    const id = a?.dataset.actor || o?.dataset.obj;
    if (id && run.phase === 'decide' && (n.investigate || []).some(i => i.target === id)) return investigate(id);
    if (a && id !== 'you' && !(n.cast || []).includes(id)) {
      const c = s.characters[id];
      modal(`<div class="modal-body"><div class="row"><svg width="60" height="76" viewBox="-22 -76 44 82">${figure(c, false, shownMoods[id])}</svg><div><h2 style="margin:0">${esc(c.name)}</h2><div class="muted">${esc(L(c.role))}</div></div></div><p class="small muted" style="margin-top:14px">${t('notInScene')}</p></div><div class="modal-foot"><button class="btn" data-close>${t('close')}</button></div>`);
      return;
    }
    // clicking the scene finishes typing, then continues the conversation
    if (typer) return finishTyping();
    if (tab !== 'dialog') return;
    const act = pane.querySelector('[data-act]')?.dataset.act;
    if (act === 'more' || act === 'decide' || (act === 'next' && !cinePlaying)) primary(act);
  });
  svg.addEventListener('keydown', e => { if (e.key === 'Enter') e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  $$('[data-tab]', el).forEach(b => { b.onclick = () => { tab = b.dataset.tab; redraw(); }; });
  const onKey = e => {
    if (tab !== 'dialog' || e.target.matches('input, textarea')) return;
    const n = s.nodes[run.node];
    if (run.phase === 'decide' && n.choices && /^[1-9]$/.test(e.key)) { const ids = run.order?.node === run.node ? run.order.ids : n.choices.map(c => c.id); const id = ids[+e.key - 1]; if (id) choose(id); }
  };
  document.addEventListener('keydown', onKey);
  const onResize = () => layout();
  window.addEventListener('resize', onResize);

  drawCamButton();
  cinePlaying = true; redraw();
  // opening shot: whole office, then zoom into the room where the conversation happens
  setTimeout(() => setCamera(camTarget()), reducedMotion() ? 0 : 350);
  setTimeout(() => { cinePlaying = false; stage(); }, reducedMotion() ? 50 : 1500);
  return () => { document.removeEventListener('keydown', onKey); window.removeEventListener('resize', onResize); stopTimer(); stopCinematic(); cancelAnimationFrame(camRaf); finishTyping(); };
}

// ---------------------------------------------------------------- review
function radar(comps) {
  const keys = settings().competencies; const n = keys.length; const cx = 170, cy = 150, R = 105;
  const pt = (i, v) => { const a = -Math.PI / 2 + 2 * Math.PI * i / n; return [cx + R * v / 100 * Math.cos(a), cy + R * v / 100 * Math.sin(a)]; };
  const rings = [25, 50, 75, 100].map(v => `<polygon points="${keys.map((_, i) => pt(i, v).join(',')).join(' ')}" fill="none" stroke="${v === 50 ? 'rgba(176,111,0,.45)' : 'rgba(14, 58, 47,.14)'}" ${v === 50 ? 'stroke-dasharray="4 4"' : ''}/>`).join('');
  const axes = keys.map((_, i) => { const [x, y] = pt(i, 100); return `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="rgba(14, 58, 47,.14)"/>`; }).join('');
  const shape = keys.map((k, i) => pt(i, comps[k.id]).join(',')).join(' ');
  const labels = keys.map((k, i) => { const [x, y] = pt(i, 128); return `<text x="${x}" y="${y + 4}" text-anchor="${x > cx + 10 ? 'start' : x < cx - 10 ? 'end' : 'middle'}">${esc(L(k.label))} <tspan fill="#0E3A2F" font-weight="800">${comps[k.id]}</tspan></text>`; }).join('');
  return `<svg class="radar" viewBox="-100 0 540 300" style="width:100%;max-width:520px" role="img" aria-label="${t('competencies')}">${rings}${axes}<polygon points="${shape}" fill="rgba(120,250,174,.38)" stroke="#0E3A2F" stroke-width="2.2"/>${keys.map((k, i) => { const [x, y] = pt(i, comps[k.id]); return `<circle cx="${x}" cy="${y}" r="4.5" fill="#78FAAE" stroke="#0E3A2F" stroke-width="2"/>`; }).join('')}${labels}</svg>`;
}

function review(el, s) {
  const rec = S.p.sims[s.id];
  if (!rec?.last) return go(`#/sim/${s.id}`);
  const a = rec.last;
  const tp = topic(s.topic);
  const reward = JSON.parse(sessionStorage.getItem('lq.reward') || 'null');
  sessionStorage.removeItem('lq.reward');
  const nd = reward?.newDepth;
  const meterRow = k => { const d = a.meters[k] - a.start[k]; const maxV = Math.max(cap(), a.meters[k], 1); return `<div class="meter ${k}" style="width:100%"><div class="m-head"><span>${icon({ reputation: 'heart', budget: 'wallet', productivity: 'trend' }[k], 'sm')} ${t('m_' + k)}</span><b>${a.meters[k]} <span class="${d >= 0 ? 'mint' : 'red'} small">(${d >= 0 ? '+' : ''}${d})</span></b></div><div class="progress"><i style="width:${Math.min(100, (a.meters[k] / maxV) * 100).toFixed(1)}%;background:${resColor(k)}"></i></div></div>`; };
  const unlockedNext = !!nd;

  el.innerHTML = `<div class="content">
    <div class="card review-hero ${a.passed ? 'glow' : ''}" style="margin-bottom:18px">
      <div><div class="row" style="gap:16px;align-items:center"><div class="grade-tile grade-${a.grade || simGrade(a.passed, a.timeline)}" title="${t('gradeTitle')}"><b>${a.grade || simGrade(a.passed, a.timeline)}</b><span>${t('grade')}</span></div>
        <div><div class="verdict ${a.passed ? 'mint' : 'gold'}">${a.passed ? t('simComplete') : t('simNotYet')}</div><div class="tiny muted">${t('grade_' + (a.grade || simGrade(a.passed, a.timeline)))}${rec.bestGrade && rec.bestGrade !== (a.grade || simGrade(a.passed, a.timeline)) ? ` · ${t('bestGrade')}: <b>${rec.bestGrade}</b>` : ''}</div></div></div>
        <h1 style="margin:6px 0">${esc(L(s.title))}</h1>
        <div class="row wrap" style="gap:8px">${reward?.xp ? `<span class="chip gold">${icon('bolt', 'sm')} +${reward.xp} XP</span>` : ''}${reward?.fastTrack && nd ? `<span class="chip fast-chip">${icon('bolt', 'sm')} ${t('fastTrackDone', { n: nd.depth })} · ${esc(L(nd.title))}</span>` : unlockedNext ? `<span class="chip mint">${icon('layers', 'sm')} ${t('depthUnlocked')}: ${t('depth')} ${nd.depth} · ${esc(L(nd.title))}</span>` : ''}<span class="chip">${t('attempt')} ${rec.attempts}</span></div>
        <div class="row" style="align-items:flex-start;margin-top:16px;gap:12px">${mentorAvatar(40)}<div id="summary" class="small" style="flex:1"><span class="typing"><i></i><i></i><i></i></span> <span class="muted">${t('mentorWriting')}</span></div></div>
      </div>
      <div style="width:min(300px,100%)" class="stack"><div class="upper">${t('inSimResult')}</div>${['reputation', 'budget', 'productivity'].map(meterRow).join('')}
        ${reward?.res ? `<div class="small" style="margin-top:6px">${reward.penalty ? `<span class="red" style="font-weight:700">${t('penaltyApplied')}</span>` : `<b>${t('resourcesKept')}</b>`}<div class="res-impact-row" style="margin-top:6px">${RES.map((r, idx) => { const v = reward.res[r]?.applied || 0; return `<span class="res-impact-pill ${r} ${v < 0 ? 'neg' : ''}" style="--delay:${idx * 90}ms;padding:5px 9px">${icon(RES_ICON[r], 'sm')}<b class="res-num">${v > 0 ? '+' : ''}${v}</b><span class="res-lbl">${t('m_' + r)}</span></span>`; }).join('')}</div></div>` : ''}</div>
    </div>
    ${a.passed && !reward?.fastTrack && fastTrackTarget(s) ? `<div class="fast-box" style="margin-bottom:18px">${icon('bolt', 'sm')}<div><b>${t('fastTrackAlmostTitle')}</b><div class="small">${t('fastTrackAlmost', { n: fastTrackTarget(s).depth, title: esc(L(fastTrackTarget(s).title)) })}</div></div></div>` : ''}
    ${a.rescue ? `<div class="fast-box" style="margin-bottom:18px">${icon('alert', 'sm')}<div><b>${t('rescueUsedTitle')}</b><div class="small">${t('rescueUsed', { cost: a.rescue.cost, from: t('m_' + a.rescue.from), gain: a.rescue.gain, to: t('m_' + a.rescue.to) })}</div></div></div>` : ''}
    ${a.passed ? '' : a.outOf ? `<div class="card crisis-review" style="margin-bottom:18px"><div class="row" style="align-items:flex-start">${icon(RES_ICON[a.outOf])}<div><b>${a.gaveUp ? t('gaveUpTitle', { res: t('m_' + a.outOf) }) : t('outOfTitle', { res: t('m_' + a.outOf) })}</b><p class="small muted" style="margin:4px 0 0">${t('outOfText')} <a href="#/journey?res=${a.outOf}">${t('findBoosts')} →</a></p></div></div></div>`
      : `<div class="card" style="border-color:rgba(176,111,0,.35);background:var(--gold-dim);margin-bottom:18px"><div class="row" style="align-items:flex-start">${icon('info')}<div><b>${t('notYetTitle')}</b><p class="small muted" style="margin:4px 0 0">${esc(L(s.pass?.hint))} ${t('progressKept')}</p></div></div></div>`}
    <div class="grid" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr)" id="rgrid">
      <div class="card"><h3>${t('competencies')}</h3><div style="display:grid;place-items:center">${radar(a.comps)}</div><p class="tiny muted" style="text-align:center">${t('radarNote')}</p></div>
      <div class="card stack"><div><h3 class="mint">${icon('check', 'sm')} ${t('strengths')}</h3><ul class="list-good small" id="strengths">${a.strengths.map(x => `<li>${esc(x)}</li>`).join('') || `<li class="muted">${t('noneYet')}</li>`}</ul></div>
        <div><h3 class="gold">${icon('trend', 'sm')} ${t('improvements')}</h3><ul class="list-imp small" id="improvements">${a.improvements.map(x => `<li>${esc(x)}</li>`).join('') || `<li class="muted">${t('nothingMajor')}</li>`}</ul></div>
        <div id="coachq"></div></div>
      <div class="card" id="timeline"><h3>${t('decisionTimeline')}</h3><div class="timeline">${a.timeline.map((d, i) => `<div class="tl-item ${d.grade}"><div class="tiny muted">${t('decision')} ${i + 1} · ${esc(d.objective)}</div><b class="small">${esc(d.label)}</b><div class="row wrap small" style="gap:6px;margin-top:4px">${Object.entries(d.effects).filter(([, v]) => v).map(([k, v]) => resChip(k, v)).join('')}</div><div class="small muted" style="margin-top:4px">${esc(d.note)}</div></div>`).join('')}</div></div>
      <div class="card"><h3>${t('alternatives')}</h3>${a.timeline.filter(d => d.best).map(d => `<div style="padding:10px 0;border-bottom:1px solid var(--line)"><div class="tiny muted">${esc(d.objective)}</div><div class="small"><b>${t('youCouldHave')}</b> ${esc(d.best.label)}</div><div class="small muted">${esc(d.best.note)}</div></div>`).join('') || `<p class="small muted">${t('bestPath')}</p>`}
        <h3 style="margin-top:18px">${t('revisit')}</h3><div class="stack">${a.recommended.map(id => { const m = mission(id); return `<a class="row small card flat" style="padding:10px 12px" href="#/mission/${id}">${icon('book', 'sm')} ${esc(L(m.title))} <span class="muted" style="margin-left:auto">${t('type_' + m.type)}</span></a>`; }).join('')}</div></div>
    </div>
    <div class="row wrap" style="justify-content:center;margin:24px 0 10px;gap:10px">
      <button class="btn primary lg" data-act="cont">${icon('map')} ${t('continueJourney')}</button>
      <button class="btn" data-act="card">${icon('download')} ${t('shareCard')}</button>
      ${!canPlaySim(s) ? `<a class="btn" href="#/sim/${s.id}">${icon('lock')} ${t('retryLocked')}</a>` : `<button class="btn" data-act="retry">${icon('refresh')} ${t('retrySim')}</button>`}
      <button class="btn" data-act="decisions">${icon('route')} ${t('reviewDecisions')}</button>
      <button class="btn" data-act="mentor">${icon('assistant')} ${t('askMentor')}</button>
    </div>
    <p class="tiny muted" style="text-align:center">${t('coachingOnly')}</p>
    <style>@media (max-width:900px){#rgrid{grid-template-columns:minmax(0,1fr)!important}}</style></div>`;

  $('[data-act="cont"]', el).onclick = () => go(unlockedNext ? `#/journey?unlocked=${nd.depth}` : '#/journey');
  $('[data-act="card"]', el).onclick = () => resultCard(s, a, rec);
  const retry = $('[data-act="retry"]', el);
  if (retry) retry.onclick = () => { enterFullscreen(); delete S.p.simRun[s.id]; save(); go(`#/sim/${s.id}/play`); };
  $('[data-act="decisions"]', el).onclick = () => $('#timeline', el).scrollIntoView({ behavior: 'smooth' });
  $('[data-act="mentor"]', el).onclick = () => go(`#/mentor?ask=${encodeURIComponent(t('askAboutSim', { title: L(s.title) }))}`);

  if (reward && (reward.xp || reward.achievements.length)) setTimeout(() => rewardOverlay(reward, { title: a.passed ? t('simComplete') : t('goodAttempt'), subtitle: L(s.title), continueLabel: t('seeReview'), feedback: { sim: s.id } }), 300);

  // AI review (LLM if configured, otherwise the authored analysis stays)
  const offlineSummary = a.passed ? t('offlineSummaryPass', { net: (a.net >= 0 ? '+' : '') + a.net }) : t('offlineSummaryFail', { net: (a.net >= 0 ? '+' : '') + a.net });
  fetch('/api/ai/review', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sim: s.id, lang: S.lang, log: a.timeline, meters: a.meters, passed: a.passed, analysis: { comps: a.comps, strengths: a.strengths, improvements: a.improvements } }) })
    .then(r => r.json()).catch(() => ({ mode: 'offline' }))
    .then(res => {
      const sum = $('#summary', el); if (!sum) return;
      if (res.mode === 'llm' && res.summary) {
        sum.innerHTML = `${esc(res.summary)} <span class="chip mint" style="padding:0 6px">${t('aiGenerated')}</span>`;
        if (res.strengths?.length) $('#strengths', el).innerHTML = res.strengths.map(x => `<li>${esc(x)}</li>`).join('');
        if (res.improvements?.length) $('#improvements', el).innerHTML = res.improvements.map(x => `<li>${esc(x)}</li>`).join('');
        if (res.coachingQuestion) $('#coachq', el).innerHTML = `<div class="explain"><b class="small">${t('reflectOn')}</b><div class="small">${esc(res.coachingQuestion)}</div></div>`;
      } else sum.textContent = offlineSummary;
    });
}

export function render(el, { parts }) {
  const s = sim(parts[0]);
  if (!s) { el.innerHTML = `<div class="content empty">${t('notFound')}</div>`; return; }
  const mode = parts[1];
  if (mode === 'play') return play(el, s);
  if (mode === 'review') return review(el, s);
  return intro(el, s);
}
void mandatory; void hexPoints;

