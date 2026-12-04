import { C } from '../theme.js';
import { S, L, missionsOf, mission, topic, simOf, missionState, simState, topicUnlocked, topicProgress, prereqs, lockReasons, xpFor, minutesOf, done, recommended, focusTopic, settings, missingLang, depths, depthInfo, depthUnlocked, depthOf, topicsAt, gainsFor, simRequirements, RES, RES_ICON, resColor, resText, cap, canRetake, retakeGains, requiredLevel, simXpFor } from '../state.js';
import { t } from '../i18n.js';
import { icon, iconPath, TYPE_ICON } from '../icons.js';
import { esc, $, toast, gainChips, resBar, reasonText, reqTitle, resChip } from '../ui.js';

const DX = 960, DY = 1100, MX = 480, MY = 550, R = 190;
const IR = 440; // island circle radius
const GUTTER = MX + 100 - IR + 400; // free strip between the band edge (x -400) and the widest band's first island


export function difficulty(topicId) {
  const d = depthOf(topic(topicId));
  return d <= 1 ? t('diff_foundation') : d <= 2 ? t('diff_intermediate') : t('diff_advanced');
}

/** Node positions: one row ("depth band") per depth, topic islands side by side, missions around each island. */
export function layout() {
  const ds = depths().map(d => d.depth);
  const widest = Math.max(1, ...ds.map(d => topicsAt(d).length));
  const w = MX * 2 + (widest - 1) * DX + 200, h = MY * 2 + (ds.length - 1) * DY;
  const nodes = [], edges = [], clusters = [], bands = [];
  const gatesByDepth = {};
  ds.forEach((d, row) => {
    const list = topicsAt(d);
    const y = MY + row * DY;
    bands.push({ depth: d, y, info: depthInfo(d) });
    list.forEach((tp, i) => {
      const x = w / 2 + (i - (list.length - 1) / 2) * DX;
      const c = { topic: tp, x, y, depth: d };
      clusters.push(c);
      const ms = missionsOf(tp.id);
      const s = simOf(tp);
      const n = ms.length;
      ms.forEach((m, j) => {
        const a = Math.PI / 2 + (j + 1) * (2 * Math.PI) / (n + (s ? 1 : 0)) - (s ? 0 : (2 * Math.PI) / n);
        const r = m.optional ? R + 46 : R;
        const node = { kind: 'mission', m, topic: tp, optional: !!m.optional, id: m.id, x: x + r * Math.cos(a), y: y + r * Math.sin(a), a };
        nodes.push(node);
        edges.push({ kind: 'spoke', from: c, to: node });
      });
      if (s) {
        const node = { kind: 'sim', s, topic: tp, id: 'sim:' + s.id, x, y: y + R + 40, a: Math.PI / 2 };
        nodes.push(node);
        edges.push({ kind: 'spoke', from: c, to: node });
        (gatesByDepth[d] ||= []).push(node);
      }
    });
  });
  // bridges: each depth's simulation(s) lead down to every island of the next depth
  ds.forEach((d, row) => {
    const next = ds[row + 1]; if (next == null) return;
    const from = gatesByDepth[d] || clusters.filter(c => c.depth === d);
    for (const c of clusters.filter(x => x.depth === next)) for (const f of from) edges.push({ kind: 'bridge', from: f, to: c });
  });
  return { nodes, edges, clusters, bands, w, h };
}

function stateOf(node) { return node.kind === 'sim' ? simState(node.topic) : missionState(node.m); }

function wrapWords(text, max) {
  const words = String(text).split(/\s+/); const lines = []; let cur = '';
  for (const w of words) { if ((cur + ' ' + w).trim().length > max && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }
  if (cur) lines.push(cur);
  return lines;
}

const LH = 17;
/** Where a node's label goes: plain text (no boxes), max two lines, placed radially away from the hub so it
 *  never sits on the spokes. Also returns the label's bounding box (used to size the island around it). */
function labelGeom(node) {
  const title = node.kind === 'sim' ? L(node.s.title) : L(node.m.title);
  const all = wrapWords(title, 18); const label = all.slice(0, 2);
  if (all.length > 2) label[1] = label[1].replace(/.{0,2}$/, '…');
  const cos = Math.cos(node.a), sin = Math.sin(node.a);
  const n = label.length;
  const r0 = node.optional ? 22 : 27;
  let lx, ly, anchor;
  if (node.kind === 'sim') { lx = node.x; ly = node.y + 62; anchor = 'middle'; }
  else if (Math.abs(cos) > 0.35) { anchor = cos > 0 ? 'start' : 'end'; lx = node.x + Math.sign(cos) * (r0 + 12); ly = node.y + 5 - (n - 1) * LH / 2; }
  else if (sin < 0) { anchor = 'middle'; lx = node.x; ly = node.y - r0 - 12 - (n - 1) * LH; }
  else { anchor = 'middle'; lx = node.x; ly = node.y + r0 + 30; }
  const w = Math.max(...label.map(l => l.length)) * 7.8;
  const x0 = anchor === 'start' ? lx : anchor === 'end' ? lx - w : lx - w / 2;
  return { title, label, lx, ly, anchor, n, box: { x0, x1: x0 + w, y0: ly - 14, y1: ly + (n - 1) * LH + 5 } };
}
function nodeSvg(node, filter) {
  const st = stateOf(node);
  const { title, label, lx, ly, anchor } = labelGeom(node);
  const cls = st === 'locked' ? 'dim' : st === 'completed' ? 'done' : st === 'current' ? 'cur' : '';
  const text = `<text class="node-label ${cls}" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}">${label.map((l, i) => `<tspan x="${lx.toFixed(1)}" dy="${i ? LH : 0}">${esc(l)}</tspan>`).join('')}</text>`;
  const gains = node.kind === 'mission' ? gainsFor(node.m) : {};
  const dim = filter && filter !== 'all' && (node.kind === 'sim' || !gains[filter] || st === 'completed');
  let body;
  if (node.kind === 'sim') {
    const fill = st === 'completed' ? C.box : st === 'current' || st === 'available' ? C.electric : C.locked;
    const ic = st === 'locked' ? C.lockedText : st === 'completed' ? C.boxFg : C.emerald;
    body = `${st === 'current' || st === 'available' ? `<rect class="pulse" x="${node.x - 48}" y="${node.y - 48}" width="96" height="96" rx="15" fill="none" stroke="${C.simRing}" stroke-width="3"/>` : ''}
      <g class="n-body"><rect x="${node.x - 42}" y="${node.y - 38}" width="84" height="84" rx="12" fill="${C.shadow}"/><rect class="n-ring" x="${node.x - 42}" y="${node.y - 42}" width="84" height="84" rx="12" fill="${fill}" stroke="${st === 'locked' ? C.lockedStroke : st === 'completed' ? C.box : C.ink}" stroke-width="2.8"/>
      <g transform="translate(${node.x - 18} ${node.y - 18}) scale(1.5)" fill="none" stroke="${ic}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${iconPath(st === 'locked' ? 'lock' : 'controller')}</g>
      ${st === 'completed' ? `<circle cx="${node.x + 36}" cy="${node.y - 36}" r="12" fill="${C.electric}" stroke="${C.ink}" stroke-width="2"/><path d="M${node.x + 30} ${node.y - 36}l4 4 7-8" stroke="${C.ink}" stroke-width="2.6" fill="none" stroke-linecap="round"/>` : ''}
      <g class="boss-tag"><rect x="${node.x - 26}" y="${node.y - 62}" width="52" height="18" rx="9" fill="${st === 'locked' ? C.locked : C.ink}"/><text x="${node.x}" y="${node.y - 49}" text-anchor="middle" font-size="11" font-weight="800" letter-spacing="1.2" fill="${st === 'locked' ? C.lockedText : C.electric}">BOSS</text></g>
      ${S.p.sims[node.s.id]?.bestGrade ? `<g><circle cx="${node.x - 36}" cy="${node.y - 36}" r="13" fill="${{ S: '#F5C76B', A: C.electric, B: '#9CC8F5', C: C.locked }[S.p.sims[node.s.id].bestGrade]}" stroke="${C.ink}" stroke-width="2"/><text x="${node.x - 36}" y="${node.y - 31}" text-anchor="middle" font-size="13" font-weight="900" fill="${C.ink}">${S.p.sims[node.s.id].bestGrade}</text></g>` : ''}</g>`;
  } else {
    const m = node.m;
    const fill = st === 'completed' ? C.box : st === 'current' ? C.electric : st === 'available' ? C.card : C.locked;
    const stroke = st === 'completed' ? C.box : st === 'locked' ? C.lockedStroke : st === 'current' ? C.emerald : C.ink;
    const ic = st === 'current' ? C.emerald : st === 'available' ? C.ink : st === 'locked' ? C.lockedText : C.boxFg;
    const r = node.optional ? 22 : 27; const s = node.optional ? 0.85 : 1;
    const pips = st === 'completed' ? '' : RES.filter(k => gains[k]).map((k, i, arr) => `<circle cx="${node.x + (i - (arr.length - 1) / 2) * 9}" cy="${node.y + r + 8}" r="3.4" fill="${resColor(k)}"/>`).join('');
    const bubble = filter && filter !== 'all' && gains[filter] && st !== 'completed'
      ? `<g transform="translate(${node.x + r * .75} ${node.y - r * .9})"><rect x="-4" y="-11" width="${String(gains[filter]).length * 8 + 22}" height="22" rx="6" fill="${resColor(filter)}"/><text x="7" y="5" font-size="13" font-weight="800" fill="#FFFFFF">+${gains[filter]}</text></g>` : '';
    body = `${st === 'current' ? `<rect class="pulse" x="${node.x - r - 6}" y="${node.y - r - 6}" width="${(r + 6) * 2}" height="${(r + 6) * 2}" rx="${node.optional ? 9 : 11}" fill="none" stroke="${C.ink}" stroke-width="2.5"/>` : ''}
      <g class="n-body"><rect x="${node.x - r}" y="${node.y - r + 3}" width="${r * 2}" height="${r * 2}" rx="${node.optional ? 7 : 9}" fill="${C.shadow}"/><rect class="n-ring" x="${node.x - r}" y="${node.y - r}" width="${r * 2}" height="${r * 2}" rx="${node.optional ? 7 : 9}" fill="${fill}" stroke="${stroke}" stroke-width="2.6" ${node.optional ? 'stroke-dasharray="5 4"' : ''}/>
      <g transform="translate(${node.x - 10 * s} ${node.y - 10 * s}) scale(${0.84 * s})" fill="none" stroke="${ic}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${iconPath(st === 'locked' ? 'lock' : st === 'completed' ? 'check' : TYPE_ICON[m.type])}</g>
      ${recommended(m) && st !== 'completed' ? `<circle cx="${node.x - r * .8}" cy="${node.y - r * .8}" r="8" fill="${C.electric}" stroke="${C.emerald}" stroke-width="1.4"/><path d="M${node.x - r * .8} ${node.y - r * .8 - 4.5}l1.3 2.7 3 .4-2.2 2 .5 3-2.6-1.4-2.6 1.4.5-3-2.2-2 3-.4z" fill="${C.emerald}"/>` : ''}
      ${pips}${bubble}</g>`;
  }
  return `<g class="node ${dim ? 'dimmed' : ''}" data-node="${esc(node.id)}" tabindex="0" role="button" aria-label="${esc(title)} – ${t('state_' + st)}">${body}${text}</g>`;
}

function edgeSvg(e) {
  const a = e.from, b = e.to;
  if (e.kind === 'bridge') {
    const un = topicUnlocked(b.topic);
    const my = (a.y + b.y) / 2;
    return `<path class="edge bridge ${un ? 'active' : 'locked'}" d="M${a.x} ${a.y + 44} C${a.x} ${my + 60} ${b.x} ${my - 60} ${b.x} ${b.y - 82}"/>`;
  }
  const sb = stateOf(b);
  const cls = sb === 'completed' ? 'done' : sb === 'locked' ? 'locked' : 'active';
  return `<line class="edge ${cls}" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" ${b.optional ? 'stroke-width="1.6"' : ''}/>`;
}

function blob(cx, cy, r, seed) {
  const pts = []; const n = 10;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2; const k = 1 + 0.08 * Math.sin(i * 2.3 + seed) + 0.05 * Math.cos(i * 1.7 + seed * 2);
    pts.push([cx + r * k * Math.cos(a), cy + r * k * 0.86 * Math.sin(a)]);
  }
  let d = `M${((pts[0][0] + pts[n - 1][0]) / 2).toFixed(1)} ${((pts[0][1] + pts[n - 1][1]) / 2).toFixed(1)}`;
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; d += ` Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${((p[0] + q[0]) / 2).toFixed(1)} ${((p[1] + q[1]) / 2).toFixed(1)}`; }
  return d + 'Z';
}

/** Topic island: a plain circle, large enough that every node label stays inside it. */
function islandSvg(cl) {
  const tp = cl.topic; const un = topicUnlocked(tp);
  return `<g class="hub island" data-topic="${tp.id}">
    <circle cx="${cl.x}" cy="${cl.y}" r="${IR}" fill="${un ? C.card : C.locked}" stroke="${un ? C.line2 : C.line}" stroke-width="1.5"/>
  </g>`;
}
/** The module name, shown large when the map is zoomed far out. */
function farLabel(cl) {
  // Zoomed-out label: the module icon on top, the title below. Drawn at a fixed size and scaled by
  // 1/zoom in CSS (.far-scale), so it stays readable however far out the map is.
  const lines = wrapWords(L(cl.topic.title), 16).slice(0, 3);
  const un = topicUnlocked(cl.topic);
  const lh = 16, top = -(lines.length * lh) / 2 + 12; // first baseline, block centred under the icon
  return `<g class="far-g ${un ? '' : 'locked'}" transform="translate(${cl.x} ${cl.y})"><g class="far-scale">
    <rect x="-19" y="${top - 56}" width="38" height="38" rx="9" fill="${un ? C.box : C.locked}" stroke="${un ? C.box : C.lockedStroke}" stroke-width="1.5"/>
    ${un ? `<polygon points="${9},${top - 56} 19,${top - 56} 19,${top - 46}" fill="${C.boxFacet}"/>` : ''}
    <g transform="translate(-11 ${top - 48}) scale(.92)" fill="none" stroke="${un ? C.boxFg : C.lockedText}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${iconPath(cl.topic.icon)}</g>
    ${un ? '' : `<circle cx="17" cy="${top - 20}" r="9" fill="${C.card}" stroke="${C.lockedStroke}" stroke-width="1.5"/><g transform="translate(11.6 ${top - 25.6}) scale(.45)" fill="none" stroke="${C.lockedText}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${iconPath('lock')}</g>`}
    <text class="far-label ${un ? '' : 'locked'}" x="0" y="${top}" text-anchor="middle">${lines.map((l, i) => `<tspan x="0" dy="${i ? lh : 0}">${esc(l)}</tspan>`).join('')}</text>
  </g></g>`;
}
function hubSvg(cl) {
  const tp = cl.topic; const p = topicProgress(tp); const un = topicUnlocked(tp);
  const r = 64, circ = 2 * Math.PI * (r + 8);
  const lines = wrapWords(L(tp.title), 17).slice(0, 3);
  const y0 = cl.y + 4 - (lines.length - 1) * 7;
  return `<g class="hub">
    <circle cx="${cl.x}" cy="${cl.y}" r="${r + 8}" fill="none" stroke="${C.line2}" stroke-width="5"/>
    <circle cx="${cl.x}" cy="${cl.y}" r="${r + 8}" fill="none" stroke="${C.brand}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(circ * p.pct / 100).toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 ${cl.x} ${cl.y})"/>
    <rect x="${cl.x - r}" y="${cl.y - r}" width="${r * 2}" height="${r * 2}" rx="14" fill="${un ? C.card : C.locked}" stroke="${un ? C.ink : C.lockedStroke}" stroke-width="2.5"/>
    <g transform="translate(${cl.x - 11} ${cl.y - 44 - (lines.length - 1) * 7}) scale(.92)" fill="none" stroke="${un ? C.brand : C.lockedText}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${iconPath(un ? tp.icon : 'lock')}</g>
    <text class="hub-title" x="${cl.x}" y="${y0}" text-anchor="middle" font-size="13.5" font-weight="700" fill="${un ? C.ink : C.lockedText}">${lines.map((l, i) => `<tspan x="${cl.x}" dy="${i ? 15 : 0}">${esc(l)}</tspan>`).join('')}</text>
    ${un ? `<text x="${cl.x}" y="${cl.y + 46}" text-anchor="middle" font-size="11.5" font-weight="650" fill="${C.text2}">${p.got}/${p.total} · L${requiredLevel(tp)}</text>` : `<text x="${cl.x}" y="${cl.y + 46}" text-anchor="middle" font-size="11.5" font-weight="800" fill="${C.lockedText}">${t('lvl').toUpperCase()} ${requiredLevel(tp)}</text>`}
    ${focusTopic(tp) ? `<g transform="translate(${cl.x + 36} ${cl.y - 72})"><rect width="62" height="22" rx="11" fill="${C.electric}"/><text x="31" y="15" text-anchor="middle" font-size="10.5" font-weight="800" fill="${C.emerald}">${t('focus')}</text></g>` : ''}
  </g>`;
}

function bandSvg(b, w) {
  const un = depthUnlocked(b.depth);
  const top = b.y - DY / 2 + 20;
  const lvls = topicsAt(b.depth).map(requiredLevel);
  const lvlTxt = lvls.length ? (lvls.length === 1 ? `${t('lvl')} ${lvls[0]}` : `${t('lvl')} ${Math.min(...lvls)}–${Math.max(...lvls)}`) : '';
  // The header lives in the empty strip left of the islands (x -400…140), so it can grow on zoom-out
  // without touching any module circle. --hmax keeps the scaled header inside that strip.
  const title = wrapWords(L(b.info.title), 12);
  const kick = [`${t('depth')} ${b.depth}`, `${lvlTxt}${un ? '' : ' · ' + t('locked')}`].filter(Boolean);
  const width = Math.max(40, ...kick.map(l => l.length * 6.9), ...title.map(l => l.length * 11.5));
  const hmax = Math.max(1, (GUTTER - 60) / width).toFixed(2);
  const ty = 40 + kick.length * 17 + 18;
  return `<g class="depth-band"><rect x="-400" y="${top}" width="${w + 800}" height="${DY - 40}" rx="16" fill="${un ? C.bandOn : C.bandOff}" stroke="${C.line}" stroke-width="1.5"/>
    <g transform="translate(-370 ${top + 46})"><g class="band-head" style="--hmax:${hmax}">
      <rect x="0" y="-16" width="40" height="40" rx="8" fill="${un ? C.box : C.locked}" stroke="${un ? C.box : C.lockedStroke}" stroke-width="1.5"/>
      ${un ? `<polygon points="26,-16 40,-16 40,-3" fill="${C.boxFacet}"/>` : ''}
      <text x="20" y="11" text-anchor="middle" font-size="18" font-weight="700" fill="${un ? C.boxFg : C.lockedText}">${b.depth}</text>
      <text class="band-kicker" x="0" y="42" font-size="13" fill="${un ? C.text2 : C.lockedText}">${kick.map((l, i) => `<tspan x="0" dy="${i ? 17 : 0}">${esc(l)}</tspan>`).join('')}</text>
      <text class="band-title" x="0" y="${ty}" font-size="22" font-weight="300" fill="${un ? C.text : C.text2}">${title.map((l, i) => `<tspan x="0" dy="${i ? 26 : 0}">${esc(l)}</tspan>`).join('')}</text>
    </g></g></g>`;
}

// ---------- panel ----------
export function panelHtml(nodeId) {
  const close = `<button class="icon-btn close" data-act="close" aria-label="${t('close')}">${icon('x')}</button>`;
  if (nodeId.startsWith('sim:')) {
    const s = S.data.simulations[nodeId.slice(4)]; const tp = topic(s.topic); const st = simState(tp);
    const reasons = st === 'locked' ? lockReasons({ t: tp }) : [];
    const reqs = simRequirements(s);
    return `<div class="panel-head">${close}
      <div class="row" style="gap:12px"><div class="type-ico" style="background:var(--electric);color:var(--emerald);border-color:transparent">${icon('controller')}</div><div><div class="upper gold">${t('type_simulation')} · ${t('depth')} ${depthOf(tp)}</div><h2 style="margin:2px 0 0">${esc(L(s.title))}</h2></div></div>
      <div class="row wrap" style="margin-top:12px;gap:6px"><span class="chip">${esc(L(tp.title))}</span><span class="chip status-flag ${st === 'completed' ? 'mint' : st === 'locked' ? 'lock' : 'gold'}">${icon(st === 'locked' ? 'lock' : st === 'completed' ? 'check' : 'spark', 'sm')} ${t('state_' + st)}</span></div></div>
      <div class="panel-body"><p>${esc(L(s.briefing))}</p>
        <div class="meta-grid"><div><span>${t('duration')}</span><b>${s.minutes} min</b></div><div><span>${t('reward')}</span><b class="gold">${t('upToXp', { xp: simXpFor('S') })}</b></div></div>
        <h3>${reqTitle(s)}</h3>
        ${reqs.map(x => x.kind === 'res'
          ? `<div style="margin:10px 0 4px" class="row small"><span style="color:${resText(x.r)}">${icon(RES_ICON[x.r], 'sm')} ${t('m_' + x.r)}</span><b style="margin-left:auto">${x.have} / ${x.need}</b></div>${resBar(x.r, x.have, { req: x.need })}`
          : `<div class="req ${x.ok ? 'ok' : ''}" style="margin-top:10px">${icon(x.ok ? 'check' : 'book', 'sm')} ${t('lessonsInTopic', { title: esc(L(tp.title)) })} <b style="margin-left:auto">${x.have}/${x.need}</b></div>`).join('')}
        <p class="small muted" style="margin-top:14px">${icon('info', 'sm')} ${t('simStakes', { pct: Math.round((settings().resources?.simFailPenalty ?? .1) * 100) })}</p>
        <h3 style="margin-top:12px">${t('learningObjectives')}</h3>${(s.objectives || []).map(o => `<div class="obj">${icon('target', 'sm')}<span>${esc(L(o))}</span></div>`).join('')}
        ${reasons.length ? `<div class="lock-box" style="margin-top:14px"><b class="small">${icon('lock', 'sm')} ${t('lockedBecause')}</b><ul class="small muted" style="margin:6px 0 0;padding-left:1.2em">${reasons.map(r => `<li>${reasonText(r)}</li>`).join('')}</ul></div>` : ''}
      </div>
      <div class="panel-foot">${st === 'locked' ? `<a class="btn" style="flex:1" href="#/sim/${s.id}">${icon('lock')} ${t('viewDetails')}</a>` : `<a class="btn gold" style="flex:1" href="#/sim/${s.id}">${st === 'completed' ? t('replaySim') : t('startSim')} ${icon('arrowRight')}</a>`}</div>`;
  }
  const m = mission(nodeId); const tp = topic(m.topic); const st = missionState(m);
  const reasons = st === 'locked' ? lockReasons(m) : [];
  const g = gainsFor(m);
  return `<div class="panel-head">${close}
    <div class="row" style="gap:12px"><div class="type-ico">${icon(TYPE_ICON[m.type])}</div><div><div class="upper">${t('type_' + m.type)}${m.optional ? ' · ' + t('sideMission') : ''}</div><h2 style="margin:2px 0 0">${esc(L(m.title))}${missingLang(m.title) ? '<span class="lang-flag">EN</span>' : ''}</h2></div></div>
    <div class="row wrap" style="margin-top:12px;gap:6px"><span class="chip">${esc(L(tp.title))} · D${depthOf(tp)}</span><span class="chip status-flag ${st === 'completed' || st === 'current' || st === 'available' ? 'mint' : 'lock'}">${icon(st === 'locked' ? 'lock' : st === 'completed' ? 'check' : 'spark', 'sm')} ${t('state_' + st)}</span>${recommended(m) ? `<span class="chip gold">${icon('star', 'sm')} ${t('recommendedForYou')}</span>` : ''}</div></div>
    <div class="panel-body"><p>${esc(L(m.description))}</p>
      <h3>${st === 'completed' ? t('retakeGain') : t('youGain')}</h3>
      <div class="res-gain-box">${st === 'completed' ? RES.filter(r => retakeGains(m)[r]).map(r => resChip(r, retakeGains(m)[r], { lg: true })).join(' ') : gainChips(m, { lg: true })}${st === 'completed' ? '' : `<span class="chip gold xp-tag">${icon('bolt', 'sm')} +${xpFor(m)} XP</span>`}</div>
      ${RES.some(r => g[r] && S.p.res[r] + g[r] > cap()) && st !== 'completed' ? `<p class="tiny muted" style="margin-top:6px">${t('capWarn', { cap: cap() })}</p>` : ''}
      <div class="meta-grid"><div><span>${t('duration')}</span><b>${minutesOf(m)} min</b></div><div><span>${t('difficulty')}</span><b>${difficulty(tp.id)}</b></div></div>
      <h3>${t('learningObjectives')}</h3>${(m.objectives || []).map(o => `<div class="obj">${icon('target', 'sm')}<span>${esc(L(o))}</span></div>`).join('')}
      ${prereqs(m).length ? `<h3 style="margin-top:16px">${t('prerequisites')}</h3>${prereqs(m).map(p => `<div class="req ${done(p.id) ? 'ok' : ''}">${icon(done(p.id) ? 'check' : 'lock', 'sm')} ${esc(L(p.title))}</div>`).join('')}` : ''}
      ${reasons.length ? `<div class="lock-box" style="margin-top:14px"><b class="small">${icon('lock', 'sm')} ${t('lockedBecause')}</b><ul class="small muted" style="margin:6px 0 0;padding-left:1.2em">${reasons.map(r => `<li>${reasonText(r)}</li>`).join('')}</ul></div>` : ''}
    </div>
    <div class="panel-foot">${st === 'locked' ? `<button class="btn" disabled style="flex:1">${icon('lock')} ${t('locked')}</button>` : `<a class="btn ${st === 'completed' ? '' : 'primary'}" style="flex:1" href="#/mission/${m.id}">${st === 'completed' ? (canRetake(m) ? t('retakeShort') : t('review')) : t('startMission')} ${icon('arrowRight')}</a>`}</div>`;
}

function openPanel(host, nodeId) {
  host.querySelector('.panel')?.remove();
  const p = document.createElement('aside');
  p.className = 'panel'; p.setAttribute('aria-label', t('missionInfo'));
  p.innerHTML = panelHtml(nodeId);
  host.append(p);
  p.querySelector('[data-act="close"]').onclick = () => p.remove();
  p.querySelector('.panel-foot a, .panel-foot button')?.focus();
}

// ---------- mobile path ----------
function pathHtml(lay, filter) {
  return depths().map(d => {
    const un = depthUnlocked(d.depth);
    return `<div class="card ${un ? '' : 'flat'}" style="margin:22px 0 6px;padding:14px 16px;${un ? 'background:var(--box-bg);color:var(--box-fg);border:0;border-left:5px solid var(--box-facet)' : ''}">
        <div class="upper" style="${un ? 'color:var(--box-fg)' : ''}">${t('depth')} ${d.depth}${un ? '' : ' · ' + t('locked')}</div><b style="font-size:17px">${esc(L(d.title))}</b></div>` +
      topicsAt(d.depth).map(tp => {
        const p = topicProgress(tp);
        const nodes = lay.nodes.filter(n => n.topic.id === tp.id);
        const order = [...nodes.filter(n => n.kind !== 'sim'), ...nodes.filter(n => n.kind === 'sim')];
        return `<div class="path-topic"><div class="card" style="${un ? `border-color:${C.brand}66` : 'opacity:.7'}">
            <div class="type-ico" style="background:${un ? C.brand + '18' : 'var(--bg-2)'};color:${un ? C.brand : 'var(--text-2)'};border-color:${un ? C.brand + '33' : 'var(--line)'}">${icon(un ? tp.icon : 'lock')}</div>
            <div style="flex:1;min-width:0"><b>${esc(L(tp.title))}</b><div class="progress" style="height:4px;margin-top:6px"><i style="width:${p.pct}%;background:${C.brand}"></i></div></div>
            <span class="small muted">${p.got}/${p.total}</span></div></div>
          <div class="path-nodes">${order.map((n, k) => {
            const st = stateOf(n); const off = n.kind === 'sim' ? 0 : [0, 60, 80, 40, -40, -80, -60][k % 7];
            const title = n.kind === 'sim' ? L(n.s.title) : L(n.m.title);
            const g = n.kind === 'mission' ? gainsFor(n.m) : {};
            const dim = filter && filter !== 'all' && (n.kind === 'sim' || !g[filter] || st === 'completed');
            return `<button class="path-node ${n.kind === 'sim' ? 'sim' : ''} ${st} ${dim ? 'dimmed' : ''}" data-node="${esc(n.id)}" style="transform:translateX(${off}px)" aria-label="${esc(title)} – ${t('state_' + st)}">
              <svg viewBox="-50 -50 100 100">${n.kind === 'sim'
                ? `<rect x="-42" y="-42" width="84" height="84" rx="12" fill="${st === 'completed' ? C.ink : st === 'locked' ? C.locked : C.electric}" stroke="${st === 'locked' ? C.lockedStroke : C.ink}" stroke-width="3"/><g transform="translate(-18 -18) scale(1.5)" fill="none" stroke="${st === 'locked' ? C.lockedText : st === 'completed' ? C.electric : C.ink}" stroke-width="1.6">${iconPath(st === 'locked' ? 'lock' : 'controller')}</g>`
                : `<rect x="-38" y="-38" width="76" height="76" rx="12" fill="${st === 'completed' ? C.ink : st === 'current' ? C.electric : st === 'locked' ? C.locked : C.card}" stroke="${st === 'locked' ? C.lockedStroke : C.ink}" stroke-width="3" ${n.optional ? 'stroke-dasharray="6 4"' : ''}/><g transform="translate(-16 -16) scale(1.35)" fill="none" stroke="${st === 'current' || st === 'available' ? C.ink : st === 'locked' ? C.lockedText : C.electric}" stroke-width="1.8">${iconPath(st === 'locked' ? 'lock' : st === 'completed' ? 'check' : TYPE_ICON[n.m.type])}</g>`}</svg>
              <span>${esc(title)}${n.optional ? ` · <em>${t('side')}</em>` : ''}</span>
              ${n.kind === 'mission' && st !== 'completed' ? `<span class="row" style="gap:4px;justify-content:center">${RES.filter(r => g[r]).map(r => `<span class="res-chip ${r}" style="padding:1px 6px;font-size:11px">+${g[r]}</span>`).join('')}</span>` : ''}</button>`;
          }).join('')}</div>`;
      }).join('');
  }).join('');
}

// ---------- view ----------
export function render(el, { q }) {
  let filter = q.get('res') || 'all';
  const lay = layout();
  el.innerHTML = `<div class="graph-wrap" id="gw">
    <div class="graph-hud"><div class="card flat" style="padding:12px 14px"><div class="upper">${t('nav_journey')}</div><b>${esc(L(S.data.journey.title))}</b>
      <div class="small muted" style="margin:2px 0 10px">${t('targetHint')}</div>
      <div class="res-filter" role="group" aria-label="${t('targetHint')}"><button data-f="all" class="all">${t('allRes')}</button>${RES.map(r => `<button data-f="${r}" class="${r}">${icon(RES_ICON[r], 'sm')} ${t('m_' + r)}</button>`).join('')}</div></div></div>
    <div class="card flat legend" aria-label="${t('legend')}">
      <span><i style="background:var(--box-bg);border:2px solid var(--box-bg);border-radius:4px"></i>${t('state_completed')}</span><span><i style="background:var(--electric);border:2px solid var(--emerald);border-radius:4px"></i>${t('state_current')}</span>
      <span><i style="background:var(--card);border:2px solid var(--ink);border-radius:4px"></i>${t('state_available')}</span><span><i style="background:var(--bg-2);border:2px solid var(--line-2);border-radius:4px"></i>${t('state_locked')}</span>
      <span><i style="border:2px dashed var(--ink);border-radius:4px"></i>${t('sideMission')}</span><span><i style="background:var(--electric);border:2px solid var(--emerald);border-radius:9px"></i>${t('type_simulation')}</span>
      ${RES.map(r => `<span><i style="background:${resColor(r)}"></i>${t('m_' + r)}</span>`).join('')}
    </div>
    <svg class="graph" id="graph" role="application" aria-label="${t('graphAria')}">
      <g id="vp"><g>${lay.bands.map(b => bandSvg(b, lay.w)).join('')}</g><g>${lay.edges.filter(e => e.kind === 'bridge').map(edgeSvg).join('')}</g>
        ${lay.clusters.map(c => `<g class="cluster" data-cl="${c.topic.id}" style="${topicUnlocked(c.topic) ? '' : 'opacity:.6'}">${islandSvg(c)}</g>`).join('')}
        <g>${lay.edges.filter(e => e.kind !== 'bridge').map(edgeSvg).join('')}</g>
        ${lay.clusters.map(c => `<g style="${topicUnlocked(c.topic) ? '' : 'opacity:.6'}">${hubSvg(c)}</g>`).join('')}<g id="nodes"></g>
        <g class="far-labels" aria-hidden="true">${lay.clusters.map(farLabel).join('')}</g></g>
    </svg>
    <div class="graph-ctrl"><button class="icon-btn" data-z="in" aria-label="${t('zoomIn')}">${icon('plus')}</button><button class="icon-btn" data-z="out" aria-label="${t('zoomOut')}">${icon('minus')}</button><button class="icon-btn" data-z="fit" aria-label="${t('overview')}" title="${t('overview')}">${icon('fit')}</button><button class="icon-btn" data-z="me" aria-label="${t('focusCurrent')}" title="${t('focusCurrent')}">${icon('crosshair')}</button></div>
    <div class="minimap" aria-hidden="true"><svg viewBox="0 0 ${lay.w} ${lay.h}">${lay.bands.map(b => `<rect x="0" y="${b.y - DY / 2 + 30}" width="${lay.w}" height="${DY - 60}" rx="28" fill="${depthUnlocked(b.depth) ? C.bandOn : C.surface2}"/>`).join('')}${lay.clusters.map(c => `<rect x="${c.x - R - 30}" y="${c.y - R - 20}" width="${(R + 30) * 2}" height="${(R + 20) * 2}" rx="40" fill="${topicUnlocked(c.topic) ? c.topic.accent : C.lockedStroke}" opacity="${topicUnlocked(c.topic) ? .4 : .45}"/>`).join('')}<rect id="mm-vp" fill="none" stroke="${C.ink}" stroke-width="26" rx="24"/></svg></div>
    <div class="path"><div class="res-filter" style="margin-bottom:6px">${['all', ...RES].map(r => `<button data-f="${r}" class="${r}">${r === 'all' ? t('allRes') : icon(RES_ICON[r], 'sm') + ' ' + t('m_' + r)}</button>`).join('')}</div><div id="pathlist"></div></div>
  </div>`;

  const host = $('#gw', el), svg = $('#graph', el), vp = $('#vp', el), mm = $('#mm-vp', el);
  const drawNodes = () => {
    $('#nodes', el).innerHTML = lay.nodes.map(n => nodeSvg(n, filter)).join('');
    $('#pathlist', el).innerHTML = pathHtml(lay, filter);
    el.querySelectorAll('[data-f]').forEach(b => { b.classList.toggle('on', b.dataset.f === filter); b.setAttribute('aria-pressed', b.dataset.f === filter); });
    el.querySelectorAll('.path [data-node]').forEach(b => { b.onclick = () => openPanel(host, b.dataset.node); });
  };
  drawNodes();
  el.querySelectorAll('[data-f]').forEach(b => { b.onclick = () => { filter = b.dataset.f; drawNodes(); history.replaceState(null, '', filter === 'all' ? '#/journey' : `#/journey?res=${filter}`); }; });

  const view = { x: 0, y: 0, k: 1 };
  const apply = () => {
    vp.setAttribute('transform', `translate(${view.x} ${view.y}) scale(${view.k})`);
    // zoomed out: node labels fade, then only the module (topic) names stay, kept at a readable size
    svg.style.setProperty('--zs', (1 / view.k).toFixed(3));
    svg.classList.toggle('zoom-mid', view.k < .62);
    svg.classList.toggle('zoom-far', view.k < .42);
    const r = svg.getBoundingClientRect();
    mm.setAttribute('x', -view.x / view.k); mm.setAttribute('y', -view.y / view.k);
    mm.setAttribute('width', r.width / view.k); mm.setAttribute('height', r.height / view.k);
  };
  const centerOn = (x, y, k = view.k) => {
    const r = svg.getBoundingClientRect();
    view.k = k; view.x = r.width / 2 - x * k - (host.querySelector('.panel') ? 200 : 0); view.y = r.height / 2 - y * k; apply();
  };
  const fit = () => { const r = svg.getBoundingClientRect(); centerOn(lay.w / 2, lay.h / 2, Math.min(r.width / lay.w, r.height / lay.h) * 0.95); };
  const zoomFor = () => Math.min(1, svg.getBoundingClientRect().height / (R * 2 + 330));
  const focusCurrent = () => {
    const cur = lay.nodes.find(n => stateOf(n) === 'current') || lay.nodes.find(n => stateOf(n) === 'available');
    const c = cur ? lay.clusters.find(x => x.topic.id === cur.topic.id) : lay.clusters[0];
    // keep the whole island (with its labels) clear of the floating header card
    const r = svg.getBoundingClientRect(), hud = host.querySelector('.graph-hud');
    const top = hud && getComputedStyle(hud).display !== 'none' ? hud.getBoundingClientRect().bottom - r.top + 12 : 0;
    const k = Math.min(1, (r.height - top - 16) / (R * 2 + 250));
    view.k = k; view.x = r.width / 2 - c.x * k; view.y = top + (r.height - top) / 2 - (c.y + 10) * k; apply();
  };
  const zoom = (f, cx, cy) => {
    const r = svg.getBoundingClientRect();
    cx ??= r.width / 2; cy ??= r.height / 2;
    const k = Math.max(0.12, Math.min(2.2, view.k * f));
    view.x = cx - (cx - view.x) * (k / view.k); view.y = cy - (cy - view.y) * (k / view.k); view.k = k; apply();
  };

  let drag = null, moved = false;
  svg.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y }; moved = false; });
  svg.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!moved && Math.hypot(dx, dy) > 4) { moved = true; svg.classList.add('dragging'); svg.setPointerCapture(e.pointerId); }
    if (moved) { view.x = drag.vx + dx; view.y = drag.vy + dy; apply(); }
  });
  const end = () => { drag = null; svg.classList.remove('dragging'); };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  svg.addEventListener('wheel', e => { e.preventDefault(); const r = svg.getBoundingClientRect(); zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  svg.addEventListener('click', e => { if (moved) return; const n = e.target.closest('[data-node]'); if (n) openPanel(host, n.dataset.node); });
  svg.addEventListener('keydown', e => {
    const n = e.target.closest?.('[data-node]');
    if (n && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openPanel(host, n.dataset.node); }
    const step = 60;
    if (e.key === 'ArrowLeft') { view.x += step; apply(); } if (e.key === 'ArrowRight') { view.x -= step; apply(); }
    if (e.key === 'ArrowUp') { view.y += step; apply(); } if (e.key === 'ArrowDown') { view.y -= step; apply(); }
    if (e.key === '+' || e.key === '=') zoom(1.15); if (e.key === '-') zoom(1 / 1.15);
  });
  svg.addEventListener('focusin', e => {
    const n = e.target.closest?.('[data-node]'); if (!n) return;
    const nd = lay.nodes.find(x => x.id === n.dataset.node); if (!nd) return;
    const r = svg.getBoundingClientRect(); const sx = nd.x * view.k + view.x, sy = nd.y * view.k + view.y;
    if (sx < 60 || sy < 60 || sx > r.width - 60 || sy > r.height - 60) centerOn(nd.x, nd.y);
  });
  el.querySelectorAll('[data-z]').forEach(b => { b.onclick = () => ({ in: () => zoom(1.25), out: () => zoom(0.8), fit, me: focusCurrent })[b.dataset.z](); });
  $('.minimap', el).onclick = e => {
    const r = e.currentTarget.getBoundingClientRect();
    const s = Math.max(lay.w / r.width, lay.h / r.height);
    const ox = (r.width - lay.w / s) / 2, oy = (r.height - lay.h / s) / 2;
    centerOn((e.clientX - r.left - ox) * s, (e.clientY - r.top - oy) * s);
  };
  const onResize = () => apply();
  window.addEventListener('resize', onResize);
  requestAnimationFrame(() => {
    const unlocked = q.get('unlocked'), focus = q.get('node');
    if (unlocked) {
      const cls = lay.clusters.filter(c => c.depth === Number(unlocked) || c.topic.id === unlocked);
      fit();
      if (cls.length) setTimeout(() => {
        const cx = cls.reduce((a, c) => a + c.x, 0) / cls.length, cy = cls[0].y;
        centerOn(cx, cy, Math.min(svg.getBoundingClientRect().width / (cls.length * DX + 200), zoomFor()));
        cls.forEach(c => el.querySelector(`[data-cl="${c.topic.id}"]`)?.classList.add('cluster-new'));
        const d = depthInfo(cls[0].depth);
        toast(`${t('depthUnlocked')}: ${t('depth')} ${d.depth} · ${L(d.title)}`);
      }, 700);
    } else if (focus) {
      const nd = lay.nodes.find(n => n.id === focus);
      if (nd) { centerOn(nd.x, nd.y, 1); openPanel(host, focus); } else focusCurrent();
    } else if (filter !== 'all') { fit(); }
    else focusCurrent();
  });
  return () => window.removeEventListener('resize', onResize);
}
