// Gamified home: the leader's isometric office and the common space (kitchen),
// with a toggleable side panel. Every location offers a switch to the menu view.
import { S, L, save, nextStep, xpFor, minutesOf, targetSim, simRequirements, simReady, applyGrants, RES, RES_ICON, resColor, cap, streakNow, today,
  settings, grantReward, mission, done, allMissions, gainsFor, levelProgress, rankOf, depthInfo, maxDepth } from '../state.js';
import { t } from '../i18n.js';
import { icon, TYPE_ICON } from '../icons.js';
import { esc, $, $$, modal, toast, mentorAvatar, gainChips, resChip, resBar, rewardOverlay, landscape, reqTitle, nextGainChips } from '../ui.js';
import { go, setViewMode, openNotifications, refreshChrome } from '../app.js';
import { figure } from './sim.js';
import { openTasks, taskCard, openTask, timeLeft, onTasksChange } from '../tasks.js';

// ---------------------------------------------------------------- iso helpers (9×9 room)
const I = (x, y) => [500 + (x - y) * 46, 168 + (x + y) * 23];
const P = pts => pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
const up = (p, h) => [p[0], p[1] - h];
function B(x, y, w, d, h, top, left, right) {
  const a = I(x, y), b = I(x + w, y), c = I(x + w, y + d), e = I(x, y + d);
  return `<polygon points="${P([e, c, up(c, h), up(e, h)])}" fill="${left}"/><polygon points="${P([b, c, up(c, h), up(b, h)])}" fill="${right}"/><polygon points="${P([up(a, h), up(b, h), up(c, h), up(e, h)])}" fill="${top}"/>`;
}
/** Quad on the right wall (y = 0) or left wall (x = 0). */
const RW = (x0, x1, h0, h1) => P([up(I(x0, 0), h0), up(I(x1, 0), h0), up(I(x1, 0), h1), up(I(x0, 0), h1)]);
const LW = (y0, y1, h0, h1) => P([up(I(0, y0), h0), up(I(0, y1), h0), up(I(0, y1), h1), up(I(0, y0), h1)]);

function room({ wallL, wallR, floor, floorPattern }) {
  const f = [I(0, 0), I(9, 0), I(9, 9), I(0, 9)];
  return `${floorPattern || ''}
    <polygon points="${P([I(0, 9), I(0, 0), up(I(0, 0), 175), up(I(0, 9), 175)])}" fill="${wallL}"/>
    <polygon points="${P([I(0, 0), I(9, 0), up(I(9, 0), 175), up(I(0, 0), 175)])}" fill="${wallR}"/>
    <polygon points="${P([up(I(0, 9), 175), up(I(0, 0), 175), up(I(9, 0), 175), up(I(9, 0), 183), up(I(0, 0), 183), up(I(0, 9), 183)])}" fill="#1F7A5A"/>
    <polygon points="${P(f)}" fill="${floor}"/>
    <polyline points="${P([I(0, 9), I(0, 0), I(9, 0)])}" fill="none" stroke="#2C9A73" stroke-width="7"/>`;
}

function hot(id, label, inner, { badge = '', glow = false, tour = '' } = {}) {
  return `<g class="hot-obj ${glow ? 'glow' : ''}" data-obj="${id}" tabindex="0" role="button" aria-label="${esc(label)}" ${tour ? `data-tour="${tour}"` : ''}><title>${esc(label)}</title>${inner}${badge}</g>`;
}
function bubble(x, y, txt, color = '#F5C76B') {
  return `<g transform="translate(${x} ${y})"><g class="bob"><circle r="13" fill="${color}" stroke="#FFF6E5" stroke-width="2"/><text y="5" text-anchor="middle" font-size="15" font-weight="900" fill="#0E3A2F">${txt}</text></g></g>`;
}
function tag(x, y, text) {
  const w = text.length * 7 + 18;
  return `<g class="obj-tag" transform="translate(${x} ${y})"><rect x="${-w / 2}" y="-11" width="${w}" height="22" rx="11" fill="rgba(10,44,35,.88)" stroke="rgba(120,250,174,.5)"/><text y="4" text-anchor="middle" font-size="12" font-weight="700" fill="#F7F8F2">${esc(text)}</text></g>`;
}
function person(c, [x, y], { you = false, mark = '', id = '', faded = false } = {}) {
  const [px, py] = I(x, y);
  const name = you ? t('you') : c.name;
  const w = name.length * 7.4 + 16;
  const body = `<g transform="translate(${px} ${py})" ${faded ? 'opacity=".55"' : ''}>${id ? '<rect x="-30" y="-130" width="60" height="140" rx="20" fill="transparent"/>' : ''}<g transform="scale(1.45)">${figure(c, you)}</g>
    <g transform="translate(0 -118)"><rect x="${-w / 2}" y="-11" width="${w}" height="20" rx="10" fill="rgba(10,44,35,.85)" ${you ? 'stroke="#78FAAE"' : ''}/><text y="4" text-anchor="middle" font-size="12" font-weight="650" fill="#F7F8F2">${esc(name)}</text></g>
    ${mark ? bubble(w / 2 + 14, -118, mark, mark === '✓' ? '#78FAAE' : '#F5C76B') : ''}</g>`;
  return id ? hot(id, `${name}${c.role ? ', ' + L(c.role) : ''}`, body) : body;
}

// ---------------------------------------------------------------- office scene
function officeSvg() {
  const nxt = nextStep();
  const tasks = openTasks().length;
  const streak = streakNow();
  const tgt = targetSim();
  const wood = `<defs><pattern id="wfloor" width="46" height="23" patternUnits="userSpaceOnUse" patternTransform="translate(500 168)"><rect width="46" height="23" fill="#CDA97E"/><path d="M0 0 L46 23" stroke="#B88F63" stroke-width="1.2"/><path d="M23 0 L46 11.5" stroke="#B88F63" stroke-width=".6"/></pattern>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9FD8FF"/><stop offset="1" stop-color="#DDF4FF"/></linearGradient></defs>`;
  const desk = I(4.6, 3.9);
  const books = ['#FF9A85', '#F5C76B', '#7CC8FF', '#78FAAE', '#C9A7FF', '#FF9A85', '#7CC8FF', '#F5C76B'].map((c, i) => {
    const y0 = 1.1 + i * 0.22; return `<polygon points="${P([up(I(0.85, y0), 18 + (i % 3) * 36), up(I(0.85, y0 + 0.18), 18 + (i % 3) * 36), up(I(0.85, y0 + 0.18), 46 + (i % 3) * 36 + (i % 2) * 4), up(I(0.85, y0), 46 + (i % 3) * 36 + (i % 2) * 4)])}" fill="${c}"/>`;
  }).join('');
  return `<svg class="world-svg" viewBox="40 -20 920 640" role="application" aria-label="${t('officeAriaWorld')}">${wood}
    ${room({ wallL: '#EFE6D2', wallR: '#F8F1E2', floor: 'url(#wfloor)' })}
    <polygon points="${P([I(2.4, 5.2), I(7.4, 5.2), I(7.4, 8.4), I(2.4, 8.4)])}" fill="#78FAAE" opacity=".35"/><polygon points="${P([I(2.8, 5.6), I(7, 5.6), I(7, 8), I(2.8, 8)])}" fill="none" stroke="#FFF6E5" stroke-width="2" opacity=".6"/>
    <polygon points="${RW(0.9, 3.4, 58, 150)}" fill="url(#sky)" stroke="#2C9A73" stroke-width="5"/><polygon points="${RW(0.9, 3.4, 58, 80)}" fill="#4DC495"/><circle cx="${up(I(2.7, 0), 125)[0]}" cy="${up(I(2.7, 0), 125)[1]}" r="10" fill="#F5C76B"/>
    ${hot('whiteboard', t('obj_whiteboard'), `<polygon points="${RW(3.9, 6.6, 50, 140)}" fill="#FFFFFF" stroke="#86AA9B" stroke-width="4"/>
      <polyline points="${P([up(I(4.3, 0), 80), up(I(4.9, 0), 102), up(I(5.4, 0), 92), up(I(6.1, 0), 122)])}" fill="none" stroke="#2C9A73" stroke-width="3"/>
      <polygon points="${RW(4.3, 5.6, 118, 128)}" fill="#F5C76B"/><polygon points="${RW(5.9, 6.3, 60, 70)}" fill="#FF9A85"/>`, { tour: 'whiteboard', glow: !!(nxt && nxt.kind === 'sim'), badge: tgt ? bubble(up(I(6.4, 0), 150)[0], up(I(6.4, 0), 150)[1], '🎮') : '' })}
    ${hot('door', t('obj_door'), `<polygon points="${RW(7.15, 8.55, 0, 138)}" fill="#B07A4F" stroke="#7a5a3a" stroke-width="4"/><polygon points="${RW(7.35, 8.35, 70, 125)}" fill="#C98F5F"/><circle cx="${up(I(8.25, 0), 62)[0]}" cy="${up(I(8.25, 0), 62)[1]}" r="4.5" fill="#F5C76B"/>
      <polygon points="${RW(7.4, 8.3, 146, 168)}" fill="#1F7A5A"/>`, { tour: 'door', badge: bubble(up(I(7.85, 0), 192)[0], up(I(7.85, 0), 192)[1], '☕', '#78FAAE') })}
    ${hot('bookshelf', t('obj_bookshelf'), `${B(0.12, 1.0, 0.75, 2.0, 128, '#8A5D3B', '#7a5232', '#9C6A45')}${books}
      <polygon points="${P([up(I(0.86, 1), 64), up(I(0.86, 3), 64), up(I(0.86, 3), 68), up(I(0.86, 1), 68)])}" fill="#6B4528"/><polygon points="${P([up(I(0.86, 1), 100), up(I(0.86, 3), 100), up(I(0.86, 3), 104), up(I(0.86, 1), 104)])}" fill="#6B4528"/>`, { tour: 'bookshelf' })}
    ${hot('trophies', t('obj_trophies'), `<polygon points="${LW(3.9, 5.9, 82, 90)}" fill="#9C6A45"/>
      ${[4.3, 4.9, 5.5].map((y, i) => { const p = up(I(0, y), 90); return `<g transform="translate(${p[0] - 4} ${p[1] + 4})"><path d="M-7 -20h14v6a7 7 0 01-14 0z" fill="${i === 1 ? '#C9D3DB' : '#F5C76B'}"/><rect x="-2" y="-8" width="4" height="6" fill="#F5C76B"/><rect x="-6" y="-3" width="12" height="3" rx="1" fill="#7a5a3a"/></g>`; }).join('')}`, { tour: 'trophies' })}
    ${hot('calendar', t('obj_calendar', { n: streak }), `<polygon points="${LW(6.3, 7.6, 70, 140)}" fill="#FFFFFF" stroke="#86AA9B" stroke-width="3"/><polygon points="${LW(6.3, 7.6, 122, 140)}" fill="#FF9A85"/>
      <text x="${up(I(0, 6.95), 92)[0]}" y="${up(I(0, 6.95), 92)[1]}" text-anchor="middle" font-size="20" font-weight="900" fill="#0E3A2F">🔥${streak}</text>`, { tour: 'calendar' })}
    ${B(3.2, 3.4, 2.9, 1.3, 30, '#F6E7CF', '#D9C3A0', '#C4A97F')}
    ${B(3.35, 4.6, 0.12, 0.12, 0, '#000', '#000', '#000')}
    ${hot('computer', t('obj_computer'), `<g transform="translate(${desk[0]} ${desk[1] - 30})"><rect x="-6" y="-14" width="12" height="16" fill="#86AA9B"/><rect x="-26" y="2" width="52" height="7" rx="3" fill="#86AA9B"/>
      <rect x="-58" y="-80" width="116" height="70" rx="9" fill="#0E3A2F" stroke="#FFF6E5" stroke-width="3"/><rect x="-50" y="-72" width="100" height="54" rx="5" fill="#78FAAE" class="screen-glow"/>
      <rect x="-42" y="-64" width="36" height="6" rx="3" fill="#0E3A2F" opacity=".6"/><rect x="-42" y="-52" width="70" height="5" rx="2.5" fill="#0E3A2F" opacity=".35"/><rect x="-42" y="-42" width="56" height="5" rx="2.5" fill="#0E3A2F" opacity=".35"/>
      <circle cx="34" cy="-36" r="9" fill="#F5C76B"/><path d="M31 -36l3 3 5-6" stroke="#0E3A2F" stroke-width="2" fill="none"/>
      <path d="M-30 18 L30 18 L40 26 L-20 26z" fill="#E9E2D0" stroke="#C4A97F"/></g>`,
      { tour: 'computer', glow: !!(nxt && nxt.kind === 'mission'), badge: nxt ? bubble(desk[0] + 62, desk[1] - 118, '!') : '' })}
    ${hot('inbox', t('obj_inbox', { n: tasks }), (() => { const p = I(3.7, 3.7); return `<g transform="translate(${p[0]} ${p[1] - 34})"><path d="M-22 0 L0 -11 L22 0 L0 11z" fill="#C4A97F"/><path d="M-22 0 L0 11 L22 0 L22 7 L0 18 L-22 7z" fill="#A98B5F"/><rect x="-12" y="-14" width="22" height="14" rx="2" fill="#FFFFFF" transform="skewY(-10)"/></g>${tasks ? bubble(p[0] + 18, p[1] - 70, String(tasks), '#FF9A85') : ''}`; })(), { tour: 'inbox' })}
    ${hot('mentor', t('obj_mentor'), (() => { const p = I(5.85, 3.6); return `<g transform="translate(${p[0] - 24} ${p[1] - 86})">${mentorAvatar(48, { bob: true }).replace('<svg', '<svg x="0" y="0"')}</g>`; })(), { tour: 'mentor' })}
    ${(() => { const p = I(5.5, 4.4); return `<g transform="translate(${p[0]} ${p[1] - 34})"><rect x="-6" y="-12" width="12" height="13" rx="3" fill="#FFFFFF" stroke="#C4A97F"/><path d="M6 -8a4 4 0 010 6" stroke="#C4A97F" fill="none" stroke-width="2"/></g>`; })()}
    ${B(4.3, 5.2, 0.9, 0.9, 18, '#2C9A73', '#1F7A5A', '#1C6B51')}
    ${person({ name: '' }, [2.5, 4.9], { you: true })}
    ${[[8.3, 8.3], [0.7, 8.2]].map(([x, y]) => { const p = I(x, y); return `<g transform="translate(${p[0]} ${p[1]})"><path d="M-14 0h28l-5 -24h-18z" fill="#D9825B"/><circle cy="-38" r="20" fill="#2C9A73"/><circle cx="-12" cy="-30" r="13" fill="#4DC495"/><circle cx="11" cy="-50" r="12" fill="#78FAAE"/></g>`; }).join('')}
  </svg>`;
}

// ---------------------------------------------------------------- kitchen scene
const SPOTS = [[2.7, 2.6], [6.7, 2.7], [7.0, 6.3], [2.6, 6.6]];
function rngFor(seed) { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
function todaysEncounters() {
  const all = S.data.encounters || [];
  const rnd = rngFor(today() + (S.user?.id || ''));
  const order = [...all].sort(() => rnd() - 0.5);
  const n = settings().commons?.encountersPerVisit || 3;
  return order.slice(0, Math.min(n, SPOTS.length));
}
function quizPool() {
  const asked = S.p.popQuiz?.asked || {};
  return allMissions().filter(m => m.type === 'quiz' && done(m.id)).flatMap(m => m.quiz.questions.map((q, i) => ({ m, q, key: `${m.id}:${i}` })))
    .filter(x => asked[x.key] !== today());
}
let popEvent = null; // decided once per visit
function rollPopQuiz() {
  const cfg = settings().commons || {};
  const pq = S.p.popQuiz || (S.p.popQuiz = {});
  const n = pq.day === today() ? pq.count || 0 : 0;
  const pool = quizPool();
  if (n >= (cfg.popQuizMaxPerDay ?? 2) || !pool.length || Math.random() > (cfg.popQuizChance ?? 0.5)) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

function kitchenSvg() {
  const enc = todaysEncounters();
  const tiles = `<defs><pattern id="ktile" width="92" height="46" patternUnits="userSpaceOnUse" patternTransform="translate(500 168)"><rect width="92" height="46" fill="#F3EEE2"/><path d="M0 23 L46 0 L92 23 L46 46z" fill="#E3EFE6"/></pattern>
    <linearGradient id="sky2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9FD8FF"/><stop offset="1" stop-color="#DDF4FF"/></linearGradient></defs>`;
  const coffee = I(1.75, 0.5);
  return `<svg class="world-svg" viewBox="40 -20 920 640" role="application" aria-label="${t('kitchenAria')}">${tiles}
    ${room({ wallL: '#DCEFE3', wallR: '#E9F7EE', floor: 'url(#ktile)' })}
    <polygon points="${RW(6.6, 8.6, 58, 150)}" fill="url(#sky2)" stroke="#2C9A73" stroke-width="5"/><polygon points="${RW(6.6, 8.6, 58, 78)}" fill="#4DC495"/>
    ${B(0.6, 0.1, 4.6, 0.95, 42, '#FFFFFF', '#D8E8DD', '#C3D8CA')}
    ${[1.1, 2.2, 3.3, 4.4].map(x => `<polygon points="${P([up(I(x, 1.05), 8), up(I(x + 0.8, 1.05), 8), up(I(x + 0.8, 1.05), 34), up(I(x, 1.05), 34)])}" fill="#BFD6C7"/>`).join('')}
    <g transform="translate(${coffee[0]} ${coffee[1] - 42})"><rect x="-16" y="-46" width="32" height="46" rx="5" fill="#2E5A4B"/><rect x="-10" y="-38" width="20" height="10" rx="2" fill="#78FAAE"/><rect x="-5" y="-14" width="10" height="12" rx="2" fill="#FFFFFF"/></g>
    ${B(5.5, 0.1, 1.0, 0.95, 140, '#FFFFFF', '#E6EEF0', '#D3DEE1')}<rect x="${I(6.5, 0.6)[0] - 4}" y="${I(6.5, 0.6)[1] - 110}" width="3" height="40" rx="1.5" fill="#86AA9B"/>
    ${hot('board', t('obj_board'), `<polygon points="${LW(1.1, 3.4, 70, 140)}" fill="#C99B6A" stroke="#8A5D3B" stroke-width="4"/>
      ${[[1.4, 118, '#FFF6E5'], [2.2, 128, '#F5C76B'], [2.8, 100, '#9FD8FF'], [1.7, 92, '#FF9A85']].map(([y, h, c]) => `<polygon points="${LW(y, y + 0.45, h - 20, h)}" fill="${c}"/>`).join('')}`, { badge: popEvent ? bubble(up(I(0, 2.2), 160)[0], up(I(0, 2.2), 160)[1], '?') : '' })}
    ${hot('door', t('obj_doorBack'), `<polygon points="${LW(6.3, 7.7, 0, 138)}" fill="#B07A4F" stroke="#7a5a3a" stroke-width="4"/><polygon points="${LW(6.5, 7.5, 70, 125)}" fill="#C98F5F"/><circle cx="${up(I(0, 6.6), 62)[0]}" cy="${up(I(0, 6.6), 62)[1]}" r="4.5" fill="#F5C76B"/>`, { badge: bubble(up(I(0, 7), 165)[0], up(I(0, 7), 165)[1], '💼', '#78FAAE') })}
    ${B(3.5, 3.7, 2.2, 1.4, 26, '#F6E7CF', '#D9C3A0', '#C4A97F')}
    ${[[3.2, 4.1], [3.2, 4.8], [5.9, 4.1], [5.9, 4.8]].map(([x, y]) => B(x, y, 0.4, 0.4, 16, '#FF9A85', '#E07F6B', '#C96B58')).join('')}
    ${(() => { const p = I(4.6, 4.3); return `<g transform="translate(${p[0]} ${p[1] - 30})"><ellipse rx="16" ry="7" fill="#FFFFFF"/><circle cx="-5" cy="-5" r="5" fill="#FF9A85"/><circle cx="5" cy="-6" r="5" fill="#F5C76B"/><circle cy="-10" r="5" fill="#78FAAE"/></g>`; })()}
    ${enc.map((e, i) => person(e.who, SPOTS[i], { id: 'enc:' + e.id, mark: S.p.encounters[e.id] === today() ? '✓' : '!', faded: S.p.encounters[e.id] === today() })).join('')}
    ${popEvent ? hot('popquiz', t('popQuiz'), (() => { const p = I(1.3, 5.2); return `<g transform="translate(${p[0] - 34} ${p[1] - 74})">${mentorAvatar(68, { bob: true }).replace('<svg', '<svg x="0" y="0"')}</g>${bubble(p[0] + 26, p[1] - 80, '?')}`; })()) : ''}
    ${person({ name: '' }, [4.6, 7.4], { you: true })}
    ${[[8.4, 8.3], [8.4, 4.2]].map(([x, y]) => { const p = I(x, y); return `<g transform="translate(${p[0]} ${p[1]})"><path d="M-14 0h28l-5 -24h-18z" fill="#D9825B"/><circle cy="-38" r="20" fill="#2C9A73"/><circle cx="-12" cy="-30" r="13" fill="#4DC495"/><circle cx="11" cy="-50" r="12" fill="#78FAAE"/></g>`; }).join('')}
  </svg>`;
}

// ---------------------------------------------------------------- interactions
function encounterModal(e, rerender) {
  const talked = S.p.encounters[e.id] === today();
  const m = modal(`<div class="modal-body">
      <div class="row" style="align-items:flex-end;gap:14px"><svg width="70" height="92" viewBox="-22 -74 44 80">${figure(e.who)}</svg><div><h2 style="margin:0">${esc(e.who.name)}</h2><div class="small muted">${esc(L(e.who.role))}</div></div></div>
      <div class="line" style="margin-top:14px"><div class="say" style="font-size:16px">${esc(L(e.text))}</div></div>
      <div id="encbody" style="margin-top:14px">${talked ? `<p class="small muted">${t('talkedToday')}</p>` : `<div class="upper" style="margin-bottom:8px">${t('howRespond')}</div><div class="choices">${e.choices.map((c, i) => `<button class="choice-btn" data-c="${i}"><span class="key">${i + 1}</span><span>${esc(L(c.label))}</span></button>`).join('')}</div>`}</div>
    </div><div class="modal-foot"><button class="btn" data-close>${t('close')}</button></div>`, { onClose: rerender });
  m.el.querySelectorAll('[data-c]').forEach(b => {
    b.onclick = () => {
      const c = e.choices[+b.dataset.c];
      S.p.encounters[e.id] = today(); S.p.encounterCount = (S.p.encounterCount || 0) + 1;
      const r = grantReward({ res: c.effects }, { kind: 'encounter' });
      save();
      $('#encbody', m.el).innerHTML = `<div class="line you"><div class="say"><b>${t('you')}</b>${esc(L(c.label))}</div></div>
        <div class="line" style="margin-top:10px"><div class="say"><b>${esc(e.who.name)}</b>${esc(L(c.reply))}</div></div>
        <div class="row wrap" style="gap:6px;margin-top:14px">${RES.filter(k => r.res[k]).map(k => resChip(k, r.res[k].applied)).join('') || `<span class="small muted">${t('noChange')}</span>`}</div>
        ${r.achievements.length ? `<p class="small gold" style="margin-top:10px">${icon('trophy', 'sm')} ${t('achievementUnlocked')}: ${esc(L(r.achievements[0].title))}</p>` : ''}`;
      refreshChrome();
    };
  });
}

function popQuizModal(ev, rerender) {
  const { q, m } = ev;
  const cfg = settings().commons || {};
  const md = modal(`<div class="modal-body"><div class="row" style="gap:14px">${mentorAvatar(64, { bob: true })}<div><div class="upper gold">${t('popQuiz')}</div><h2 style="margin:2px 0 0">${t('popQuizTitle')}</h2><div class="tiny muted">${t('fromLesson')}: ${esc(L(m.title))}</div></div></div>
      <h3 style="margin:18px 0 12px;font-size:17px">${esc(L(q.q))}</h3>
      <div id="pq">${q.options.map((o, k) => `<button class="q-opt" data-k="${k}"><span class="key">${String.fromCharCode(65 + k)}</span>${esc(L(o))}</button>`).join('')}</div></div>
    <div class="modal-foot"><button class="btn" data-close>${t('close')}</button></div>`, { onClose: rerender });
  md.el.querySelectorAll('[data-k]').forEach(b => {
    b.onclick = () => {
      const k = +b.dataset.k; const right = k === q.answer;
      const pq = S.p.popQuiz;
      pq.count = pq.day === today() ? (pq.count || 0) + 1 : 1; pq.day = today();
      (pq.asked ||= {})[ev.key] = today();
      popEvent = null;
      md.el.querySelectorAll('[data-k]').forEach(x => { x.disabled = true; const kk = +x.dataset.k; if (kk === q.answer) x.classList.add('right'); else if (kk === k) x.classList.add('wrong'); });
      let html = `<div class="explain" style="margin-top:6px"><b class="${right ? 'mint' : 'red'}">${right ? t('rightAnswer') : t('notQuite')}</b> ${esc(L(q.explain))}</div>`;
      if (right) {
        const g = gainsFor(m); const r0 = RES.slice().sort((a, b2) => (g[b2] || 0) - (g[a] || 0))[0];
        const r = grantReward({ xp: cfg.popQuizXp ?? 15, res: { [r0]: cfg.popQuizRes ?? 3 } }, { kind: 'popquiz', learning: true });
        html += `<div class="row wrap" style="gap:6px;margin-top:10px"><span class="res-chip" style="background:rgba(245,199,107,.14);color:var(--gold)">${icon('bolt')} +${r.xp} XP</span>${RES.filter(x => r.res[x]).map(x => resChip(x, r.res[x].applied)).join('')}</div>`;
      } else save();
      md.el.querySelector('#pq').insertAdjacentHTML('beforeend', html);
      refreshChrome();
    };
  });
}

function computerModal() {
  const nxt = nextStep();
  const apps = [
    ['continue', nxt ? (nxt.kind === 'sim' ? `#/sim/${nxt.s.id}` : `#/mission/${nxt.m.id}`) : '#/journey', nxt?.kind === 'sim' ? 'controller' : 'play', t('app_continue'), '#78FAAE'],
    ['journey', '#/journey', 'map', t('nav_journey'), '#5EE2C6'],
    ['library', '#/library', 'library', t('nav_library'), '#7CC8FF'],
    ['sims', '#/simulations', 'controller', t('nav_simulations'), '#F5C76B'],
    ['real', '#/real', 'flag', t('nav_real'), '#FF9A85'],
    ['mentor', '#/mentor', 'assistant', t('nav_mentor'), '#B9F5CF'],
    ['leaderboard', '#/leaderboard', 'trophy', t('nav_leaderboard'), '#F5C76B'],
    ['achievements', '#/achievements', 'star', t('nav_achievements'), '#C9A7FF'],
    ['dashboard', '#/dashboard', 'layers', t('menuView'), '#9FD8FF'],
  ];
  const m = modal(`<div class="desktop"><div class="desktop-screen">${landscape('desk-illus')}
      <div class="desktop-top"><b>LeadQuest OS</b><span>${new Date().toLocaleTimeString(S.lang, { hour: '2-digit', minute: '2-digit' })}</span></div>
      ${nxt ? `<a class="desk-next" href="${apps[0][1]}" data-close><div class="type-ico" style="background:#78FAAE;color:#0E3A2F">${icon(nxt.kind === 'sim' ? 'controller' : TYPE_ICON[nxt.m.type])}</div><div style="min-width:0"><div class="tiny" style="color:#0E3A2F;opacity:.7">${t('upNext')}</div><b>${esc(L(nxt.kind === 'sim' ? nxt.s.title : nxt.m.title))}</b><div class="row wrap" style="gap:4px;margin-top:4px">${nextGainChips(nxt, { label: false })}</div></div>${icon('arrowRight')}</a>` : ''}
      <div class="desk-apps">${apps.map(([id, href, ic, label, c]) => `<a class="desk-app" href="${href}" data-close data-app="${id}"><span style="background:${c}">${icon(ic, 'lg')}</span>${esc(label)}</a>`).join('')}</div>
    </div><div class="desktop-stand"></div></div>
    <div class="modal-foot"><button class="btn" data-close>${t('close')}</button></div>`, { wide: true });
  void m;
}

function whiteboardModal() {
  const tg = targetSim();
  if (!tg) { toast(t('allSimsDone')); return; }
  const reqs = simRequirements(tg.s); const ready = simReady(tg.s);
  modal(`<div class="modal-body"><div class="upper gold">${t('obj_whiteboard')}</div><h2>${esc(L(tg.s.title))}</h2><p class="muted">${esc(L(tg.s.tagline))}</p><div class="upper" style="margin-top:6px">${reqTitle(tg.s)}</div>
      ${reqs.map(x => x.kind === 'res' ? `<div class="row small" style="margin-top:12px"><span style="color:${resColor(x.r)}">${icon(RES_ICON[x.r], 'sm')} ${t('m_' + x.r)}</span><b style="margin-left:auto">${x.have}% / ${x.need}%</b></div><div style="margin-top:6px">${resBar(x.r, x.have, { req: x.need, showCap: false })}</div>`
        : `<div class="req ${x.ok ? 'ok' : ''}" style="margin-top:12px">${icon(x.ok ? 'check' : 'book', 'sm')} ${t('lessonsInTopic', { title: esc(L(x.topic.title)) })} <b style="margin-left:auto">${x.have}/${x.need}</b></div>`).join('')}</div>
    <div class="modal-foot"><button class="btn" data-close>${t('close')}</button><a class="btn ${ready ? 'gold' : ''}" href="#/sim/${tg.s.id}" data-close>${ready ? t('startSim') : t('viewDetails')} ${icon('arrowRight')}</a></div>`);
}

// ---------------------------------------------------------------- side panel
let lbCache = null;
async function loadLeaderboard() {
  try { const r = await fetch('/api/leaderboard', { headers: { 'x-user': S.user?.token || '' } }); lbCache = await r.json(); } catch { lbCache = null; }
  return lbCache;
}
export function leaderRows(rows, n = 5, key = 'weekXp') {
  return rows.slice(0, n).map((r, i) => `<div class="lb-row ${r.me ? 'me' : ''}"><span class="lb-rank">${['🥇', '🥈', '🥉'][i] || i + 1}</span><span class="lb-name">${esc(r.name)}</span><span class="tiny muted">🔥${r.streak}</span><b>${r[key]} XP</b></div>`).join('');
}
function panelHtml() {
  const nxt = nextStep(); const tg = targetSim(); const streak = streakNow();
  const ms = (settings().streaks?.milestones || []).find(x => x.days > streak);
  const learnedToday = S.p.streak?.last === today();
  const tasks = openTasks();
  return `<div class="wp-head"><h3 style="margin:0">${t('yourWork')}</h3><button class="icon-btn" data-act="panel-close" aria-label="${t('close')}">${icon('x')}</button></div>
    <div class="wp-body">
      <div class="wp-card streak-card"><div class="row"><span style="font-size:30px">🔥</span><div style="flex:1"><b style="font-size:18px">${t('streakDays', { n: streak })}</b><div class="tiny muted">${learnedToday ? t('streakSafe') : t('streakKeep')}</div></div>${ms ? `<span class="chip gold">${t('nextReward', { n: ms.days - streak })}</span>` : ''}</div></div>
      ${nxt ? `<div class="wp-card"><div class="upper">${t('workingOn')}</div>
        <a class="wp-item" href="${nxt.kind === 'sim' ? `#/sim/${nxt.s.id}` : `#/mission/${nxt.m.id}`}"><div class="type-ico" style="${nxt.kind === 'sim' ? 'background:var(--gold);color:#0E3A2F' : ''}">${icon(nxt.kind === 'sim' ? 'controller' : TYPE_ICON[nxt.m.type])}</div><div style="min-width:0;flex:1"><b>${esc(L(nxt.kind === 'sim' ? nxt.s.title : nxt.m.title))}</b>
        <div class="row wrap" style="gap:4px;margin-top:4px">${nxt.kind === 'mission' ? `${nextGainChips(nxt, { label: false })}<span class="tiny muted">${minutesOf(nxt.m)} min · ⚡</span>` : `<span class="tiny muted">${t('simReadyLine')}</span>`}</div></div></a></div>` : ''}
      <div class="wp-card"><div class="row" style="justify-content:space-between"><div class="upper">${t('tasksFromHr')}</div><button class="btn ghost sm" data-act="bell" style="padding:3px 8px">${icon('bell', 'sm')}</button></div>
        <div class="stack" style="margin-top:8px">${tasks.length ? tasks.slice(0, 3).map(taskCard).join('') : `<p class="small muted" style="margin:0">${t('noTasks')}</p>`}</div></div>
      ${tg ? `<div class="wp-card"><div class="upper">${t('nextSimulation')}</div><b>${esc(L(tg.s.title))}</b><div class="tiny muted" style="margin-top:2px">${simReady(tg.s) ? t('simOpenNow') : t('regainToRetry')}</div>
        ${simRequirements(tg.s).filter(x => x.kind === 'res').map(x => `<div class="row tiny" style="margin-top:8px"><span style="color:${resColor(x.r)}">${icon(RES_ICON[x.r], 'sm')} ${t('m_' + x.r)}</span><b style="margin-left:auto">${x.have}/${x.need}%</b></div><div style="margin-top:4px">${resBar(x.r, x.have, { req: x.need, showCap: false })}</div>`).join('')}</div>` : ''}
      <div class="wp-card"><div class="row" style="justify-content:space-between"><div class="upper">${t('leaderboardWeek')}</div><a class="small" href="#/leaderboard">${t('all')}</a></div><div id="wp-lb" class="stack" style="margin-top:8px;gap:2px"><span class="tiny muted">${t('loading')}</span></div></div>
      <div class="wp-card"><div class="upper">${t('yourResources')} · ${t('capShort')} ${cap()}%</div>${RES.map(r => `<div class="row tiny" style="margin-top:8px"><span style="color:${resColor(r)}">${icon(RES_ICON[r], 'sm')} ${t('m_' + r)}</span><b style="margin-left:auto">${S.p.res[r]}%</b></div><div style="margin-top:4px">${resBar(r, S.p.res[r], { capLabel: false })}</div>`).join('')}
        <div class="tiny muted" style="margin-top:10px">${t('depth')} ${maxDepth()} · ${esc(L(depthInfo(maxDepth()).title))} · ${esc(rankOf())} ${t('lvl')} ${levelProgress().n}</div></div>
    </div>`;
}

// ---------------------------------------------------------------- render
export function render(el, { name }) {
  const kitchen = name === 'kitchen';
  if (kitchen && popEvent === null) popEvent = rollPopQuiz();
  if (!kitchen) popEvent = null;
  const draw = () => {
    const open = S.p.settings.panelOpen !== false;
    el.innerHTML = `<div class="world ${open ? 'panel-open' : ''}">
      <section class="world-scene">
        <div class="world-hud"><div class="loc-chip">${icon(kitchen ? 'chat' : 'building', 'sm')} <b>${kitchen ? t('commonSpace') : t('yourOffice')}</b></div>
          <div class="row" style="gap:6px">${open ? '' : `<button class="btn sm primary" data-act="panel-open" data-tour="panel">${icon('clipboard', 'sm')} ${t('yourWork')}${openTasks().length ? ` <span class="count-inline">${openTasks().length}</span>` : ''}</button>`}</div></div>
        <div class="world-stage">${kitchen ? kitchenSvg() : officeSvg()}</div>
        <div class="world-hint">${icon('info', 'sm')} ${kitchen ? t('kitchenHint') : t('officeHint')}</div>
      </section>
      ${open ? `<aside class="world-panel" data-tour="panel" aria-label="${t('yourWork')}">${panelHtml()}</aside>` : ''}
    </div>`;
    bind();
    if (open) {
      const fill = d => { const box = $('#wp-lb', el); if (box && d) box.innerHTML = leaderRows(d.week, 5) || `<span class="tiny muted">—</span>`; };
      if (lbCache) fill(lbCache);
      loadLeaderboard().then(fill);
    }
  };
  const bindPanel = () => {
    const pc = $('[data-act="panel-close"]', el); if (pc) pc.onclick = () => { S.p.settings.panelOpen = false; save(); draw(); };
    const bl = $('[data-act="bell"]', el); if (bl) bl.onclick = openNotifications;
    $$('.world-panel [data-task]', el).forEach(b => { b.onclick = () => openTask(b.dataset.task, draw); });
  };
  const bind = () => {
    bindPanel();
    $$('[data-act="mode"]', el).forEach(b => { b.onclick = () => setViewMode('menu'); });
    const po = $('[data-act="panel-open"]', el); if (po) po.onclick = () => { S.p.settings.panelOpen = true; save(); draw(); };
    const svg = $('.world-svg', el);
    const act = id => {
      if (id === 'computer') return computerModal();
      if (id === 'door') { S.p.lastRoom = kitchen ? 'office' : 'kitchen'; save(); return go(kitchen ? '#/office' : '#/kitchen'); }
      if (id === 'whiteboard') return whiteboardModal();
      if (id === 'bookshelf') return go('#/library');
      if (id === 'trophies') return go('#/achievements');
      if (id === 'calendar') return go('#/leaderboard');
      if (id === 'inbox') return openNotifications();
      if (id === 'mentor') return go('#/mentor');
      if (id === 'board' || id === 'popquiz') {
        if (popEvent) return popQuizModal(popEvent, draw);
        return toast(quizPool().length ? t('noPopQuizNow') : t('noPopQuizYet'));
      }
      if (id.startsWith('enc:')) { const e = (S.data.encounters || []).find(x => x.id === id.slice(4)); if (e) encounterModal(e, draw); }
    };
    svg.addEventListener('click', e => { const h = e.target.closest('[data-obj]'); if (h) act(h.dataset.obj); });
    svg.addEventListener('keydown', e => { const h = e.target.closest?.('[data-obj]'); if (h && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); act(h.dataset.obj); } });
  };
  draw();
  if (kitchen && popEvent) setTimeout(() => toast(t('popQuizToast')), 600);
  const off = onTasksChange(draw);
  const onChrome = () => { const p = $('.world-panel', el); if (p) { p.innerHTML = panelHtml(); bindPanel(); if (lbCache) { const b = $('#wp-lb', el); if (b) b.innerHTML = leaderRows(lbCache.week, 5); } } };
  document.addEventListener('lq:chrome', onChrome);
  return () => { off(); document.removeEventListener('lq:chrome', onChrome); };
}
void xpFor; void mission;
