// Gamified home: the leader's isometric office and the common space (kitchen),
// with a toggleable side panel. Every location offers a switch to the menu view.
import { S, L, save, bumpDaily, checkAchievements, nextStep, minutesOf, targetSim, simRequirements, simReady, RES, RES_ICON, resText, streakNow, today, settings, grantReward, done, allMissions, gainsFor, levelProgress, rankOf, depthInfo, maxDepth, depths, pendingMoment, seeMoment, pushMoment, earnedAchievements, rarityOf, weekendToday } from '../state.js';
import { t } from '../i18n.js';
import { icon, TYPE_ICON } from '../icons.js';
import { esc, $, $$, modal, toast, mentorAvatar, resBar, reqTitle, nextGainChips, shuffled, avatarHop, confetti } from '../ui.js';
import { smalltalkFor, bondKey, tipFor, BOND_MAX, BOND_TIP_AT } from '../smalltalk.js';
import { go, setViewMode, openNotifications, refreshChrome } from '../app.js';
import { characterState, playerFigure, watchCharacter } from '../character.js';
import { officeState, watchOffice } from '../office.js';
import { officeEquipment } from '../office-art.js';
import { ROOM_K as K, kioskSprite, roomSprite, deskSprite, deskTopY, monitorSprite, computerSprite, chairSprite, lampSprite, plantSprite, shelvesSprite,
  decorSprite, sofaSprite, windowSprite, doorSprite, whiteboardSprite, calendarSprite, trophiesSprite, frameSprite, inboxSprite, rugSprite,
  counterSprite, fridgeSprite, sideTableSprite, boardSprite, tableSprite, seatSprite, coolerSprite } from '../pixel-office.js';
import { compose, pxBadge } from '../pixel-scene.js';
import { place, badge } from '../pixel.js';
import { sproutSprite } from '../pixel-people.js';
import { knowledgeTest } from '../knowledge.js';
import { dailyFold, fold, bindFolds } from '../engage.js';
import { figure } from './sim.js';
import { openTasks, taskCard, openTask, onTasksChange } from '../tasks.js';

function hot(id, label, inner, { badge = '', glow = false, tour = '' } = {}) {
  return `<g class="hot-obj ${glow ? 'glow' : ''}" data-obj="${id}" tabindex="0" role="button" aria-label="${esc(label)}" ${tour ? `data-tour="${tour}"` : ''}><title>${esc(label)}</title>${inner}${badge}</g>`;
}
const W = 306, H = 196; // scene size in pixels (3 SVG units each)
/** A person standing with their feet at pixel (x, y). Figures are drawn at 2 units/pixel, so ×1.5 matches the room grid. */
function person(c, [x, y], { you = false, mark = '', id = '', faded = false } = {}) {
  const name = you ? t('you') : c.name;
  const w = name.length * 7.4 + 16;
  const body = `<g transform="translate(${x * K} ${y * K})" ${faded ? 'opacity=".55"' : ''}>${id ? '<rect x="-30" y="-120" width="60" height="124" fill="transparent"/>' : ''}<g transform="scale(1.5)" ${you ? 'data-player-figure' : ''}>${figure(c, you)}</g>
    ${name ? `<g transform="translate(0 -124)"><rect x="${-w / 2}" y="-11" width="${w}" height="20" rx="4" fill="rgba(10,44,35,.88)" ${you ? 'stroke="#78FAAE" stroke-width="1.5"' : ''}/><text y="4" text-anchor="middle" font-size="12" font-weight="700" fill="#F7F8F2">${esc(name)}</text></g>` : ''}
    ${mark ? `<g transform="translate(${w / 2 + 10} -116)"><g class="bob">${place(badge(mark, mark === '✓' ? '#78FAAE' : '#F5C76B'), 0, 0, K)}</g></g>` : ''}</g>`;
  return { x, y, svg: id ? hot(id, `${name}${c.role ? ', ' + L(c.role) : ''}`, body) : body };
}

// ---------------------------------------------------------------- office scene
const TROPHY_COLORS = { common: '#C9D3DB', uncommon: '#5FC98E', rare: '#5AA9F5', epic: '#A07BF2', legendary: '#F5C76B' };
/** Up to three trophies for the rarest achievements earned so far (empty stands until then). */
function trophyColors() { return earnedAchievements().slice(0, 3).map(a => TROPHY_COLORS[rarityOf(a)]); }
/** What the office gains per chapter (shown in the side panel as the next unlock). */
const OFFICE_GROWTH = [
  { depth: 2, key: 'growPlant' },
  { depth: 3, key: 'growCertificate' },
  { depth: 4, key: 'growStar' },
];
export function nextOfficeGrowth() { return OFFICE_GROWTH.find(g => g.depth > maxDepth() && depths().some(d => d.depth === g.depth)) || null; }
function growthItems(at) {
  const d = maxDepth();
  return [
    d >= 2 ? at(plantSprite({ style: 'ficus', palette: ['#E1D9BF', '#A69F8A', '#366A56', '#83AC68'] }), 16, 146) : null,
    d >= 3 ? at(frameSprite('certificate'), 198, 30, 10) : null,
    d >= 4 ? at(frameSprite('star'), 31, 6, 10) : null,
    d >= 4 ? at(plantSprite({ style: 'monstera', palette: ['#D18662', '#9B5948', '#3C8B66', '#7DB47F'] }), 262, 132) : null,
  ];
}

// colleagues drop by after big wins (one per office visit)
let visitor;
const VISIT_LINES = {
  sim: m => (m.grade === 'S' || m.grade === 'A') ? t('visitSimGreat', { title: L(m.title) }) : t('visitSim', { title: L(m.title) }),
  level: m => t('visitLevel', { n: m.n }),
  chapter: m => t('visitChapter', { n: m.n }),
  bond: () => t('visitBond'),
};
function pickVisitor() {
  const m = pendingMoment(); if (!m) return null;
  seeMoment(m);
  const pool = (S.data.encounters || []).map(e => e.who).filter(Boolean);
  const who = m.who || pool[Math.floor(Math.random() * pool.length)];
  return who ? { who, text: (VISIT_LINES[m.kind] || VISIT_LINES.level)(m), at: Date.now() } : null;
}
/** Word-wrapped pixel-style speech bubble above a person standing at pixel (x, y). */
function speech(text, [x, y]) {
  const words = String(text).split(/\s+/); const lines = [''];
  for (const w of words) { if ((lines.at(-1) + ' ' + w).trim().length > 24 && lines.at(-1)) lines.push(w); else lines[lines.length - 1] = (lines.at(-1) + ' ' + w).trim(); }
  const shown = lines.slice(0, 3); const w = Math.max(...shown.map(l => l.length)) * 7.2 + 24, h = shown.length * 16 + 14;
  const bx = Math.min(W * K - w - 6, Math.max(6, x * K - w / 2)), by = y * K - 140 - h;
  const tail = Math.min(bx + w - 16, Math.max(bx + 16, x * K));
  return `<g class="speech-pop"><rect x="${bx}" y="${by}" width="${w}" height="${h}" rx="8" fill="#FFFDF7" stroke="#1B2A26" stroke-width="2.5"/>
    <path d="M${tail - 8} ${by + h - 1} L${tail} ${by + h + 12} L${tail + 6} ${by + h - 1} Z" fill="#FFFDF7" stroke="#1B2A26" stroke-width="2.5" stroke-linejoin="round"/><rect x="${tail - 7}" y="${by + h - 4}" width="12" height="4" fill="#FFFDF7"/>
    ${shown.map((l, i) => `<text x="${bx + w / 2}" y="${by + 22 + i * 16}" text-anchor="middle" font-size="13" font-weight="700" fill="#0E3A2F">${esc(l)}</text>`).join('')}</g>`;
}

export function officeSvg(equipped, { preview = false } = {}) {
  const gear = officeEquipment(S.data.office, equipped);
  const nxt = preview ? null : nextStep();
  const tasks = preview ? 0 : openTasks().length;
  const streak = preview ? 0 : streakNow();
  const tgt = preview ? null : targetSim();
  const action = preview ? (_id, _label, inner) => inner : hot;
  const room = roomSprite('office', W, H, { walls: gear.walls, floor: gear.floor, wallH: 74 });
  const deskX = 166, deskY = 100, top = deskY - deskTopY(gear.desk) + 4;
  const pcStyle = gear.computer?.style || 'compact';
  const lampStyle = gear.lighting?.style || 'floor';
  const at = (s, x, y, z) => ({ s, x, y, z });
  const hotAt = (id, label, opts, ...parts) => ({ x: parts[0].x, y: parts[0].y, z: parts[0].z, svg: action(id, label, parts.map(p => place(p.s, p.x * K, p.y * K, K)).join('') + (opts.extra || ''), opts) });
  const items = [
    at(rugSprite(140, 50, '#A8DDBF', '#F3FBF5'), 96, 106, 84),
    hotAt('bookshelf', t('obj_bookshelf'), { tour: 'bookshelf' }, at(shelvesSprite(gear.shelves), 36, 94)),
    at(windowSprite(56, 38), 62, 20, 10),
    hotAt('trophies', t('obj_trophies'), { tour: 'trophies' }, at(trophiesSprite(preview ? undefined : trophyColors()), 84, 59, 11)),
    hotAt('calendar', t('obj_calendar', { n: streak }), { tour: 'calendar' }, at(calendarSprite(streak), 127, 24, 10)),
    at(decorSprite(gear.decor), deskX, 39, 10),
    hotAt('whiteboard', t('obj_whiteboard'), { tour: 'whiteboard', glow: nxt?.kind === 'sim', badge: tgt && nxt?.kind === 'sim' ? pxBadge('pad', 258, 22, K, '#78FAAE') : '' }, at(whiteboardSprite(), 236, 20, 10)),
    hotAt('door', t('obj_door'), { tour: 'door', badge: preview || !todaysEncounters().some(e => S.p.encounters[e.id] !== today()) ? '' : pxBadge('cup', 283, 25, K, '#78FAAE') }, at(doorSprite(), 283, 83, 12)),
    lampStyle !== 'task' ? at(lampSprite(gear.lighting), lampStyle === 'arc' ? 116 : 112, 104) : null,
    at(deskSprite(gear.desk), deskX, deskY),
    hotAt('computer', t('obj_computer'), { tour: 'computer', glow: nxt?.kind === 'mission', badge: nxt ? pxBadge('!', deskX + 12, top - 34, K) : '' },
      { ...at(monitorSprite(gear.monitor), deskX, top), z: deskY + .2 },
      pcStyle === 'compact' ? { ...at(computerSprite(gear.computer), deskX + 30, top), z: deskY + .3 } : { ...at(computerSprite(gear.computer), 220, 102), z: 102 }),
    lampStyle === 'task' ? { ...at(lampSprite(gear.lighting), deskX - 34, top), z: deskY + .4 } : null,
    hotAt('inbox', t('obj_inbox', { n: tasks }), { tour: 'inbox', badge: tasks ? pxBadge(String(tasks), deskX - 20, top - 10, K, '#FF9A85') : '' }, { ...at(inboxSprite(), deskX - (lampStyle === 'task' ? 18 : 28), top + 2), z: deskY + .5 }),
    at(chairSprite(gear.chair), deskX, 112),
    at(sofaSprite(gear.sofa), 58, 178),
    at(sideTableSprite(), 112, 178),
    at(plantSprite(gear.plants), 282, 186),
    hotAt('mentor', t('obj_mentor'), { tour: 'mentor' }, at(sproutSprite(0), 242, 146)),
    person({ name: '' }, [126, 150], { you: true }),
    ...(preview ? [] : growthItems(at)),
    !preview && visitor ? person(visitor.who, [204, 152], { id: 'visitor' }) : null,
    !preview && visitor ? { x: 0, y: 999, svg: hot('visitor', visitor.text, speech(visitor.text, [204, 152])) } : null,
  ];
  return `<svg class="world-svg pixel-world${preview ? ' office-preview-svg' : ''}" viewBox="0 0 ${W * K} ${H * K}" ${preview ? 'aria-hidden="true" focusable="false"' : `role="application" aria-label="${t('officeAriaWorld')}"`}>
    ${place(room, 0, 0, K)}${compose(items, K)}
  </svg>`;
}

// ---------------------------------------------------------------- kitchen scene
const SPOTS = [[80, 132], [226, 124], [204, 176], [96, 178]];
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

const KITCHEN_FLOOR = { style: 'terrazzo', palette: ['#E9E4D6', '#CFC8B6', '#B9C9BD', '#E7B9A2'] };
const KITCHEN_WALLS = { style: 'sage', palette: ['#BFD6C7', '#EEF4EF', '#F7F3EA', '#5C8879'] };
function kitchenSvg() {
  const enc = todaysEncounters();
  const seating = officeEquipment(S.data.office, officeState().equipped).sofa;
  const at = (s, x, y, z) => ({ s, x, y, z });
  const items = [
    at(rugSprite(120, 50, '#F2D39A', '#FFF6E5'), 100, 116, 84),
    at(counterSprite(104), 14, 96, 90),
    at(fridgeSprite(), 132, 96),
    at(windowSprite(56, 36), 154, 20, 10),
    { x: 238, y: 22, z: 10, svg: hot('board', t('obj_board'), place(boardSprite(), 238 * K, 22 * K, K), { badge: popEvent ? pxBadge('?', 252, 24, K) : '' }) },
    { x: 283, y: 87, z: 12, svg: hot('door', t('obj_doorBack'), place(doorSprite(), 283 * K, 83 * K, K), { badge: pxBadge('case', 283, 25, K, '#78FAAE') }) },
    at(coolerSprite(), 258, 100),
    at(seatSprite('#FF9A85', 'front'), 140, 136), at(seatSprite('#FF9A85', 'front'), 178, 136),
    at(tableSprite(72), 160, 148),
    at(seatSprite('#FF9A85', 'back'), 140, 164), at(seatSprite('#FF9A85', 'back'), 178, 164),
    at(sofaSprite(seating), 248, 186),
    at(plantSprite({ style: 'monstera', palette: ['#D18662', '#9B5948', '#3C8B66', '#7DB47F'] }), 24, 186),
    at(plantSprite({ style: 'ficus', palette: ['#E1D9BF', '#A69F8A', '#366A56', '#83AC68'] }), 290, 188),
    ...enc.map((e, i) => person(e.who, SPOTS[i], { id: 'enc:' + e.id, mark: S.p.encounters[e.id] === today() ? '✓' : '!', faded: S.p.encounters[e.id] === today() })),
    popEvent ? { x: 46, y: 160, svg: hot('popquiz', t('popQuiz'), place(sproutSprite(0), 46 * K, 160 * K, K), { badge: pxBadge('?', 54, 138, K) }) } : null,
    { x: 86, y: 190, svg: hot('knowledge', t('kt_title'), place(kioskSprite(), 86 * K, 190 * K, K), { badge: pxBadge('pad', 86, 140, K, '#78FAAE'), tour: 'knowledge' }) },
    person({ name: '' }, [152, 186], { you: true }),
  ];
  const room = roomSprite('kitchen', W, H, { walls: KITCHEN_WALLS, floor: KITCHEN_FLOOR, wallH: 74 });
  return `<svg class="world-svg pixel-world" viewBox="0 0 ${W * K} ${H * K}" role="application" aria-label="${t('kitchenAria')}">
    ${place(room, 0, 0, K)}${compose(items, K)}
  </svg>`;
}

// ---------------------------------------------------------------- interactions
function bondHtml(who) {
  const n = S.p.bonds?.[bondKey(who)] || 0;
  return `<div class="hearts" title="${t('bondTitle')}">${Array.from({ length: BOND_MAX }, (_, i) => `<span class="${i < n ? 'on' : ''}">♥</span>`).join('')}</div><div class="tiny muted">${t('bondTitle')}</div>`;
}
function bondTipHtml(who) {
  const n = S.p.bonds?.[bondKey(who)] || 0; const tip = tipFor(who);
  if (!tip || n < BOND_TIP_AT) return '';
  return `<div class="bond-tip">${icon('spark', 'sm')}<div><div class="tiny" style="font-weight:800">${t('bondTip', { name: esc(who.name) })}</div><div class="small">${esc(L(tip))}</div></div></div>`;
}
function smallTalkHtml(e) {
  return `<div class="upper" style="margin-bottom:8px">${t('smallTalk', { name: esc(e.who.name) })}</div>
    <div class="choices">${smalltalkFor(e.who).map(([q], i) => `<button class="choice-btn" data-st="${i}"><span class="key">${icon('chat', 'sm')}</span><span>${esc(L(q))}</span></button>`).join('')}</div>
    <div id="streply"></div>`;
}
function encounterModal(e, rerender) {
  const talked = S.p.encounters[e.id] === today();
  const order = shuffled(e.choices.map((_, i) => i));
  const m = modal(`<div class="modal-body talk-modal">
      <div class="row" style="align-items:flex-end;gap:14px"><svg class="talk-portrait" width="70" height="92" viewBox="-24 -76 48 80">${figure(e.who)}</svg><div style="flex:1"><h2 style="margin:0">${esc(e.who.name)}</h2><div class="small muted">${esc(L(e.who.role))}</div></div><div class="bond" id="bond">${bondHtml(e.who)}</div></div>
      ${bondTipHtml(e.who)}
      ${talked ? '' : `<div class="line" style="margin-top:14px"><div class="say" style="font-size:16px">${esc(L(e.text))}</div></div>`}
      <div id="encbody" style="margin-top:14px">${talked ? `<p class="small muted" style="margin:0 0 12px">${t('talkedToday')}</p>${smallTalkHtml(e)}` : `<div class="upper" style="margin-bottom:8px">${t('howRespond')}</div><div class="choices">${order.map((ci, n) => `<button class="choice-btn" data-c="${ci}"><span class="key">${n + 1}</span><span>${esc(L(e.choices[ci].label))}</span></button>`).join('')}</div>`}</div>
    </div><div class="modal-foot"><button class="btn" data-close>${t('close')}</button></div>`, { onClose: rerender, scene: true });
  const bindSmallTalk = () => m.el.querySelectorAll('[data-st]').forEach(b => {
    b.onclick = () => {
      const [q, a] = smalltalkFor(e.who)[+b.dataset.st];
      m.el.querySelectorAll('[data-st]').forEach(x => x.classList.toggle('on', x === b));
      $('#streply', m.el).innerHTML = `<div class="line you" style="margin-top:12px"><div class="say"><b>${t('you')}</b>${esc(L(q))}</div></div>
        <div class="line" style="margin-top:10px"><div class="say"><b>${esc(e.who.name)}</b>${esc(L(a))}</div></div>`;
    };
  });
  bindSmallTalk();
  m.el.querySelectorAll('[data-c]').forEach(b => {
    b.onclick = () => {
      const c = e.choices[+b.dataset.c];
      S.p.encounters[e.id] = today(); S.p.encounterCount = (S.p.encounterCount || 0) + 1; bumpDaily('talk');
      const r = grantReward({ res: c.effects }, { kind: 'encounter' });
      // relationship: a reply that helps the colleague (more reputation, or a net gain) earns a heart
      const net = Object.values(c.effects || {}).reduce((a, v) => a + v, 0);
      const bk = bondKey(e.who); const before = S.p.bonds?.[bk] || 0;
      if ((c.effects?.reputation || 0) > 0 || net > 2) { (S.p.bonds ||= {})[bk] = Math.min(BOND_MAX, before + 1); }
      const gained = (S.p.bonds?.[bk] || 0) > before;
      if (gained && S.p.bonds[bk] === BOND_TIP_AT) pushMoment('bond', { who: { ...e.who } });
      checkAchievements();
      const bondEl = m.el.querySelector('#bond'); if (bondEl) bondEl.innerHTML = bondHtml(e.who);
      save();
      const gains = RES.filter(k => r.res[k]);
      $('#encbody', m.el).innerHTML = `<div class="line you"><div class="say"><b>${t('you')}</b>${esc(L(c.label))}</div></div>
        <div class="line" style="margin-top:10px"><div class="say"><b>${esc(e.who.name)}</b>${esc(L(c.reply))}</div></div>
        ${gained ? `<div class="bond-up">${icon('heart', 'sm')} ${t('bondUp', { name: esc(e.who.name) })}${(S.p.bonds[bk]) === BOND_TIP_AT ? ` · <b>${t('bondTipUnlocked')}</b>` : ''}</div>` : ''}
        ${gained && S.p.bonds[bk] === BOND_TIP_AT ? bondTipHtml(e.who) : ''}
        <div class="res-impact-row">${gains.map((k, idx) => { const d = r.res[k], v = d.applied; return `<span class="res-impact-pill ${k} ${v < 0 ? 'neg' : ''}" style="--delay:${idx * 90}ms">${icon(RES_ICON[k])}<b class="res-num">${v > 0 ? '+' : ''}${v}</b><span class="res-lbl">${t('m_' + k)}</span>${d.capped && v < d.gain ? ` <span class="tiny">(${t('capped')})</span>` : ''}</span>`; }).join('') || `<span class="small muted">${t('noChange')}</span>`}</div>
        <div class="divider" style="margin:16px 0 12px"></div>${smallTalkHtml(e)}`;
      bindSmallTalk();
      refreshChrome();
    };
  });
}

function popQuizModal(ev, rerender) {
  const { q, m } = ev;
  const cfg = settings().commons || {};
  const md = modal(`<div class="modal-body"><div class="row" style="gap:14px">${mentorAvatar(64, { bob: true })}<div><div class="upper gold">${t('popQuiz')}</div><h2 style="margin:2px 0 0">${t('popQuizTitle')}</h2><div class="tiny muted">${t('fromLesson')}: ${esc(L(m.title))}</div></div></div>
      <h3 style="margin:18px 0 12px;font-size:17px">${esc(L(q.q))}</h3>
      <div id="pq">${shuffled(q.options.map((o, k) => [o, k])).map(([o, k], n) => `<button class="q-opt" data-k="${k}"><span class="key">${String.fromCharCode(65 + n)}</span>${esc(L(o))}</button>`).join('')}</div></div>
    <div class="modal-foot"><button class="btn" data-close>${t('close')}</button></div>`, { onClose: rerender, scene: true });
  md.el.querySelectorAll('[data-k]').forEach(b => {
    b.onclick = () => {
      const k = +b.dataset.k; const right = k === q.answer; if (right) bumpDaily('quiz');
      const pq = S.p.popQuiz;
      pq.count = pq.day === today() ? (pq.count || 0) + 1 : 1; pq.day = today();
      (pq.asked ||= {})[ev.key] = today();
      popEvent = null;
      md.el.querySelectorAll('[data-k]').forEach(x => { x.disabled = true; const kk = +x.dataset.k; if (kk === q.answer) x.classList.add('right'); else if (kk === k) x.classList.add('wrong'); });
      let html = `<div class="explain" style="margin-top:6px"><b class="${right ? 'mint' : 'red'}">${right ? t('rightAnswer') : t('notQuite')}</b> ${esc(L(q.explain))}</div>`;
      if (right) {
        const g = gainsFor(m); const r0 = RES.slice().sort((a, b2) => (g[b2] || 0) - (g[a] || 0))[0];
        const r = grantReward({ xp: cfg.popQuizXp ?? 15, res: { [r0]: cfg.popQuizRes ?? 3 } }, { kind: 'popquiz', learning: true });
        html += `<div class="res-impact-row">${RES.filter(x => r.res[x]).map((x, idx) => {
          const d = r.res[x]; const v = d.applied;
          return `<span class="res-impact-pill ${x} ${v < 0 ? 'neg' : ''}" style="--delay:${idx * 90}ms">${icon(RES_ICON[x])}<b class="res-num">${v > 0 ? '+' : ''}${v}</b><span class="res-lbl">${t('m_' + x)}</span></span>`;
        }).join('')}<span class="res-impact-pill xp" style="--delay:140ms">${icon('bolt')}<b class="res-num">+${r.xp}</b><span class="res-lbl">XP</span></span></div>`;
      } else save();
      md.el.querySelector('#pq').insertAdjacentHTML('beforeend', html);
      refreshChrome();
    };
  });
}

function whiteboardModal() {
  const tg = targetSim();
  if (!tg) { toast(t('allSimsDone')); return; }
  const reqs = simRequirements(tg.s); const ready = simReady(tg.s);
  modal(`<div class="modal-body"><div class="upper gold">${t('obj_whiteboard')}</div><h2>${esc(L(tg.s.title))}</h2><p class="muted">${esc(L(tg.s.tagline))}</p><div class="upper" style="margin-top:6px">${reqTitle(tg.s)}</div>
      ${reqs.map(x => x.kind === 'res' ? `<div class="row small" style="margin-top:12px"><span style="color:${resText(x.r)}">${icon(RES_ICON[x.r], 'sm')} ${t('m_' + x.r)}</span><b style="margin-left:auto">${x.have} / ${x.need}</b></div><div style="margin-top:6px">${resBar(x.r, x.have, { req: x.need })}</div>`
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
  return rows.slice(0, n).map((r, i) => `<div class="lb-row ${r.me ? 'me' : ''}"><span class="lb-rank">${['🥇', '🥈', '🥉'][i] || i + 1}</span><span class="lb-name">${esc(r.name)}${r.title ? `<span class="lb-title tier-${r.title.rarity || 'common'}">${esc(L(r.title))}</span>` : ''}</span><span class="tiny muted">🔥${r.streak}</span><b>${r[key]} XP</b></div>`).join('');
}
function panelHtml() {
  const nxt = nextStep(); const tg = targetSim(); const streak = streakNow();
  const ms = (settings().streaks?.milestones || []).find(x => x.days > streak);
  const learnedToday = S.p.streak?.last === today();
  const tasks = openTasks();
  const grow = nextOfficeGrowth();
  const streakLine = learnedToday ? t('streakSafe') : weekendToday() ? t('streakWeekend') : streak ? t('streakKeep') : t('streakStart');
  const more = `${tg ? `<div class="wp-sub"><div class="upper">${t('nextSimulation')}</div><b>${esc(L(tg.s.title))}</b><div class="tiny muted" style="margin-top:2px">${simReady(tg.s) ? t('simOpenNow') : t('regainToRetry')}</div>
        ${simRequirements(tg.s).filter(x => x.kind === 'res').map(x => `<div class="row tiny" style="margin-top:8px"><span style="color:${resText(x.r)}">${icon(RES_ICON[x.r], 'sm')} ${t('m_' + x.r)}</span><b style="margin-left:auto">${x.have} / ${x.need}</b></div><div style="margin-top:4px">${resBar(x.r, x.have, { req: x.need })}</div>`).join('')}</div>` : ''}
      <div class="wp-sub"><div class="row" style="justify-content:space-between"><div class="upper">${t('leaderboardWeek')}</div><a class="small" href="#/leaderboard">${t('all')}</a></div><div id="wp-lb" class="stack" style="margin-top:8px;gap:2px"><span class="tiny muted">${t('loading')}</span></div></div>
      <div class="wp-sub"><div class="upper">${t('chapterN', { n: maxDepth() })} · ${esc(L(depthInfo(maxDepth()).title))}</div><div class="tiny muted" style="margin-top:4px">${esc(rankOf())} · ${t('lvl')} ${levelProgress().n}</div>
        ${grow ? `<div class="grow-hint">${icon('sprout', 'sm')} ${t('growNext', { n: grow.depth, item: t(grow.key) })}</div>` : ''}</div>`;
  return `<div class="wp-head"><h3 style="margin:0">${t('yourWork')}</h3><button class="icon-btn" data-act="panel-close" aria-label="${t('close')}">${icon('x')}</button></div>
    <div class="wp-body">
      ${nxt ? `<a class="wp-card wp-next" href="${nxt.kind === 'sim' ? `#/sim/${nxt.s.id}` : `#/mission/${nxt.m.id}`}"><div class="upper mint-ink">${icon('target', 'sm')} ${t('nextStepOne')}</div>
        <div class="row" style="gap:10px;margin-top:8px;align-items:flex-start"><div class="type-ico" style="${nxt.kind === 'sim' ? 'background:var(--electric);color:var(--emerald);border-color:transparent' : ''}">${icon(nxt.kind === 'sim' ? 'controller' : TYPE_ICON[nxt.m.type])}</div><div style="min-width:0;flex:1"><b>${esc(L(nxt.kind === 'sim' ? nxt.s.title : nxt.m.title))}</b>
        <div class="row wrap" style="gap:6px;margin-top:6px">${nxt.kind === 'mission' ? `${nextGainChips(nxt)}<span class="tiny muted">${minutesOf(nxt.m)} min</span>` : `<span class="tiny muted">${t('simReadyLine')}</span>`}</div></div></div>
        <span class="btn primary sm wp-go">${t('letsGo')} ${icon('arrowRight', 'sm')}</span></a>` : ''}
      <div class="wp-card wp-streak ${streak ? 'on' : ''}"><span class="wp-flame">🔥</span><div style="flex:1;min-width:0"><b>${streak ? t('streakDays', { n: streak }) : t('streakZero')}</b><div class="tiny muted">${streakLine}</div></div>${ms ? `<span class="chip gold">${t('nextReward', { n: ms.days - streak })}</span>` : ''}</div>
      ${dailyFold()}
      ${tasks.length ? `<div class="wp-card"><div class="row" style="justify-content:space-between"><div class="upper">${t('tasksFromHr')}</div><button class="btn ghost sm" data-act="bell" style="padding:3px 8px">${icon('bell', 'sm')}</button></div>
        <div class="stack" style="margin-top:8px">${tasks.slice(0, 3).map(taskCard).join('')}</div></div>` : ''}
      ${fold('panelMore', `${icon('list', 'sm')}<b>${t('moreInfo')}</b><span class="tiny muted fold-sub">${t('moreInfoSub')}</span>`, more, { cls: 'wp-more' })}
    </div>`;
}

/** The hint under the office points at exactly one thing: the glowing next step. */
function officeHint() {
  const nxt = nextStep();
  if (visitor) return `${icon('chat', 'sm')} ${t('hintVisitor', { name: esc(visitor.who.name) })}`;
  if (nxt?.kind === 'mission') return `<span class="hint-dot"></span> ${t('hintNextMission', { title: `<b>${esc(L(nxt.m.title))}</b>` })}`;
  if (nxt?.kind === 'sim') return `<span class="hint-dot"></span> ${t('hintNextSim', { title: `<b>${esc(L(nxt.s.title))}</b>` })}`;
  return `${icon('info', 'sm')} ${t('officeHint')}`;
}

// ---------------------------------------------------------------- render
export function render(el, { name }) {
  const kitchen = name === 'kitchen';
  if (kitchen || (visitor && Date.now() - visitor.at > 5 * 60e3)) visitor = null;
  if (!kitchen && !visitor) visitor = pickVisitor();
  if (kitchen && popEvent === null) popEvent = rollPopQuiz();
  if (!kitchen) popEvent = null;
  const draw = () => {
    const open = S.p.settings.panelOpen !== false;
    el.innerHTML = `<div class="world ${open ? 'panel-open' : ''}">
      <section class="world-scene">
        <div class="world-hud"><div class="loc-chip">${icon(kitchen ? 'chat' : 'building', 'sm')} <b>${kitchen ? t('commonSpace') : t('yourOffice')}</b></div>
          <div class="row wrap" style="gap:6px">
            <a class="btn sm company-link" href="#/company${kitchen ? '?area=facilities' : ''}">${icon('building', 'sm')} ${t('nav_company')}</a>
            ${kitchen ? '' : `<a class="btn sm office-appearance-link" href="#/office-furniture">${icon('edit', 'sm')} ${t('officeFurnitureShort')}</a>`}
            <a class="btn sm office-wardrobe" href="#/wardrobe">${icon('hanger', 'sm')} ${t(characterState().customized ? 'nav_wardrobe' : 'characterCustomize')}</a>
            ${open ? '' : `<button class="btn sm primary" data-act="panel-open" data-tour="panel">${icon('clipboard', 'sm')} ${t('yourWork')}${openTasks().length ? ` <span class="count-inline">${openTasks().length}</span>` : ''}</button>`}
          </div></div>
        <div class="world-stage">${kitchen ? kitchenSvg() : officeSvg(officeState().personalEquipped)}</div>
        <div class="world-hint">${kitchen ? `${icon('info', 'sm')} ${t('kitchenHint')}` : officeHint()}</div>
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
    bindFolds(el);
    const more = $('details[data-fold="panelMore"]', el);
    if (more) more.addEventListener('toggle', () => { if (more.open && lbCache) { const b = $('#wp-lb', el); if (b) b.innerHTML = leaderRows(lbCache.week, 5); } });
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
      if (id === 'computer') return go('#/dashboard');
      if (id === 'door') { S.p.lastRoom = kitchen ? 'office' : 'kitchen'; save(); return go(kitchen ? '#/office' : '#/kitchen'); }
      if (id === 'whiteboard') return whiteboardModal();
      if (id === 'bookshelf') return go('#/library');
      if (id === 'trophies') return go('#/achievements');
      if (id === 'calendar') return go('#/leaderboard');
      if (id === 'inbox') return openNotifications();
      if (id === 'mentor') return go('#/mentor');
      if (id === 'visitor') {
        const name = visitor?.who?.name || '';
        visitor = null; avatarHop(); confetti(18); toast(t('visitThanks', { name }));
        return draw();
      }
      if (id === 'knowledge') return knowledgeTest({ scene: true, onClose: draw });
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
  const offOffice = watchOffice((_, { equipmentChanged, personalEquipmentChanged }) => {
    if (kitchen ? equipmentChanged : personalEquipmentChanged) draw();
  });
  const offCharacter = watchCharacter((state, { appearanceChanged }) => {
    if (!appearanceChanged) return;
    const player = $('[data-player-figure]', el);
    if (player) player.innerHTML = playerFigure();
    const link = $('.office-wardrobe', el);
    if (link) link.innerHTML = `${icon('hanger', 'sm')} ${t(state.customized ? 'nav_wardrobe' : 'characterCustomize')}`;
  });
  const onChrome = () => { const p = $('.world-panel', el); if (p) { p.innerHTML = panelHtml(); bindPanel(); if (lbCache) { const b = $('#wp-lb', el); if (b) b.innerHTML = leaderRows(lbCache.week, 5); } } };
  document.addEventListener('lq:chrome', onChrome);
  return () => { off(); offOffice(); offCharacter(); document.removeEventListener('lq:chrome', onChrome); };
}
