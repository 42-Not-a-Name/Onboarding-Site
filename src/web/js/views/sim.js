import { S, L, sim, topic, simState, lockReasons, mandatory, done, save, completeSim, settings, mission, resource, topics, topicUnlocked, RES, RES_ICON, resColor, simRequirements, depthOf, cap } from '../state.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { playerFigure } from '../character.js';
import { esc, $, $$, rewardOverlay, hexPoints, mentorAvatar, modal, resBar, resChip, reasonText, reqTitle } from '../ui.js';
import { go } from '../app.js';

// ---------------------------------------------------------------- isometric office scene
export const iso = (x, y) => [500 + (x - y) * 40, 92 + (x + y) * 20];
const ZONES = {
  office: [0, 0, 3.8, 3.8], meeting: [8.2, 0, 12, 3.8], team: [4, 4, 8, 8], production: [0, 8.2, 3.8, 12], hr: [8.2, 8.2, 12, 12],
};
const SPOTS = {
  office: { you: [2.3, 2.7], cast: [[3.3, 1.7], [3.3, 3.2], [1.2, 3.3], [2.6, 0.6], [0.9, 0.8], [3.6, 2.4]] },
  meeting: { you: [9.0, 3.3], cast: [[10.9, 3.3], [11.5, 1.5], [9.4, 0.6], [11.6, 0.5], [8.6, 1.9], [11.6, 3.4]] },
  team: { you: [5.2, 7.7], cast: [[6.9, 6.0], [5.0, 5.9], [7.7, 4.9], [6.2, 4.4], [7.6, 7.4], [4.3, 7.4]] },
  production: { you: [3.4, 10.4], cast: [[2.0, 11.6], [3.6, 8.9], [0.8, 11.7], [2.9, 11.8], [3.7, 11.8], [1.2, 9.9]] },
  hr: { you: [9.2, 10.9], cast: [[10.8, 9.8], [11.3, 11.1], [9.2, 8.6], [10.0, 11.7], [11.6, 9.9], [8.6, 9.8]] },
};
const ZONE_RUG = { office: '#8FCFB0', meeting: '#9EC6E8', team: '#A7DDB8', production: '#B9B4A6', hr: '#E8B9A6' };
const OBJECTS = { tracker: [1.85, 1.55], policy: [0.45, 3.0], calendar: [5.1, 4.6] };

export function poly(pts) { return pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' '); }
export function box(x, y, w, d, h, top = '#2a3d38', left = '#1d2c28', right = '#16231f') {
  const a = iso(x, y), b = iso(x + w, y), c = iso(x + w, y + d), e = iso(x, y + d);
  const up = p => [p[0], p[1] - h];
  return `<polygon points="${poly([e, c, up(c), up(e)])}" fill="${left}"/><polygon points="${poly([b, c, up(c), up(b)])}" fill="${right}"/><polygon points="${poly([up(a), up(b), up(c), up(e)])}" fill="${top}"/>`;
}
function zoneLabel(id) { return t('zone_' + id); }

function sceneStatic() {
  const floor = [iso(0, 0), iso(12, 0), iso(12, 12), iso(0, 12)];
  let grid = '';
  for (let i = 1; i < 12; i++) { const [a, b] = [iso(i, 0), iso(i, 12)], [c, d] = [iso(0, i), iso(12, i)]; grid += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/><line x1="${c[0]}" y1="${c[1]}" x2="${d[0]}" y2="${d[1]}"/>`; }
  const wallL = [iso(0, 12), iso(0, 0), [iso(0, 0)[0], iso(0, 0)[1] - 70], [iso(0, 12)[0], iso(0, 12)[1] - 70]];
  const wallR = [iso(0, 0), iso(12, 0), [iso(12, 0)[0], iso(12, 0)[1] - 70], [iso(0, 0)[0], iso(0, 0)[1] - 70]];
  const windows = [1.2, 4.6, 9, 10.6].map(k => { const a = iso(k, 0), b = iso(k + 1, 0); return `<polygon points="${poly([[a[0], a[1] - 58], [b[0], b[1] - 58], [b[0], b[1] - 22], [a[0], a[1] - 22]])}" fill="#BFE8FF" stroke="#2C9A73" stroke-width="2"/>`; }).join('');
  const zones = Object.entries(ZONES).map(([id, [x0, y0, x1, y1]]) => {
    const pts = [iso(x0, y0), iso(x1, y0), iso(x1, y1), iso(x0, y1)];
        return `<g class="zone" data-zone="${id}"><polygon class="zone-floor" points="${poly(pts)}" fill="${ZONE_RUG[id]}" stroke="rgba(255,255,255,.5)" stroke-width="2" stroke-dasharray="1 0"/></g>`;
  }).join('');
  const LABEL_POS = { office: [500, 70, 'middle'], meeting: [968, 362, 'end'], production: [32, 362, 'start'], hr: [500, 600, 'middle'], team: [338, 336, 'middle'] };
  const labels = Object.entries(LABEL_POS).map(([id, [lx, ly, anchor]]) => `<g class="zone" data-zone="${id}"><text class="zone-label" x="${lx}" y="${ly}" text-anchor="${anchor}" paint-order="stroke" stroke="#FFFFFF" stroke-width="5">${esc(zoneLabel(id))}</text></g>`).join('');
  const mon = iso(1.85, 1.55);
  const furniture = [
    // office
    box(1.1, 1.1, 1.6, 0.8, 16, '#F6F0E1', '#D9CFB8', '#C4B89C'),
    `<g><rect x="${mon[0] - 16}" y="${mon[1] - 46}" width="32" height="22" rx="2" fill="#0A2C23" stroke="#78FAAE" stroke-width="1.2"/><rect x="${mon[0] - 11}" y="${mon[1] - 41}" width="8" height="3" fill="#EF6464"/><rect x="${mon[0] - 1}" y="${mon[1] - 41}" width="10" height="3" fill="#EF6464"/><rect x="${mon[0] - 11}" y="${mon[1] - 35}" width="18" height="3" fill="#78FAAE"/><rect x="${mon[0] - 2}" y="${mon[1] - 24}" width="4" height="6" fill="#2E5A4B"/></g>`,
    box(0.15, 2.4, 0.5, 1.2, 46, '#4a3a2a', '#3a2c1f', '#2c2118'),
    box(3.0, 0.3, 0.5, 0.5, 22, '#2f6b4f', '#24523d', '#1b3f2f'),
    // meeting
    box(9.2, 1.2, 2.0, 1.2, 12, '#F6F0E1', '#D9CFB8', '#C4B89C'),
    ...[[9.0, 0.8], [10.2, 0.8], [9.0, 2.6], [10.2, 2.6]].map(([a, b]) => box(a, b, 0.4, 0.35, 8, '#2C9A73', '#1F7A5A', '#1C6B51')),
    // team desks
    ...[[4.5, 4.7], [6.3, 4.7], [4.5, 6.3], [6.3, 6.3]].map(([a, b]) => box(a, b, 1.2, 0.7, 14, '#F6F0E1', '#D9CFB8', '#C4B89C') + (() => { const p = iso(a + 0.6, b + 0.2); return `<rect x="${p[0] - 10}" y="${p[1] - 32}" width="20" height="13" rx="2" fill="#0A2C23" stroke="#5EE2C6" stroke-width="1"/>`; })()),
    box(7.3, 4.3, 0.5, 0.5, 18, '#7a5a3a', '#5a4229', '#46331f'),
    // production
    box(0.4, 8.6, 2.6, 0.9, 30, '#4a5753', '#333f3b', '#28322f'),
    box(0.4, 10.4, 1.4, 1.2, 38, '#5b6763', '#3d4845', '#2f3836'),
    `<g>${(() => { const a = iso(0.4, 9.6), b = iso(3.6, 9.6); return `<line x1="${a[0]}" y1="${a[1] - 10}" x2="${b[0]}" y2="${b[1] - 10}" stroke="#F5C76B" stroke-width="4" stroke-dasharray="8 6"/>`; })()}</g>`,
    // plants
    ...[[3.6, 0.2], [11.6, 3.5], [0.2, 7.6], [11.6, 11.6], [7.8, 7.8], [3.9, 4.1]].map(([a, b]) => { const p = iso(a, b); return `<g transform="translate(${p[0]} ${p[1]})"><path d="M-8 0h16l-3 -14h-10z" fill="#D9825B"/><circle cy="-22" r="12" fill="#2C9A73"/><circle cx="-7" cy="-17" r="8" fill="#4DC495"/><circle cx="7" cy="-28" r="7" fill="#78FAAE"/></g>`; }),
    // hr
    box(9.2, 9.0, 1.4, 0.8, 14, '#F6F0E1', '#D9CFB8', '#C4B89C'),
    box(11.2, 8.5, 0.6, 1.2, 34, '#4a3a2a', '#3a2c1f', '#2c2118'),
  ].join('');
  return `<polygon points="${poly(wallL)}" fill="#E9E2D0"/><polygon points="${poly(wallR)}" fill="#F6F0E1"/><path d="M${iso(0, 12)[0]} ${iso(0, 12)[1] - 8} L${iso(0, 0)[0]} ${iso(0, 0)[1] - 8} L${iso(12, 0)[0]} ${iso(12, 0)[1] - 8}" stroke="#2C9A73" stroke-width="8" fill="none"/>${windows}
    <polygon points="${poly(floor)}" fill="#C9A77E"/><polygon points="${poly(floor)}" fill="url(#wood)"/>
    <defs><pattern id="wood" width="40" height="20" patternUnits="userSpaceOnUse" patternTransform="skewX(-63)"><rect width="40" height="20" fill="#C9A77E"/><path d="M0 19.5h40" stroke="#B48F65" stroke-width="1"/><path d="M20 0v20" stroke="#B48F65" stroke-width=".6"/></pattern></defs>
    <g stroke="rgba(120,80,40,.10)" stroke-width="1">${grid}</g>${zones}${furniture}${labels}`;
}

const MOOD_EMOJI = { happy: '😊', neutral: '😐', worried: '😟', sad: '😢', angry: '😠', surprised: '😮' };
function face(mood, hair) {
  const brow = hair || '#3B2A20';
  const eyes = (r = 1.3) => `<circle cx="-3.6" cy="-54" r="${r}" fill="#2a1f18"/><circle cx="3.6" cy="-54" r="${r}" fill="#2a1f18"/>`;
  const cheeks = (o = .5) => `<circle cx="-6.5" cy="-51" r="1.8" fill="#FF9A85" opacity="${o}"/><circle cx="6.5" cy="-51" r="1.8" fill="#FF9A85" opacity="${o}"/>`;
  const mouth = (d, fill = 'none') => `<path d="${d}" stroke="#7a3b2e" stroke-width="1.3" fill="${fill}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const brows = (l, r) => `<path d="${l} ${r}" stroke="${brow}" stroke-width="1.5" stroke-linecap="round" fill="none"/>`;
  switch (mood) {
    case 'happy': return `<path d="M-5.3 -53.4 Q-3.6 -56.6 -1.9 -53.4 M1.9 -53.4 Q3.6 -56.6 5.3 -53.4" stroke="#2a1f18" stroke-width="1.5" fill="none" stroke-linecap="round"/>${mouth('M-4.3 -50.6 Q0 -44.6 4.3 -50.6 Z', '#7a3b2e')}${cheeks(.9)}`;
    case 'neutral': return eyes() + mouth('M-2.8 -49.4 L2.8 -49.4') + cheeks(.3);
    case 'worried': return eyes() + brows('M-6.2 -57.4 L-2.2 -59.6', 'M2.2 -59.6 L6.2 -57.4') + mouth('M-3.6 -48.8 Q-1.8 -50.6 0 -48.8 Q1.8 -47 3.6 -48.8') + cheeks(.25);
    case 'sad': return eyes(1.2) + brows('M-6.2 -57.2 L-2.2 -59.6', 'M2.2 -59.6 L6.2 -57.2') + mouth('M-3.6 -47.6 Q0 -51.2 3.6 -47.6') + '<path d="M-4.6 -52.4 q1.3 2.6 0 3.4 q-1.3 -.8 0 -3.4" fill="#7FD3FF"/>';
    case 'angry': return '<circle cx="0" cy="-55" r="10.5" fill="#E5484D" opacity=".22"/>' + eyes(1.4) + brows('M-6.4 -59.8 L-1.8 -57.4', 'M1.8 -57.4 L6.4 -59.8') + mouth('M-3.6 -48 Q0 -50.8 3.6 -48');
    case 'surprised': return eyes(1.9) + brows('M-6 -59.4 Q-3.8 -61.6 -1.8 -60', 'M1.8 -60 Q3.8 -61.6 6 -59.4') + '<ellipse cx="0" cy="-48.6" rx="1.8" ry="2.4" fill="#7a3b2e"/>' + cheeks(.4);
    default: return eyes() + mouth('M-3.4 -50 Q0 -47.2 3.4 -50') + cheeks(.5);
  }
}
export function figure(c, you = false, mood = 'default') {
  if (you) return playerFigure();
  const shirt = c.shirt, skin = c.skin || '#E5BE9C', hair = c.hair || '#3B2A20';
  return `<ellipse cx="0" cy="0" rx="15" ry="6" fill="rgba(0,0,0,.45)"/>
    <g class="a-body"><rect x="-7" y="-20" width="6" height="20" rx="2" fill="#1d2a3a"/><rect x="1" y="-20" width="6" height="20" rx="2" fill="#1d2a3a"/>
    <path d="M-12 -22 Q-12 -46 0 -46 Q12 -46 12 -22 Z" fill="${shirt}"/><rect x="-15" y="-42" width="5" height="18" rx="2.5" fill="${shirt}" opacity=".85"/><rect x="10" y="-42" width="5" height="18" rx="2.5" fill="${shirt}" opacity=".85"/>
    <circle cx="0" cy="-55" r="10.5" fill="${skin}"/><path d="M-10.5 -56 Q-10 -68 0 -67 Q10 -68 10.5 -56 Q6 -61 0 -61 Q-6 -61 -10.5 -56Z" fill="${hair}"/>
    <g class="face">${face(mood, hair)}</g></g>`;
}
function actorInner(id, c, { you = false, hot = false, mood } = {}) {
  const name = you ? t('you') : c.name;
  const w = name.length * 7.4 + 16;
  return `${hot ? '<circle class="glowring" cx="0" cy="-40" r="44" fill="none" stroke="#F5C76B" stroke-width="2"/>' : ''}
    <rect x="-26" y="-112" width="52" height="118" rx="18" fill="transparent"/>
    <g class="fig"><g transform="scale(1.3)">${figure(c, you, mood)}</g></g>
    <g transform="translate(0 -106)"><rect class="tag-bg" x="${-w / 2}" y="-11" width="${w}" height="20" rx="10" ${you ? 'stroke="#78FAAE"' : ''}/><text class="tag" text-anchor="middle" y="4">${esc(name)}</text></g>
    ${hot ? '<g transform="translate(20 -100)"><circle r="9" fill="#F5C76B"/><text y="4" text-anchor="middle" font-size="12" font-weight="800" fill="#2a2110">?</text></g>' : ''}`;
}
function actorSvg(id, c, [x, y], opts = {}) {
  const [px, py] = iso(x, y);
  const name = opts.you ? t('you') : c.name;
  return `<g class="actor ${opts.hot ? 'hot' : ''}" data-actor="${id}" style="transform:translate(${px}px,${py}px)" tabindex="0" role="button" aria-label="${esc(name)}${c.role ? ', ' + esc(L(c.role)) : ''}">${actorInner(id, c, opts)}</g>`;
}
function objPos(id, zone, idx = 0) {
  const [x0, y0, x1, y1] = ZONES[zone] || ZONES.team;
  const p = OBJECTS[id];
  if (p && p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1) return p;
  return [x0 + 0.55 + idx * 1.1, y0 + 0.45];
}
function objectHot(id, label, zone, idx) {
  const [px, py] = iso(...objPos(id, zone, idx));
  return `<g class="hot" data-obj="${id}" tabindex="0" role="button" aria-label="${esc(label)}" transform="translate(${px} ${py - 40})"><circle class="glowring" r="24" fill="none" stroke="#F5C76B" stroke-width="2"/><circle r="11" fill="#F5C76B"/><text y="4.5" text-anchor="middle" font-size="13" font-weight="800" fill="#2a2110">?</text></g>`;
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
  return { passed, net, flagOk, comps, timeline, strengths, improvements, recommended: recIds, meters: { ...m }, start: { ...start } };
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
          <div class="row" style="gap:8px"><span class="chip gold">${icon('controller', 'sm')} ${t('workplaceSimulation')}</span><span class="chip">${esc(L(tp.title))}</span></div>
          <h1 style="font-size:34px;margin:14px 0 6px">${esc(L(s.title))}</h1>
          <p class="gold" style="font-weight:600">${esc(L(s.tagline))}</p>
          <p class="muted">${esc(L(s.briefing))}</p>
          <div class="meta-grid" style="grid-template-columns:repeat(2,1fr)"><div><span>${t('duration')}</span><b>~${s.minutes} min</b></div><div><span>${t('decisions')}</span><b>${pathRange(s)}</b></div></div>
          <h3>${t('objectives')}</h3>${s.objectives.map(o => `<div class="obj">${icon('target', 'sm')}<span>${esc(L(o))}</span></div>`).join('')}
          <div class="row wrap" style="margin-top:22px">
            ${st === 'locked' ? `<button class="btn" disabled>${icon('lock')} ${t('locked')}</button>` : run
              ? `<a class="btn gold lg" href="#/sim/${s.id}/play">${icon('play')} ${t('resume')}</a><button class="btn" data-act="restart">${icon('refresh')} ${t('restart')}</button>`
              : `<a class="btn gold lg" href="#/sim/${s.id}/play">${icon('play')} ${st === 'completed' ? t('replaySim') : t('startSim')}</a>`}
            ${S.p.sims[s.id]?.last ? `<a class="btn ghost" href="#/sim/${s.id}/review">${icon('chart')} ${t('lastResult')}</a>` : ''}
          </div>
          ${st === 'locked' ? `<div class="lock-box" style="margin-top:16px"><b class="small">${t('lockedBecause')}</b><ul class="small muted" style="margin:6px 0 0;padding-left:1.2em">${lockReasons({ t: tp }).map(r => `<li>${reasonText(r)}</li>`).join('')}</ul></div>` : ''}
        </div>
        <div style="background:radial-gradient(400px 300px at 50% 50%, rgba(120, 250, 174,.18), transparent 70%), var(--bg-2);border-left:1px solid var(--line);padding:24px;display:flex;flex-direction:column;gap:16px">
          <svg class="scene" viewBox="40 0 920 600" style="width:100%;height:auto">${sceneStatic()}${chars.map(([id, c], i) => actorSvg(id, c, SPOTS[c.home].cast[i % 3])).join('')}</svg>
          <div><div class="upper" style="margin-bottom:8px">${t('cast')}</div><div class="grid" style="grid-template-columns:1fr 1fr;gap:8px">${chars.map(([, c]) => `<div class="row small"><svg width="30" height="38" viewBox="-20 -72 40 76">${figure(c)}</svg><div><b>${esc(c.name)}</b><div class="tiny muted">${esc(L(c.role))}</div></div></div>`).join('')}</div></div>
          <div><div class="upper" style="margin-bottom:4px">${reqTitle(s)}</div><p class="tiny muted" style="margin:0 0 6px">${t('simStartsFrom')}</p>
            ${simRequirements(s).map(x => x.kind === 'res'
              ? `<div style="margin:10px 0 4px" class="row small"><span style="color:${resColor(x.r)}">${icon(RES_ICON[x.r], 'sm')} <b>${t('m_' + x.r)}</b> <span class="muted">– ${t('m_' + x.r + '_d')}</span></span><b style="margin-left:auto;color:${x.ok ? 'var(--mint)' : 'var(--text)'}">${x.have} / ${x.need}</b></div>${resBar(x.r, x.have, { req: x.need })}`
              : `<div class="req ${x.ok ? 'ok' : ''}" style="margin-top:10px">${icon(x.ok ? 'check' : 'book', 'sm')} ${t('lessonsInTopic', { title: esc(L(tp.title)) })} <b style="margin-left:auto">${x.have}/${x.need}</b></div>`).join('')}
            <p class="small" style="margin:12px 0 0;color:var(--gold)">${icon('info', 'sm')} ${t('simStakes', { pct: Math.round((settings().resources?.simFailPenalty ?? .1) * 100) })}</p></div>
        </div>
      </div></div></div>
    <style>@media (max-width:900px){.sim-intro-grid{grid-template-columns:1fr!important}}</style>`;
  const rs = el.querySelector('[data-act="restart"]');
  if (rs) rs.onclick = () => { delete S.p.simRun[s.id]; save(); go(`#/sim/${s.id}/play`); };
}

// ---------------------------------------------------------------- play
const FULL_VB = [20, -10, 960, 620];
function zoneView(z) {
  const [x0, y0, x1, y1] = ZONES[z] || ZONES.team;
  const pts = [iso(x0, y0), iso(x1, y0), iso(x1, y1), iso(x0, y1)];
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const minX = Math.min(...xs) - 70, maxX = Math.max(...xs) + 70, minY = Math.min(...ys) - 190, maxY = Math.max(...ys) + 34;
  return [minX, minY, maxX - minX, maxY - minY];
}
const reducedMotion = () => !!S.p.settings?.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;

function play(el, s) {
  const tp = topic(s.topic);
  if (simState(tp) === 'locked') return go(`#/sim/${s.id}`);
  let run = S.p.simRun[s.id] || Object.assign(newRun(), { node: s.start });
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
      <button class="btn ghost sm" data-act="exit">${icon('chevLeft', 'sm')} ${t('saveExit')}</button>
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
  function pop(id, k, v, i, n) {
    const p = document.createElement('div');
    p.className = `pop ${v > 0 ? 'up' : 'down'}`; p.dataset.at = id; p.dataset.ay = 8; p.dataset.dx = (i - (n - 1) / 2) * 78;
    p.style.setProperty('--c', resColor(k)); p.style.animationDelay = `${i * 200}ms`;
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
      return `<div class="meter ${v < 15 ? 'low' : ''} ${anim}" title="${t('m_' + k + '_d')}"><div class="m-head"><span>${icon(RES_ICON[k], 'sm')} ${t('m_' + k)}</span><b>${v}</b></div><div class="progress"><i style="width:${pct.toFixed(1)}%;background:${resColor(k)}"></i></div>${d ? `<span class="delta ${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : ''}${d}</span>` : ''}</div>`;
    }).join('');
    const done = run.log.length + (run.phase === 'reply' ? 0 : 1);
    $('#stepc', el).innerHTML = s.nodes[run.node].end ? t('wrapUp') : `${t('step')} <b>${done}</b> / ${run.log.length + (run.phase === 'reply' ? 0 : 0) + remaining(run.phase === 'reply' ? run.pendingNext : run.node)}`;
  }

  function drawScene() {
    const n = s.nodes[run.node];
    $$('.zone', el).forEach(z => z.classList.toggle('on', z.dataset.zone === n.location));
    const [x0, y0, x1, y1] = ZONES[n.location] || ZONES.team;
    const room = [iso(x0, y0), iso(x1, y0), iso(x1, y1), iso(x0, y1)];
    $('#dim', el).setAttribute('d', `M-400 -400H1400V1100H-400Z M${room.map(p => p.join(' ')).join(' L')}Z`);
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
    return `<div class="line"><div class="who"><svg viewBox="-20 -72 40 76" width="36" height="40">${figure(c, false, shownMoods[l.speaker])}</svg></div><div class="say"><b>${esc(c.name)} · <span style="color:var(--text-2);font-weight:500">${esc(L(c.role))}</span></b>${esc(L(l.text))}</div></div>`;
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
      html += `<div class="upper" style="margin-bottom:6px">${t('yourDecision')}</div><div class="choices">${n.choices.map((c, i) => `<button class="choice-btn" data-choice="${c.id}"><span class="key">${i + 1}</span><span>${esc(L(c.label))}</span></button>`).join('')}</div>`;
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
    run.reply = { label: L(c.label), lines: c.reply || [], effects: c.effects || {}, timedOut };
    run.pendingNext = resolveNext(c.next, run.flags);
    run.phase = 'reply'; persist();
    cinePlaying = true; lastSaid = `${run.node}:reply`;
    redraw(delta);
    cinematic(c, delta, changes, timedOut);
  }
  function advance() {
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
    const reward = completeSim(s, result);
    sessionStorage.setItem('lq.reward', JSON.stringify(reward));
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
      modal(`<div class="modal-body"><div class="row"><svg width="60" height="76" viewBox="-20 -72 40 76">${figure(c, false, shownMoods[id])}</svg><div><h2 style="margin:0">${esc(c.name)}</h2><div class="muted">${esc(L(c.role))}</div></div></div><p class="small muted" style="margin-top:14px">${t('notInScene')}</p></div><div class="modal-foot"><button class="btn" data-close>${t('close')}</button></div>`);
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
  $('[data-act="exit"]', el).onclick = () => { persist(); go(`#/sim/${s.id}`); };
  const onKey = e => {
    if (tab !== 'dialog' || e.target.matches('input, textarea')) return;
    const n = s.nodes[run.node];
    if (run.phase === 'decide' && n.choices && /^[1-9]$/.test(e.key)) { const c = n.choices[+e.key - 1]; if (c) choose(c.id); }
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
  const meterRow = k => { const d = a.meters[k] - a.start[k]; const maxV = Math.max(cap(), a.meters[k], 1); return `<div class="meter" style="width:100%"><div class="m-head"><span>${icon({ reputation: 'heart', budget: 'wallet', productivity: 'trend' }[k], 'sm')} ${t('m_' + k)}</span><b>${a.meters[k]} <span class="${d >= 0 ? 'mint' : 'red'} small">(${d >= 0 ? '+' : ''}${d})</span></b></div><div class="progress"><i style="width:${Math.min(100, (a.meters[k] / maxV) * 100).toFixed(1)}%;background:${resColor(k)}"></i></div></div>`; };
  const unlockedNext = !!nd;

  el.innerHTML = `<div class="content">
    <div class="card review-hero ${a.passed ? 'glow' : ''}" style="margin-bottom:18px">
      <div><div class="verdict ${a.passed ? 'mint' : 'gold'}">${a.passed ? t('simComplete') : t('simNotYet')}</div>
        <h1 style="margin:6px 0">${esc(L(s.title))}</h1>
        <div class="row wrap" style="gap:8px"><span class="chip gold">${icon('bolt', 'sm')} +${reward?.xp ?? 0} XP</span>${(reward?.achievements || []).map(x => `<span class="chip gold">${icon('trophy', 'sm')} ${esc(L(x.title))}</span>`).join('')}${unlockedNext ? `<span class="chip mint">${icon('layers', 'sm')} ${t('depthUnlocked')}: ${t('depth')} ${nd.depth} · ${esc(L(nd.title))}</span>` : ''}<span class="chip">${t('attempt')} ${rec.attempts}</span></div>
        <div class="row" style="align-items:flex-start;margin-top:16px;gap:12px">${mentorAvatar(40)}<div id="summary" class="small" style="flex:1"><span class="typing"><i></i><i></i><i></i></span> <span class="muted">${t('mentorWriting')}</span></div></div>
      </div>
      <div style="width:min(300px,100%)" class="stack"><div class="upper">${t('inSimResult')}</div>${['reputation', 'budget', 'productivity'].map(meterRow).join('')}
        ${reward?.res ? `<div class="small" style="margin-top:6px">${reward.penalty ? `<span class="red" style="font-weight:700">${t('penaltyApplied')}</span>` : `<b>${t('resourcesKept')}</b>`}<div class="res-impact-row" style="margin-top:6px">${RES.map((r, idx) => { const v = reward.res[r]?.applied || 0; return `<span class="res-impact-pill ${r} ${v < 0 ? 'neg' : ''}" style="--delay:${idx * 90}ms;padding:5px 9px">${icon(RES_ICON[r], 'sm')}<b class="res-num">${v > 0 ? '+' : ''}${v}</b><span class="res-lbl">${t('m_' + r)}</span></span>`; }).join('')}</div></div>` : ''}</div>
    </div>
    ${a.passed ? '' : `<div class="card" style="border-color:rgba(176,111,0,.35);background:var(--gold-dim);margin-bottom:18px"><div class="row" style="align-items:flex-start">${icon('info')}<div><b>${t('notYetTitle')}</b><p class="small muted" style="margin:4px 0 0">${esc(L(s.pass?.hint))} ${t('progressKept')}</p></div></div></div>`}
    <div class="grid" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr)" id="rgrid">
      <div class="card"><h3>${t('competencies')}</h3><div style="display:grid;place-items:center">${radar(a.comps)}</div><p class="tiny muted" style="text-align:center">${t('radarNote')}</p></div>
      <div class="card stack"><div><h3 class="mint">${icon('check', 'sm')} ${t('strengths')}</h3><ul class="list-good small" id="strengths">${a.strengths.map(x => `<li>${esc(x)}</li>`).join('') || `<li class="muted">${t('noneYet')}</li>`}</ul></div>
        <div><h3 class="gold">${icon('trend', 'sm')} ${t('improvements')}</h3><ul class="list-imp small" id="improvements">${a.improvements.map(x => `<li>${esc(x)}</li>`).join('') || `<li class="muted">${t('nothingMajor')}</li>`}</ul></div>
        <div id="coachq"></div></div>
      <div class="card" id="timeline"><h3>${t('decisionTimeline')}</h3><div class="timeline">${a.timeline.map((d, i) => `<div class="tl-item ${d.grade}"><div class="tiny muted">${t('decision')} ${i + 1} · ${esc(d.objective)}</div><b class="small">${esc(d.label)}</b><div class="row wrap small" style="gap:6px;margin-top:4px">${Object.entries(d.effects).map(([k, v]) => `<span class="chip ${v > 0 ? 'mint' : 'red'}" style="padding:1px 8px">${t('m_' + k)} ${v > 0 ? '+' : ''}${v}</span>`).join('')}</div><div class="small muted" style="margin-top:4px">${esc(d.note)}</div></div>`).join('')}</div></div>
      <div class="card"><h3>${t('alternatives')}</h3>${a.timeline.filter(d => d.best).map(d => `<div style="padding:10px 0;border-bottom:1px solid var(--line)"><div class="tiny muted">${esc(d.objective)}</div><div class="small"><b>${t('youCouldHave')}</b> ${esc(d.best.label)}</div><div class="small muted">${esc(d.best.note)}</div></div>`).join('') || `<p class="small muted">${t('bestPath')}</p>`}
        <h3 style="margin-top:18px">${t('revisit')}</h3><div class="stack">${a.recommended.map(id => { const m = mission(id); return `<a class="row small card flat" style="padding:10px 12px" href="#/mission/${id}">${icon('book', 'sm')} ${esc(L(m.title))} <span class="muted" style="margin-left:auto">${t('type_' + m.type)}</span></a>`; }).join('')}</div></div>
    </div>
    <div class="row wrap" style="justify-content:center;margin:24px 0 10px;gap:10px">
      <button class="btn primary lg" data-act="cont">${icon('map')} ${t('continueJourney')}</button>
      <button class="btn" data-act="retry">${icon('refresh')} ${t('retrySim')}</button>
      <button class="btn" data-act="decisions">${icon('route')} ${t('reviewDecisions')}</button>
      <button class="btn" data-act="mentor">${icon('assistant')} ${t('askMentor')}</button>
    </div>
    <p class="tiny muted" style="text-align:center">${t('coachingOnly')}</p>
    <style>@media (max-width:900px){#rgrid{grid-template-columns:1fr!important}}</style></div>`;

  $('[data-act="cont"]', el).onclick = () => go(unlockedNext ? `#/journey?unlocked=${nd.depth}` : '#/journey');
  $('[data-act="retry"]', el).onclick = () => { delete S.p.simRun[s.id]; save(); go(`#/sim/${s.id}/play`); };
  $('[data-act="decisions"]', el).onclick = () => $('#timeline', el).scrollIntoView({ behavior: 'smooth' });
  $('[data-act="mentor"]', el).onclick = () => go(`#/mentor?ask=${encodeURIComponent(t('askAboutSim', { title: L(s.title) }))}`);

  if (reward && (reward.xp || reward.achievements.length)) setTimeout(() => rewardOverlay(reward, { title: a.passed ? t('simComplete') : t('goodAttempt'), subtitle: L(s.title), continueLabel: t('seeReview') }), 300);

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
