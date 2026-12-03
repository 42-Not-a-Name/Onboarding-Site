import { icon } from './icons.js';
import { S, L, levelProgress, rankOf, mission, topic, RES, RES_ICON, resColor, cap, gainsFor, recovering, retakeGains } from './state.js';
import { t } from './i18n.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Tiny, safe markdown: ## headings, - lists, > quotes, **bold**, *italic*. Input is escaped first. */
export function md(src) {
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<em>$1</em>');
  const out = []; let list = false;
  for (const raw of String(src || '').split('\n')) {
    const line = raw.trimEnd();
    if (/^\s*-\s+/.test(line)) { if (!list) { out.push('<ul>'); list = true; } out.push(`<li>${inline(line.replace(/^\s*-\s+/, ''))}</li>`); continue; }
    if (list) { out.push('</ul>'); list = false; }
    if (!line.trim()) continue;
    if (line.startsWith('## ')) out.push(`<h2>${inline(line.slice(3))}</h2>`);
    else if (line.startsWith('# ')) out.push(`<h2>${inline(line.slice(2))}</h2>`);
    else if (line.startsWith('> ')) out.push(`<blockquote>${inline(line.slice(2))}</blockquote>`);
    else out.push(`<p>${inline(line)}</p>`);
  }
  if (list) out.push('</ul>');
  return out.join('');
}

export function toast(msg, ms = 2600) {
  let wrap = $('.toast-wrap');
  if (!wrap) { wrap = document.createElement('div'); wrap.className = 'toast-wrap'; wrap.setAttribute('role', 'status'); document.body.append(wrap); }
  const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg; wrap.append(el);
  setTimeout(() => el.remove(), ms);
}

export function modal(html, { wide = false, onClose, static: still = false } = {}) {
  const ov = document.createElement('div');
  const opener = document.activeElement;
  ov.className = still ? 'overlay overlay--static' : 'overlay';
  ov.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
  const close = () => {
    if (!ov.isConnected) return;
    ov.remove();
    document.removeEventListener('keydown', onKey);
    if (still && opener?.isConnected) opener.focus({ preventScroll: true });
    onClose?.();
    document.dispatchEvent(new Event('lq:overlay-closed'));
  };
  const onKey = e => {
    if (e.key === 'Escape') close();
    if (!still || e.key !== 'Tab') return;
    const controls = $$('a[href], button:not([disabled]), input:not([disabled]), [tabindex="0"]', ov)
      .filter(el => el.getClientRects().length);
    if (!controls.length) return;
    const first = controls[0], last = controls.at(-1);
    if (!ov.contains(document.activeElement) || document.activeElement === (e.shiftKey ? first : last)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  };
  ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', onKey);
  document.body.append(ov);
  setTimeout(() => ov.querySelector('button, input, textarea, [tabindex]')?.focus(), 30);
  return { el: ov, close };
}

// ---------- SVG building blocks ----------
export function hexPoints(cx, cy, r, flat = false) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 180 * (60 * i + (flat ? 0 : 30));
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
}
export function hexBadge(state = 'gold', inner = '') {
  const fill = state === 'gold' ? '#FEF5DC' : state === 'mint' ? '#E2FCEB' : '#EEF2F0';
  const stroke = state === 'gold' ? '#D4930A' : state === 'mint' ? '#0E3A2F' : '#CBD4D0';
  const dot = state === 'mint' ? '<rect x="74" y="14" width="10" height="10" rx="3" fill="#78FAAE"/>' : state === 'gold' ? '<rect x="74" y="14" width="10" height="10" rx="3" fill="#F5C76B"/>' : '';
  return `<svg class="hexbg" viewBox="0 0 100 100"><rect x="6" y="6" width="88" height="88" rx="14" fill="${fill}" stroke="${stroke}" stroke-width="2.8"/>${dot}${inner}</svg>`;
}
export function ring(pct, size = 30, stroke = 3.5, color = '#0E3A2F') {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#DCE3E0" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${(c * pct / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>`;
}
/** Friendly round avatar generated from a name (no photos). */
export function avatar(name = '?', size = 40) {
  let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const bgs = ['#FFD2C7', '#FCE1A6', '#CBE9FF', '#B9F7D4', '#E1D2FF', '#FFE0A3'];
  const c = bgs[h % bgs.length];
  const initials = name.split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase() || '?';
  return `<svg class="avatar" width="${size}" height="${size}" viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="${c}"/><circle cx="20" cy="20" r="19" fill="none" stroke="#0E3A2F" stroke-opacity=".18" stroke-width="1.5"/><text x="20" y="25" text-anchor="middle" font-size="14" font-weight="800" fill="#0E3A2F" font-family="Inter, sans-serif">${esc(initials)}</text></svg>`;
}
/** "Sprout", the friendly AI mentor character. */
export function mentorAvatar(size = 44, { bob = false } = {}) {
  return `<svg class="avatar-ai" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><g class="${bob ? 'mentor-bob' : ''}">
    <path d="M32 13c-3-6-9-8-13-6 2 5 7 8 13 7z" fill="#4DC495"/><path d="M32 13c2-6 8-9 13-7-2 5-7 8-13 8z" fill="#78FAAE"/><path d="M32 14v6" stroke="#4DC495" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="32" cy="38" r="22" fill="#78FAAE"/><circle cx="32" cy="38" r="22" fill="url(#mg${size})"/>
    <defs><radialGradient id="mg${size}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#1C6B51" stop-opacity=".25"/></radialGradient></defs>
    <ellipse cx="24" cy="36" rx="3.2" ry="4" fill="#0E3A2F"/><ellipse cx="40" cy="36" rx="3.2" ry="4" fill="#0E3A2F"/><circle cx="25" cy="34.6" r="1.1" fill="#fff"/><circle cx="41" cy="34.6" r="1.1" fill="#fff"/>
    <circle cx="19" cy="43" r="3" fill="#FF9A85" opacity=".55"/><circle cx="45" cy="43" r="3" fill="#FF9A85" opacity=".55"/>
    <path d="M26 45c3.5 3.4 8.5 3.4 12 0" stroke="#0E3A2F" stroke-width="2.4" fill="none" stroke-linecap="round"/></g></svg>`;
}
export function brandMark(size = 34) {
  return `<svg class="brand-mark" width="${size}" height="${size}" viewBox="0 0 40 40"><rect x="2" y="2" width="36" height="36" rx="8" fill="#0E3A2F"/><path d="M13 11v17h12" stroke="#78FAAE" stroke-width="3.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M25 11l6 6h-6z" fill="#78FAAE"/></svg>`;
}
/** Illustrated journey landscape: hills, a winding road, flags and a little car. */
export function landscape(cls = 'illus') {
  return `<svg class="${cls}" viewBox="0 0 420 200" aria-hidden="true">
    <circle cx="340" cy="52" r="26" fill="#F5C76B" opacity=".85"/><circle cx="340" cy="52" r="40" fill="#F5C76B" opacity=".12"/>
    <path d="M0 150 Q70 95 150 128 T300 110 T420 96 V200 H0z" fill="#1F7A5A" opacity=".55"/>
    <path d="M0 170 Q90 130 190 158 T420 140 V200 H0z" fill="#2C9A73" opacity=".7"/>
    <path d="M40 200 C120 170 110 150 190 148 S300 140 330 112 S380 92 400 90" stroke="#F7F8F2" stroke-opacity=".75" stroke-width="10" fill="none" stroke-linecap="round"/>
    <path d="M40 200 C120 170 110 150 190 148 S300 140 330 112 S380 92 400 90" stroke="#0E3A2F" stroke-width="1.5" stroke-dasharray="6 7" fill="none"/>
    ${[[120, 166], [262, 136], [372, 98]].map(([x, y], i) => `<g transform="translate(${x} ${y})"><path d="M0 0V-26" stroke="#F7F8F2" stroke-width="2"/><path d="M0 -26h15l-4 5 4 5H0z" fill="${['#FF9A85', '#F5C76B', '#78FAAE'][i]}"/></g>`).join('')}
    <g transform="translate(196 140) rotate(-6)"><rect x="-17" y="-9" width="34" height="11" rx="5" fill="#78FAAE"/><path d="M-10 -9 L-5 -16 H7 L12 -9z" fill="#B9F5CF"/><circle cx="-9" cy="3" r="4" fill="#0E3A2F"/><circle cx="9" cy="3" r="4" fill="#0E3A2F"/></g>
    ${[[60, 150], [84, 158], [300, 124], [318, 130]].map(([x, y]) => `<g transform="translate(${x} ${y})"><rect x="-1.5" y="0" width="3" height="10" fill="#7a5a3a"/><circle cy="-4" r="9" fill="#4DC495"/></g>`).join('')}
  </svg>`;
}
export function resChip(r, v, { label = true, lg = false } = {}) {
  return `<span class="res-chip ${r} ${v < 0 ? 'neg' : ''} ${lg ? 'lg' : ''}">${icon(RES_ICON[r])}<b class="res-num">${v > 0 ? '+' : ''}${v}</b>${label ? `<span class="res-lbl">${t('m_' + r)}</span>` : ''}</span>`;
}
export function gainChips(m, opts) {
  const g = gainsFor(m);
  return RES.filter(r => g[r]).map(r => resChip(r, g[r], opts)).join(' ');
}
/** A resource bar whose right edge is the current cap (with optional simulation requirement marker). */
export function resBar(r, value, { req = null } = {}) {
  const max = Math.max(cap(), value, req || 0, 1);
  const pct = Math.min(100, (value / max) * 100);
  const reqPct = req ? Math.min(100, (req / max) * 100) : null;
  return `<div class="res-bar ${r}" role="meter" aria-valuenow="${value}" aria-valuemin="0" aria-valuemax="${max}" aria-label="${t('m_' + r)}"><i style="width:${pct.toFixed(1)}%;background:${resColor(r)}"></i>
    ${reqPct != null ? `<span class="req" style="left:${reqPct.toFixed(1)}%" title="${t('required')} ${req}"></span>` : ''}</div>`;
}

// ---------- XP reward overlay ----------
export function rewardOverlay(r, { title, subtitle, onContinue, onMap, continueLabel } = {}) {
  const lp = levelProgress();
  const parts = Array.from({ length: 18 }, (_, i) => `<i style="--r:${i * 20}deg;animation-delay:${(i % 3) * 60}ms;${i % 2 ? 'background:#F5C76B' : ''}"></i>`).join('');
  const affected = RES.filter(k => r.res?.[k]);
  const resCards = affected.length ? `<div class="res-reward-box">
      <div class="upper">${r.penalty ? t('resourceChanges') : t('resourceRewards')}</div>
      <div class="res-reward-grid">${affected.map((k, idx) => {
        const d = r.res[k];
        const after = d.after ?? S.p.res[k];
        const before = d.before ?? Math.max(0, after - (d.applied ?? 0));
        const shownDelta = d.applied !== 0 ? d.applied : d.gain;
        const neg = shownDelta < 0;
        const limit = Math.max(cap(), after, before, 1);
        const wBefore = Math.min(100, (before / limit) * 100);
        const wAfter = Math.min(100, (after / limit) * 100);
        return `<div class="res-reward-card ${k} ${neg ? 'neg' : ''}" style="--delay:${idx * 100}ms">
          <div class="res-reward-head"><span class="res-reward-name">${icon(RES_ICON[k], 'sm')} ${t('m_' + k)}</span><span class="res-reward-delta">${shownDelta > 0 ? '+' : ''}${shownDelta}</span></div>
          <div class="res-reward-bar"><i style="width:${wBefore.toFixed(1)}%" data-rw="${wAfter.toFixed(1)}"></i></div>
          <div class="res-reward-meta"><span>${before} → <b data-rcount="${after}" data-rfrom="${before}">${before}</b></span><span>${d.capped && d.applied < d.gain ? t('capped') : `${after} / ${limit}`}</span></div>
        </div>`;
      }).join('')}</div>
      ${r.penalty ? `<p class="small" style="color:var(--red);margin-top:8px;text-align:center">${t('penaltyNote')}</p>` : ''}
    </div>` : '';
  const capLine = r.capGrew ? `<div class="unlock-line cap-up">${icon('trend')}<div><div class="tiny" style="font-weight:800;color:var(--emerald)">${t('capGrew', { before: r.capGrew.before, after: r.capGrew.after })}</div><div class="tiny" style="color:var(--text-2)">${t('capGrewSub')}</div></div></div>` : '';
  const bonusLines = `${r.quickBonus ? `<div class="unlock-line" style="border-color:rgba(10,114,181,.35)"><span style="font-size:22px">⚡</span><div><div class="tiny" style="color:var(--pro)">${t('quickLearner')}</div><b>+${r.quickBonus} XP · ${t('quickLearnerSub')}</b></div></div>` : ''}${r.streak ? `<div class="unlock-line" style="border-color:rgba(199,66,48,.35)"><span style="font-size:22px">🔥</span><div><div class="tiny" style="color:var(--rep)">${t('streakDay', { n: r.streak.count })}</div><b>${r.streak.milestone ? t('streakMilestone', { n: r.streak.count, xp: r.streak.milestone.xp }) : t('dailyBonus', { xp: r.streak.daily })}</b></div></div>` : ''}`;
  const depthLine = r.newDepth ? `<div class="unlock-line" style="border-color:var(--emerald)">${icon('layers')}<div><div class="tiny mint">${t('depthUnlocked')}</div><b>${t('depth')} ${r.newDepth.depth} · ${esc(L(r.newDepth.title))}</b><div class="tiny muted">${t('newCap', { cap: r.newDepth.cap })}</div></div></div>` : '';
  const nextLine = r.next
    ? (r.next.kind === 'mission'
      ? `<div class="unlock-line">${icon('arrowRight')}<div><div class="tiny muted">${t('nextUp')}</div><b>${esc(L(r.next.m.title))}</b></div></div>`
      : `<div class="unlock-line">${icon('controller')}<div><div class="tiny muted">${t('simUnlocked')}</div><b>${esc(L(r.next.s.title))}</b></div></div>`)
    : '';
  const topicLines = r.newlyUnlocked.map(tp => `<div class="unlock-line" style="border-color:var(--emerald)">${icon('map')}<div><div class="tiny mint">${t('newTopic')}</div><b>${esc(L(tp.title))}</b></div></div>`).join('');
  const achLines = r.achievements.map(a => `<div class="unlock-line" style="border-color:rgba(158,99,0,.4)"><div class="badge" style="width:40px;height:40px">${hexBadge('gold')}${icon(a.icon)}</div><div><div class="tiny gold">${t('achievementUnlocked')}</div><b>${esc(L(a.title))}</b></div></div>`).join('');
  const m = modal(`
    <div class="modal-body reward" aria-live="polite">
      <div class="burst">${r.xp || affected.length ? parts : ''}</div>
      ${r.penalty ? `<div style="margin:6px auto 10px;width:96px">${mentorAvatar(96, { bob: true })}</div>` : `<svg class="reward-hex" viewBox="0 0 120 120"><rect x="10" y="10" width="100" height="100" rx="16" fill="#0E3A2F" stroke="#78FAAE" stroke-width="4"/><path d="M38 61l15 15 30-32" stroke="#78FAAE" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`}
      <h2>${esc(title || t('missionComplete'))}</h2>
      ${subtitle ? `<p class="muted small" style="margin-bottom:4px">${esc(subtitle)}</p>` : ''}
      ${resCards}
      ${r.xp ? `<div class="xp-big">${icon('bolt', 'sm')} +<span data-count="${r.xp}">0</span> XP</div>` : r.penalty ? '' : r.retake ? `<p class="muted small" style="margin-top:8px">${t('retakeNote')}</p>` : `<p class="muted small" style="margin-top:8px">${t('alreadyEarned')}</p>`}
      <div style="max-width:340px;margin:12px auto 0">
        <div class="row small" style="justify-content:space-between"><span>${t('level')} ${lp.n} · ${esc(rankOf())}</span><span class="muted">${lp.need ? `${lp.need} XP ${t('toNext')}` : 'MAX'}</span></div>
        <div class="progress" style="margin-top:6px"><i style="width:0" data-w="${lp.pct}"></i></div>
      </div>
      ${r.levelAfter > r.levelBefore ? `<div class="levelup">${icon('crown')} ${t('levelUp')} ${r.levelAfter} · ${esc(rankOf(r.levelAfter))}</div>` : ''}
      <div style="text-align:left">${capLine}${bonusLines}${depthLine}${topicLines}${achLines}${nextLine}</div>
    </div>
    <div class="modal-foot">
      ${onMap ? `<button class="btn" data-act="map">${icon('map')} ${t('viewJourney')}</button>` : ''}
      <button class="btn primary" data-act="go">${esc(continueLabel || t('continue'))} ${icon('arrowRight')}</button>
    </div>`);
  const span = m.el.querySelector('[data-count]');
  if (span) {
    const target = +span.dataset.count; const t0 = performance.now();
    const step = now => { const k = Math.min(1, (now - t0) / 800); span.textContent = Math.round(target * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  setTimeout(() => {
    m.el.querySelectorAll('[data-w]').forEach(i => { i.style.width = i.dataset.w + '%'; });
    m.el.querySelectorAll('[data-rw]').forEach(i => { i.style.width = i.dataset.rw + '%'; });
    m.el.querySelectorAll('[data-rcount]').forEach(el => {
      const from = +el.dataset.rfrom, to = +el.dataset.rcount, t0 = performance.now();
      const step = now => { const k = Math.min(1, (now - t0) / 700); el.textContent = `${Math.round(from + (to - from) * (1 - (1 - k) ** 3))}`; if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
  }, 240);
  m.el.querySelector('[data-act="go"]').onclick = () => { m.close(); onContinue?.(); };
  const mapBtn = m.el.querySelector('[data-act="map"]');
  if (mapBtn) mapBtn.onclick = () => { m.close(); onMap?.(); };
  return m;
}

export function typeLabel(type) { return t('type_' + type); }
export function missionLink(id) {
  const m = mission(id);
  return m ? `#/mission/${m.id}` : '#/journey';
}
export function topicName(id) { return L(topic(id)?.title); }

/** Human text for a lock reason from state.lockReasons(). */
export function reasonText(x) {
  const v = {};
  for (const [k, val] of Object.entries(x.vars || {})) v[k] = typeof val === 'string' ? esc(val) : val;
  if (v.r) v.res = t('m_' + v.r);
  return t(x.key, v);
}

/** Heading for a simulation's resource list: recommendation, or what to regain after a failure. */
export function reqTitle(s) { return recovering(s) ? t('regainToRetry') : t('recommendedRes'); }
/** Chips for the next step (retakes give reduced resources). */
export function nextGainChips(nxt, opts) {
  if (!nxt || nxt.kind !== 'mission') return '';
  if (!nxt.retake) return gainChips(nxt.m, opts);
  const g = retakeGains(nxt.m);
  return `<span class="chip" style="padding:2px 8px">${icon('refresh', 'sm')} ${t('retakeShort')}</span> ` + RES.filter(r => g[r]).map(r => resChip(r, g[r], opts)).join(' ');
}
