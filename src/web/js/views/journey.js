import { S, L, topics, missionsOf, mission, topic, simOf, missionState, simState, topicUnlocked, topicProgress, prereqs,
  lockReasons, xpFor, minutesOf, done, recommended, focusTopic, settings, missingLang, depths, depthInfo, depthUnlocked, depthOf,
  topicsAt, gainsFor, simRequirements, RES, RES_ICON, resColor, cap, canRetake, retakeGains } from '../state.js';
import { t } from '../i18n.js';
import { icon, iconPath, TYPE_ICON } from '../icons.js';
import { esc, hexPoints, $, toast, gainChips, resBar, reasonText, reqTitle, resChip } from '../ui.js';

const DX = 820, DY = 760, MX = 300, MY = 330, R = 190;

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

function nodeSvg(node, filter) {
  const st = stateOf(node);
  const title = node.kind === 'sim' ? L(node.s.title) : L(node.m.title);
  const all = wrapWords(title, 20); const label = all.slice(0, 2);
  if (all.length > 2) label[1] = label[1].replace(/.{0,2}$/, '…');
  const cos = Math.cos(node.a), sin = Math.sin(node.a);
  const rr = node.kind === 'sim' ? 0 : 44;
  let lx = node.x + cos * rr, ly = node.y + sin * rr + (sin > 0.3 ? 16 : sin < -0.3 ? -8 - (label.length - 1) * 17 : 5);
  if (node.kind === 'sim') { lx = node.x; ly = node.y + 70; }
  const anchor = node.kind === 'sim' ? 'middle' : cos > 0.35 ? 'start' : cos < -0.35 ? 'end' : 'middle';
  const cls = st === 'locked' ? 'dim' : st === 'completed' ? 'done' : '';
  const bw = Math.max(...label.map(l => l.length)) * 7.3 + 22, bh = label.length * 17 + 9;
  const bx = anchor === 'start' ? lx - 11 : anchor === 'end' ? lx - bw + 11 : lx - bw / 2;
  const text = `<rect class="node-label-bg ${cls}" x="${bx.toFixed(1)}" y="${(ly - 15).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh}" rx="${Math.min(12, bh / 2)}"/>
    <text class="node-label ${cls}" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}">${label.map((l, i) => `<tspan x="${lx.toFixed(1)}" dy="${i ? 17 : 0}">${esc(l)}</tspan>`).join('')}</text>`;
  const gains = node.kind === 'mission' ? gainsFor(node.m) : {};
  const dim = filter && filter !== 'all' && (node.kind === 'sim' || !gains[filter] || st === 'completed');
  let body;
  if (node.kind === 'sim') {
    const fill = st === 'completed' ? '#1F7A5A' : st === 'current' || st === 'available' ? '#F5C76B' : '#134A3B';
    const ic = st === 'locked' ? '#B5D3C6' : st === 'completed' ? '#F5C76B' : '#0E3A2F';
    body = `${st === 'current' || st === 'available' ? `<rect class="pulse" x="${node.x - 50}" y="${node.y - 50}" width="100" height="100" rx="30" fill="none" stroke="#F5C76B" stroke-width="3"/>` : ''}
      <g class="n-body"><rect class="n-ring" x="${node.x - 42}" y="${node.y - 42}" width="84" height="84" rx="26" fill="${fill}" stroke="${st === 'locked' ? '#2E5A4B' : '#FFE2A3'}" stroke-width="3"/>
      <g transform="translate(${node.x - 18} ${node.y - 18}) scale(1.5)" fill="none" stroke="${ic}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${iconPath(st === 'locked' ? 'lock' : 'controller')}</g>
      ${st === 'completed' ? `<circle cx="${node.x + 38}" cy="${node.y - 38}" r="12" fill="#F5C76B"/><path d="M${node.x + 32} ${node.y - 38}l4 4 7-8" stroke="#0E3A2F" stroke-width="2.6" fill="none" stroke-linecap="round"/>` : ''}</g>`;
  } else {
    const m = node.m;
    const fill = st === 'completed' ? '#2C9A73' : st === 'current' ? '#78FAAE' : st === 'available' ? '#FFF6E5' : '#134A3B';
    const stroke = st === 'completed' ? '#78FAAE' : st === 'locked' ? '#2E5A4B' : st === 'available' ? '#78FAAE' : '#FFF6E5';
    const ic = st === 'current' || st === 'available' ? '#0E3A2F' : st === 'locked' ? '#86AA9B' : '#F7F8F2';
    const r = node.optional ? 22 : 27; const s = node.optional ? 0.85 : 1;
    const pips = st === 'completed' ? '' : RES.filter(k => gains[k]).map((k, i, arr) => `<circle cx="${node.x + (i - (arr.length - 1) / 2) * 9}" cy="${node.y + r + 8}" r="3.4" fill="${resColor(k)}"/>`).join('');
    const bubble = filter && filter !== 'all' && gains[filter] && st !== 'completed'
      ? `<g transform="translate(${node.x + r * .75} ${node.y - r * .9})"><rect x="-4" y="-11" width="${String(gains[filter]).length * 8 + 22}" height="22" rx="11" fill="${resColor(filter)}"/><text x="7" y="5" font-size="13" font-weight="800" fill="#0E3A2F">+${gains[filter]}</text></g>` : '';
    body = `${st === 'current' ? `<circle class="pulse" cx="${node.x}" cy="${node.y}" r="${r + 7}" fill="none" stroke="#78FAAE" stroke-width="3"/>` : ''}
      <g class="n-body"><circle cx="${node.x}" cy="${node.y + 3}" r="${r}" fill="rgba(2,22,16,.35)"/><circle class="n-ring" cx="${node.x}" cy="${node.y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="2.6" ${node.optional ? 'stroke-dasharray="5 4"' : ''}/>
      <g transform="translate(${node.x - 10 * s} ${node.y - 10 * s}) scale(${0.84 * s})" fill="none" stroke="${ic}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${iconPath(st === 'locked' ? 'lock' : st === 'completed' ? 'check' : TYPE_ICON[m.type])}</g>
      ${recommended(m) && st !== 'completed' ? `<circle cx="${node.x - r * .75}" cy="${node.y - r * .75}" r="8" fill="#F5C76B"/><path d="M${node.x - r * .75} ${node.y - r * .75 - 4.5}l1.3 2.7 3 .4-2.2 2 .5 3-2.6-1.4-2.6 1.4.5-3-2.2-2 3-.4z" fill="#0E3A2F"/>` : ''}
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

function islandSvg(cl, idx) {
  const tp = cl.topic; const p = topicProgress(tp); const un = topicUnlocked(tp);
  const r = 64, circ = 2 * Math.PI * (r + 7);
  const lines = wrapWords(L(tp.title), 17).slice(0, 3);
  const y0 = cl.y + 4 - (lines.length - 1) * 7;
  return `<g class="hub" data-topic="${tp.id}">
    <path d="${blob(cl.x, cl.y + 18, R + 120, idx)}" fill="#0A2C23" opacity=".35"/>
    <path d="${blob(cl.x, cl.y + 6, R + 108, idx)}" fill="${tp.accent}" opacity="${un ? .16 : .06}"/>
    <path d="${blob(cl.x, cl.y, R + 96, idx + 1)}" fill="${un ? '#1F7A5A' : '#134A3B'}" opacity=".55"/>
    ${un ? [0, 1, 2, 3].map(k => { const a = idx + k * 1.7; const x = cl.x + (R + 64) * Math.cos(a), y = cl.y + (R + 50) * Math.sin(a); return `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)})"><rect x="-2" y="0" width="4" height="12" fill="#7a5a3a"/><circle cy="-4" r="11" fill="#4DC495"/><circle cx="-4" cy="-8" r="5" fill="#78FAAE" opacity=".5"/></g>`; }).join('') : ''}
  </g>`;
}
function hubSvg(cl) {
  const tp = cl.topic; const p = topicProgress(tp); const un = topicUnlocked(tp);
  const r = 64, circ = 2 * Math.PI * (r + 7);
  const lines = wrapWords(L(tp.title), 17).slice(0, 3);
  const y0 = cl.y + 4 - (lines.length - 1) * 7;
  return `<g class="hub">
    <circle cx="${cl.x}" cy="${cl.y}" r="${r + 7}" fill="none" stroke="rgba(4,26,20,.4)" stroke-width="5"/>
    <circle cx="${cl.x}" cy="${cl.y}" r="${r + 7}" fill="none" stroke="${tp.accent}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(circ * p.pct / 100).toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 ${cl.x} ${cl.y})"/>
    <circle cx="${cl.x}" cy="${cl.y}" r="${r}" fill="${un ? '#0E3A2F' : '#0C3328'}" stroke="${un ? tp.accent : '#2E5A4B'}" stroke-opacity=".8" stroke-width="2"/>
    <g transform="translate(${cl.x - 11} ${cl.y - 44 - (lines.length - 1) * 7}) scale(.92)" fill="none" stroke="${un ? tp.accent : '#86AA9B'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${iconPath(un ? tp.icon : 'lock')}</g>
    <text class="hub-title" x="${cl.x}" y="${y0}" text-anchor="middle" font-size="13.5" font-weight="700" fill="${un ? '#F7F8F2' : '#B5D3C6'}">${lines.map((l, i) => `<tspan x="${cl.x}" dy="${i ? 15 : 0}">${esc(l)}</tspan>`).join('')}</text>
    ${un ? `<text x="${cl.x}" y="${cl.y + 46}" text-anchor="middle" font-size="11" fill="#B5D3C6">${p.got}/${p.total}</text>` : ''}
    ${focusTopic(tp) ? `<g transform="translate(${cl.x + 40} ${cl.y - 70})"><rect width="58" height="20" rx="10" fill="#F5C76B"/><text x="29" y="14" text-anchor="middle" font-size="10.5" font-weight="800" fill="#0E3A2F">${t('focus')}</text></g>` : ''}
  </g>`;
}

function bandSvg(b, w) {
  const un = depthUnlocked(b.depth);
  const top = b.y - DY / 2 + 20;
  return `<g class="depth-band"><rect x="-400" y="${top}" width="${w + 800}" height="${DY - 40}" rx="60" fill="${un ? 'rgba(120,250,174,.035)' : 'rgba(4,26,20,.35)'}" stroke="rgba(181,211,198,.08)"/>
    <g transform="translate(40 ${top + 50})"><rect x="0" y="-24" width="${330}" height="64" rx="20" fill="${un ? '#78FAAE' : '#134A3B'}" stroke="${un ? 'none' : '#2E5A4B'}"/>
    <text x="20" y="-2" font-size="12" fill="${un ? '#0E3A2F' : '#B5D3C6'}">${t('depth').toUpperCase()} ${b.depth}${un ? '' : ' · ' + t('locked').toUpperCase()}</text>
    <text class="band-title" x="20" y="22" font-size="18" font-weight="700" letter-spacing="-.2" fill="${un ? '#0E3A2F' : '#F7F8F2'}">${esc(L(b.info.title))}</text>
    <text x="312" y="22" text-anchor="end" font-size="11.5" letter-spacing="0" fill="${un ? '#0E3A2F' : '#B5D3C6'}">${t('capShort')} ${b.info.cap}% · ×${b.info.multiplier}</text></g></g>`;
}

// ---------- panel ----------
export function panelHtml(nodeId) {
  const close = `<button class="icon-btn close" data-act="close" aria-label="${t('close')}">${icon('x')}</button>`;
  if (nodeId.startsWith('sim:')) {
    const s = S.data.simulations[nodeId.slice(4)]; const tp = topic(s.topic); const st = simState(tp);
    const reasons = st === 'locked' ? lockReasons({ t: tp }) : [];
    const reqs = simRequirements(s);
    return `<div class="panel-head">${close}
      <div class="row" style="gap:12px"><div class="type-ico" style="background:var(--gold);color:#0E3A2F">${icon('controller')}</div><div><div class="upper gold">${t('type_simulation')} · ${t('depth')} ${depthOf(tp)}</div><h2 style="margin:2px 0 0">${esc(L(s.title))}</h2></div></div>
      <div class="row wrap" style="margin-top:12px;gap:6px"><span class="chip">${esc(L(tp.title))}</span><span class="chip ${st === 'completed' ? 'mint' : st === 'locked' ? 'lock' : 'gold'}">${icon(st === 'locked' ? 'lock' : st === 'completed' ? 'check' : 'spark', 'sm')} ${t('state_' + st)}</span></div></div>
      <div class="panel-body"><p>${esc(L(s.briefing))}</p>
        <div class="meta-grid"><div><span>${t('duration')}</span><b>${s.minutes} min</b></div><div><span>${t('reward')}</span><b class="gold">+${settings().xp.simulation} XP</b></div></div>
        <h3>${reqTitle(s)}</h3>
        ${reqs.map(x => x.kind === 'res'
          ? `<div style="margin:10px 0 4px" class="row small"><span style="color:${resColor(x.r)}">${icon(RES_ICON[x.r], 'sm')} ${t('m_' + x.r)}</span><b style="margin-left:auto">${x.have}% / ${x.need}%</b></div>${resBar(x.r, x.have, { req: x.need, showCap: false })}`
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
    <div class="row wrap" style="margin-top:12px;gap:6px"><span class="chip">${esc(L(tp.title))} · D${depthOf(tp)}</span><span class="chip ${st === 'completed' || st === 'current' || st === 'available' ? 'mint' : 'lock'}">${icon(st === 'locked' ? 'lock' : st === 'completed' ? 'check' : 'spark', 'sm')} ${t('state_' + st)}</span>${recommended(m) ? `<span class="chip gold">${icon('star', 'sm')} ${t('recommendedForYou')}</span>` : ''}</div></div>
    <div class="panel-body"><p>${esc(L(m.description))}</p>
      <h3>${st === 'completed' ? t('retakeGain') : t('youGain')}</h3>
      <div class="row wrap" style="gap:8px">${st === 'completed' ? (canRetake(m) ? RES.filter(r => retakeGains(m)[r]).map(r => resChip(r, retakeGains(m)[r])).join(' ') : `<span class="small muted">${t('retakeTomorrow')}</span>`) : gainChips(m)}<span class="res-chip" style="background:rgba(255,255,255,.06);color:var(--gold)">${icon('bolt')} +${xpFor(m)} XP</span></div>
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
    return `<div class="card ${un ? '' : 'flat'}" style="margin:22px 0 6px;padding:14px 16px;${un ? 'background:var(--mint);color:#0E3A2F;border:0' : ''}">
        <div class="upper" style="${un ? 'color:#0E3A2F' : ''}">${t('depth')} ${d.depth} · ${t('capShort')} ${d.cap}%${un ? '' : ' · ' + t('locked')}</div><b style="font-size:17px">${esc(L(d.title))}</b></div>` +
      topicsAt(d.depth).map(tp => {
        const p = topicProgress(tp);
        const nodes = lay.nodes.filter(n => n.topic.id === tp.id);
        const order = [...nodes.filter(n => n.kind !== 'sim'), ...nodes.filter(n => n.kind === 'sim')];
        return `<div class="path-topic"><div class="card" style="${un ? `border-color:${tp.accent}66` : 'opacity:.7'}">
            <div class="type-ico" style="background:${un ? tp.accent + '33' : 'var(--bg-2)'};color:${un ? tp.accent : 'var(--text-2)'}">${icon(un ? tp.icon : 'lock')}</div>
            <div style="flex:1;min-width:0"><b>${esc(L(tp.title))}</b><div class="progress" style="height:4px;margin-top:6px"><i style="width:${p.pct}%;background:${tp.accent}"></i></div></div>
            <span class="small muted">${p.got}/${p.total}</span></div></div>
          <div class="path-nodes">${order.map((n, k) => {
            const st = stateOf(n); const off = n.kind === 'sim' ? 0 : [0, 60, 80, 40, -40, -80, -60][k % 7];
            const title = n.kind === 'sim' ? L(n.s.title) : L(n.m.title);
            const g = n.kind === 'mission' ? gainsFor(n.m) : {};
            const dim = filter && filter !== 'all' && (n.kind === 'sim' || !g[filter] || st === 'completed');
            return `<button class="path-node ${n.kind === 'sim' ? 'sim' : ''} ${st} ${dim ? 'dimmed' : ''}" data-node="${esc(n.id)}" style="transform:translateX(${off}px)" aria-label="${esc(title)} – ${t('state_' + st)}">
              <svg viewBox="-50 -50 100 100">${n.kind === 'sim'
                ? `<rect x="-44" y="-44" width="88" height="88" rx="26" fill="${st === 'completed' ? '#1F7A5A' : st === 'locked' ? '#134A3B' : '#F5C76B'}" stroke="${st === 'locked' ? '#2E5A4B' : '#FFE2A3'}" stroke-width="3"/><g transform="translate(-18 -18) scale(1.5)" fill="none" stroke="${st === 'locked' ? '#B5D3C6' : st === 'completed' ? '#F5C76B' : '#0E3A2F'}" stroke-width="1.6">${iconPath(st === 'locked' ? 'lock' : 'controller')}</g>`
                : `<circle r="40" fill="${st === 'completed' ? '#2C9A73' : st === 'current' ? '#78FAAE' : st === 'locked' ? '#134A3B' : '#FFF6E5'}" stroke="${st === 'locked' ? '#2E5A4B' : '#78FAAE'}" stroke-width="3" ${n.optional ? 'stroke-dasharray="6 4"' : ''}/><g transform="translate(-16 -16) scale(1.35)" fill="none" stroke="${st === 'current' || st === 'available' ? '#0E3A2F' : st === 'locked' ? '#86AA9B' : '#F7F8F2'}" stroke-width="1.8">${iconPath(st === 'locked' ? 'lock' : st === 'completed' ? 'check' : TYPE_ICON[n.m.type])}</g>`}</svg>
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
      <span><i style="background:#2C9A73;border:2px solid #78FAAE"></i>${t('state_completed')}</span><span><i style="background:#78FAAE"></i>${t('state_current')}</span>
      <span><i style="background:#FFF6E5;border:2px solid #78FAAE"></i>${t('state_available')}</span><span><i style="background:#134A3B;border:2px solid #2E5A4B"></i>${t('state_locked')}</span>
      <span><i style="border:2px dashed #78FAAE"></i>${t('sideMission')}</span><span><i style="background:#F5C76B;border-radius:4px"></i>${t('type_simulation')}</span>
      ${RES.map(r => `<span><i style="background:${resColor(r)}"></i>${t('m_' + r)}</span>`).join('')}
    </div>
    <svg class="graph" id="graph" role="application" aria-label="${t('graphAria')}">
      <g id="vp"><g>${lay.bands.map(b => bandSvg(b, lay.w)).join('')}</g><g>${lay.edges.filter(e => e.kind === 'bridge').map(edgeSvg).join('')}</g>
        ${lay.clusters.map((c, i) => `<g class="cluster" data-cl="${c.topic.id}" style="${topicUnlocked(c.topic) ? '' : 'opacity:.6'}">${islandSvg(c, i)}</g>`).join('')}
        <g>${lay.edges.filter(e => e.kind !== 'bridge').map(edgeSvg).join('')}</g>
        ${lay.clusters.map(c => `<g style="${topicUnlocked(c.topic) ? '' : 'opacity:.6'}">${hubSvg(c)}</g>`).join('')}<g id="nodes"></g></g>
    </svg>
    <div class="graph-ctrl"><button class="icon-btn" data-z="in" aria-label="${t('zoomIn')}">${icon('plus')}</button><button class="icon-btn" data-z="out" aria-label="${t('zoomOut')}">${icon('minus')}</button><button class="icon-btn" data-z="fit" aria-label="${t('overview')}" title="${t('overview')}">${icon('fit')}</button><button class="icon-btn" data-z="me" aria-label="${t('focusCurrent')}" title="${t('focusCurrent')}">${icon('crosshair')}</button></div>
    <div class="minimap" aria-hidden="true"><svg viewBox="0 0 ${lay.w} ${lay.h}">${lay.bands.map(b => `<rect x="0" y="${b.y - DY / 2 + 30}" width="${lay.w}" height="${DY - 60}" rx="60" fill="${depthUnlocked(b.depth) ? 'rgba(120,250,174,.08)' : 'rgba(4,26,20,.4)'}"/>`).join('')}${lay.clusters.map(c => `<circle cx="${c.x}" cy="${c.y}" r="${R + 40}" fill="${topicUnlocked(c.topic) ? c.topic.accent : '#2E5A4B'}" opacity="${topicUnlocked(c.topic) ? .45 : .5}"/>`).join('')}<rect id="mm-vp" fill="none" stroke="#78FAAE" stroke-width="22" rx="30"/></svg></div>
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
    centerOn(c.x, c.y + 30, zoomFor());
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
