import { icon } from './icons.js';
import { S, L, rarityOf, track, levelProgress, rankOf, mission, RES, RES_ICON, resColor, cap, gainsFor, recovering, retakeGains, topicsAt, gateSims } from './state.js';
import { t } from './i18n.js';
import { C } from './theme.js';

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

export function modal(html, { wide = false, onClose, static: still = false, scene = false } = {}) {
  const ov = document.createElement('div');
  const opener = document.activeElement;
  ov.className = (still ? 'overlay overlay--static' : 'overlay') + (scene ? ' overlay--scene' : '');
  if (scene) document.body.classList.add('scene-talk');
  ov.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
  const close = () => {
    if (!ov.isConnected) return;
    ov.remove();
    if (scene && !document.querySelector('.overlay--scene')) document.body.classList.remove('scene-talk');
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
/** Earned achievement tile in its rarity colour (reads --tier from the parent .tier-* class). */
export function tierBadge(inner = '') {
  return `<svg class="hexbg tier" viewBox="0 0 100 100"><rect x="6" y="6" width="88" height="88" rx="10" style="fill:var(--tier)"/><polygon points="62,6 94,6 94,34" fill="#fff" fill-opacity=".32"/>${inner}</svg>`;
}
// ---------- celebrations: one at a time ----------
// Achievement bubbles, level-ups, chapter cards and colleague shout-outs all go through one queue,
// so they never pile up on top of each other or on top of an open window.
const celebQ = [];
let celebBusy = false;
// never interrupt a running simulation or an open window; full-screen cards also wait until the sim review is left
const celebBlocked = () => !!document.querySelector('.overlay, .tour-tip, .boss-intro') || /^#\/sim\/[^/]+\/play/.test(location.hash);
const bigBlocked = () => /^#\/sim\/[^/]+\/(play|review)/.test(location.hash);
function pumpCeleb() {
  if (celebBusy || !celebQ.length || celebBlocked()) return;
  // a chapter card goes before waiting bubbles as soon as it is allowed; otherwise first come, first served
  let i = celebQ.findIndex(c => c.urgent);
  if (i < 0 && !bigBlocked()) i = celebQ.findIndex(c => c.big);
  if (i < 0) i = celebQ.findIndex(c => !c.big || !bigBlocked());
  if (i < 0) return;
  celebBusy = true;
  const { job } = celebQ.splice(i, 1)[0];
  let finished = false;
  const done = () => { if (finished) return; finished = true; celebBusy = false; setTimeout(pumpCeleb, 260); };
  try { job(done); } catch { done(); }
  setTimeout(done, 12000); // safety net
}
/** Queue a celebration. `job(done)` shows something and calls done() once it is gone. `big` = a window that should not cover a sim review. */
export function celebrate(job, { first = false, big = false } = {}) { const item = { job, big, urgent: first }; first ? celebQ.unshift(item) : celebQ.push(item); setTimeout(pumpCeleb, 60); }
if (typeof document !== 'undefined') {
  document.addEventListener('lq:overlay-closed', () => setTimeout(pumpCeleb, 380));
  window.addEventListener('hashchange', () => setTimeout(pumpCeleb, 700));
  setInterval(pumpCeleb, 1500);
}
function popStack() {
  let wrap = $('.ach-pop-stack');
  if (!wrap) { wrap = document.createElement('div'); wrap.className = 'ach-pop-stack'; wrap.setAttribute('role', 'status'); wrap.setAttribute('aria-live', 'polite'); document.body.append(wrap); }
  return wrap;
}
/** Show one bubble (an element) in the corner; resolves when it has faded out. */
export function showPop(el, done, ms = 3400) {
  const wrap = popStack();
  let gone = false;
  const close = () => { if (gone) return; gone = true; el.classList.add('out'); setTimeout(() => { el.remove(); done?.(); }, 320); };
  el.addEventListener('click', e => { if (!e.target.closest('button')) close(); });
  el.addEventListener('lq:close', close);
  wrap.append(el);
  let timer = setTimeout(close, ms);
  el.addEventListener('mouseenter', () => clearTimeout(timer));
  el.addEventListener('mouseleave', () => { clearTimeout(timer); timer = setTimeout(close, 1600); });
  return close;
}
/** Achievement unlocked: bubbles shown one after another; a big batch is summarised. */
export function achievementBubble(list) {
  const shown = list.length > 3 ? list.slice(0, 2) : list;
  shown.forEach(a => celebrate(done => {
    const r = rarityOf(a);
    const el = document.createElement('a');
    el.href = '#/achievements'; el.className = `ach-pop tier-${r}`;
    el.innerHTML = `<div class="badge">${tierBadge()}${icon(a.icon)}</div>
      <div class="ach-pop-text"><div class="ach-pop-kicker">${icon('trophy', 'sm')} ${t('achievementUnlocked')}</div><b>${esc(L(a.title))}</b><span>${esc(L(a.desc))}</span></div>
      <span class="rarity-pill">${t('characterRarity_' + r)}</span>`;
    showPop(el, done);
  }));
  if (list.length > 3) celebrate(done => {
    const el = document.createElement('a');
    el.href = '#/achievements'; el.className = 'ach-pop tier-rare';
    el.innerHTML = `<div class="badge">${tierBadge()}${icon('trophy')}</div><div class="ach-pop-text"><div class="ach-pop-kicker">${icon('spark', 'sm')} ${t('achievementUnlocked')}</div><b>${t('moreAchievements', { n: list.length - 2 })}</b><span>${t('moreAchievementsSub')}</span></div>`;
    showPop(el, done);
  });
}
/** Confetti from the top of the screen (pure CSS; respects reduced motion). */
export function confetti(n = 46) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const box = document.createElement('div'); box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
  const cols = ['#78FAAE', '#F5C76B', '#FF9A85', '#7FB8FF', '#FFFFFF', '#0E3A2F'];
  box.innerHTML = Array.from({ length: n }, (_, i) => `<i style="left:${(Math.random() * 100).toFixed(1)}%;--dx:${(Math.random() * 160 - 80).toFixed(0)}px;--rot:${(Math.random() * 720 - 360).toFixed(0)}deg;--d:${(900 + Math.random() * 900).toFixed(0)}ms;animation-delay:${(Math.random() * 260).toFixed(0)}ms;background:${cols[i % cols.length]};${i % 3 ? '' : 'border-radius:50%;'}"></i>`).join('');
  document.body.append(box);
  setTimeout(() => box.remove(), 2400);
}
/** Little hop of the player's avatar (sidebar portrait and office figure). */
export function avatarHop() {
  for (const el of $$('.sidebar-foot .me, [data-player-figure]')) { el.classList.remove('hop'); void el.getBoundingClientRect(); el.classList.add('hop'); setTimeout(() => el.classList.remove('hop'), 1000); }
}
/** Level-up: confetti, a hop and a short banner. */
export function levelUpCelebration(level) {
  $$('.ach-pop:not(.out)').forEach(el => el.dispatchEvent(new Event('lq:close')));
  celebrate(done => {
    confetti();
    avatarHop();
    const el = document.createElement('div'); el.className = 'levelup-banner'; el.setAttribute('role', 'status');
    el.innerHTML = `<div class="lub-kicker">${icon('crown', 'sm')} ${t('levelUpShort')}</div><div class="lub-n">${level}</div><div class="lub-rank">${esc(rankOf(level))}</div>`;
    document.body.append(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => { el.remove(); done(); }, 360); }, 2200);
  }, { first: true });
}
/** Chapter complete: a small story card between two chapters. */
export function chapterCard(prev, next, { onOpen, fastTrack = false } = {}) {
  celebrate(done => {
    confetti(fastTrack ? 44 : 30);
    const m = modal(`<div class="modal-body chapter-card ${fastTrack ? 'fast' : ''}">
        <div class="ch-pages"><span class="ch-done">${icon(fastTrack ? 'bolt' : 'check')} ${t('chapterN', { n: prev.depth })} · ${esc(L(prev.title))}</span></div>
        <div class="upper mint" style="margin-top:14px">${fastTrack ? t('chapterFastTrack') : t('chapterComplete')}</div>
        <div class="ch-num">${t('chapterN', { n: next.depth })}</div>
        <h2 class="ch-title">${esc(L(next.title))}</h2>
        <p class="muted" style="max-width:420px;margin:8px auto 0">${fastTrack ? t('chapterFastSub') : esc(L(next.story) || t('chapterStoryDefault'))}</p>
        <div class="ch-perks"><span>${icon('layers', 'sm')} ${t('chapterPerkTopicsN', { n: topicsAt(next.depth).length })}</span>${gateSims(next.depth)[0] ? `<span>${icon('crown', 'sm')} ${t('chapterPerkBoss', { sim: esc(L(gateSims(next.depth)[0].title)) })}</span>` : ''}<span>${icon('building', 'sm')} ${t('chapterPerkOffice')}</span></div>
      </div>
      <div class="modal-foot"><a class="btn" href="#/journey" data-close>${icon('map')} ${t('viewJourney')}</a><button class="btn primary" data-close>${t('chapterStart')} ${icon('arrowRight')}</button></div>`, { onClose: () => done() });
    onOpen?.(m);
  }, { big: true });
}
if (typeof window !== 'undefined') window.addEventListener('lq:achievements', e => achievementBubble(e.detail || []));

export function hexBadge(state = 'gold', inner = '') {
  // Flow-style badge tile: flat 8px square; earned = Emerald with an Electric facet corner.
  // light mode: Electric tile + Emerald facet/icon; dark mode: Emerald tile + Electric facet/icon
  const fill = state === 'locked' ? C.surface : C.box;
  const stroke = state === 'locked' ? C.line2 : C.box;
  const facet = state === 'locked' ? '' : `<polygon points="62,6 94,6 94,34" fill="${C.boxFacet}"/>`;
  return `<svg class="hexbg ${state}" viewBox="0 0 100 100"><rect x="6" y="6" width="88" height="88" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="2"/>${facet}${inner}</svg>`;
}
export function ring(pct, size = 30, stroke = 3.5, color = C.brand) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${C.track}" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${(c * pct / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>`;
}
/** Friendly round avatar generated from a name (no photos). */
export function avatar(name = '?', size = 40) {
  let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const bgs = ['#FFD2C7', '#FCE1A6', '#CBE9FF', '#B9F7D4', '#E1D2FF', '#FFE0A3'];
  const c = bgs[h % bgs.length];
  const initials = name.split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase() || '?';
  return `<svg class="avatar" width="${size}" height="${size}" viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="${c}"/><circle cx="20" cy="20" r="19" fill="none" stroke="#0E3A2F" stroke-opacity=".18" stroke-width="1.5"/><text x="20" y="25" text-anchor="middle" font-size="14" font-weight="700" fill="#0E3A2F" font-family="SKODA Next, sans-serif">${esc(initials)}</text></svg>`;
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
// ---------------------------------------------------------------- Škoda brand marks
// Vector paths taken from the official Škoda Brand Guideline 2.0 (wordmark 100 % width, picturemark).
const WORDMARK = { vb: '926.53 352.1 291.04 40.75', d: 'M 926.53 392.85 L 931.93 384.22 L 963.2 384.22 C 964.97 384.22 966.12 383.06 966.12 381.29 L 966.12 376.29 L 939.24 376.29 C 931.23 376.29 927.69 372.74 927.69 364.89 L 927.69 361.5 C 927.69 355.64 931.15 352.1 936.62 352.1 L 937.24 352.1 L 937.24 364.73 C 937.24 366.5 938.39 367.66 940.16 367.66 L 966.2 367.66 C 972.13 367.66 975.68 371.2 975.68 376.98 L 975.68 381.45 C 975.68 389.07 971.9 392.85 964.12 392.85 Z M 1113.93 384.07 L 1138.11 384.07 C 1142.12 384.07 1144.66 381.6 1144.66 377.75 L 1144.66 367.2 C 1144.66 363.35 1142.12 360.88 1138.11 360.88 L 1113.93 360.88 Z M 1104.22 392.85 L 1104.22 352.1 L 1138.34 352.1 C 1148.51 352.1 1154.37 357.95 1154.37 367.66 L 1154.37 377.29 C 1154.37 386.99 1148.51 392.85 1138.34 392.85 Z M 1057.19 384.07 L 1077.6 384.07 C 1081.3 384.07 1083.69 381.75 1083.69 378.13 L 1083.69 366.81 C 1083.69 363.19 1081.3 360.88 1077.6 360.88 L 1057.19 360.88 C 1053.49 360.88 1051.11 363.19 1051.11 366.81 L 1051.11 378.13 C 1051.11 381.75 1053.49 384.07 1057.19 384.07 Z M 1077.83 392.85 L 1056.96 392.85 C 1047.1 392.85 1041.4 387.14 1041.4 377.67 L 1041.4 367.27 C 1041.4 357.8 1047.1 352.1 1056.96 352.1 L 1077.83 352.1 C 1087.69 352.1 1093.39 357.8 1093.39 367.27 L 1093.39 377.67 C 1093.39 387.14 1087.69 392.85 1077.83 392.85 Z M 1158.34 392.85 L 1181.22 352.1 L 1194.7 352.1 L 1217.57 392.85 L 1206.48 392.85 L 1202.55 385.84 L 1183.07 385.84 L 1177.83 377.52 L 1169.2 392.85 Z M 1178.06 377.05 L 1197.62 377.05 L 1187.84 359.73 Z M 946.79 360.57 L 941.25 352.1 L 974.75 352.1 L 969.36 360.57 Z M 986.36 392.85 L 986.36 352.1 L 996.06 352.1 L 996.06 367.97 L 1008.92 367.97 L 1025.64 352.1 L 1038.5 352.1 L 1017.24 372.36 L 1038.88 392.85 L 1025.25 392.85 L 1008.54 376.75 L 996.06 376.75 L 996.06 392.85 Z M 986.36 392.85' };
const PICTUREMARK = { vb: '1176.19 388.75 301.23 301.23', d: 'M 1326.8 388.75 C 1243.62 388.75 1176.19 456.18 1176.19 539.36 C 1176.19 622.55 1243.62 689.98 1326.8 689.98 C 1409.98 689.98 1477.42 622.55 1477.42 539.36 C 1477.42 456.18 1409.98 388.75 1326.8 388.75 Z M 1326.8 676.97 C 1250.8 676.97 1189.2 615.36 1189.2 539.36 C 1189.2 463.37 1250.8 401.76 1326.8 401.76 C 1402.8 401.76 1464.41 463.37 1464.41 539.36 C 1464.41 615.36 1402.8 676.97 1326.8 676.97 Z M 1391.93 586.2 L 1388.55 595.31 L 1376.21 595.31 C 1379.5 586.41 1421.12 487.15 1339.35 419.82 C 1322.19 418 1304.83 419.92 1288.48 425.45 C 1291.21 427.64 1319.53 450.89 1332.88 479.61 L 1328.96 480.66 C 1321.61 472.64 1294.88 443.21 1269.41 433.75 C 1255.7 441.21 1243.58 451.27 1233.7 463.36 C 1245.66 469.48 1276.92 488.15 1288.8 502.65 C 1288.12 502.95 1285.45 504.39 1285.45 504.39 C 1263.66 487.84 1224.95 479.24 1222.97 478.81 C 1214.84 492.72 1209.6 508.13 1207.58 524.12 C 1267.52 536.18 1283.66 563.93 1286.42 595.31 L 1275.07 595.31 L 1255.55 586.81 C 1254.54 586.43 1253.47 586.2 1252.39 586.14 L 1216.06 586.14 C 1221.81 599.71 1230.01 612.12 1240.24 622.73 L 1255.72 622.73 C 1257.05 622.73 1258.22 622.57 1259.39 621.9 L 1275.07 613.89 L 1388.55 613.89 L 1391.93 623.01 C 1406.03 621.39 1419.12 614.87 1428.91 604.6 C 1419.12 594.34 1406.03 587.82 1391.93 586.2 Z M 1348.23 581.44 C 1345.29 581.44 1342.41 580.57 1339.97 578.93 C 1337.52 577.3 1335.62 574.98 1334.49 572.26 C 1333.37 569.54 1333.07 566.55 1333.64 563.67 C 1334.22 560.78 1335.64 558.13 1337.71 556.05 C 1339.8 553.97 1342.45 552.56 1345.33 551.98 C 1348.21 551.41 1351.2 551.7 1353.92 552.83 C 1356.64 553.96 1358.96 555.86 1360.59 558.31 C 1362.23 560.75 1363.1 563.63 1363.1 566.57 C 1363.1 570.51 1361.54 574.3 1358.75 577.08 C 1355.96 579.87 1352.18 581.44 1348.23 581.44 Z M 1348.23 581.44' };
/** Škoda wordmark (default colour: currentColor – Emerald on light, Electric on dark via CSS). */
export function wordmark(cls = '') {
  return `<svg class="sk-wordmark ${cls}" viewBox="${WORDMARK.vb}" role="img" aria-label="Škoda"><path fill="currentColor" d="${WORDMARK.d}"/></svg>`;
}
/** Škoda picturemark as a logo icon: Electric Green on Emerald Green, always (brand rule). */
export function pictomark(size = 34) {
  const [x, y, w] = PICTUREMARK.vb.split(' ').map(Number); const pad = w * .17;
  return `<svg class="sk-pictomark brand-mark" width="${size}" height="${size}" viewBox="${x - pad} ${y - pad} ${w + pad * 2} ${w + pad * 2}" role="img" aria-label="Škoda"><rect x="${x - pad}" y="${y - pad}" width="${w + pad * 2}" height="${w + pad * 2}" rx="${(w + pad * 2) * .2}" fill="#0E3A2F"/><path fill="#78FAAE" d="${PICTUREMARK.d}"/></svg>`;
}
/** Product lock-up: Škoda wordmark + LeadQuest, separated like a sub-brand. */
export function brandLockup() {
  return `<span class="brand-lockup">${wordmark()}<i class="brand-sep"></i><span class="brand-product">Lead<span>Quest</span></span></span>`;
}
export function brandMark(size = 34) { return pictomark(size); }
/**
 * Škoda facets: up to three angular shapes in ONE primary colour, pulled in from an edge and turned
 * 10–35°, never touching or parallel, no shadow or transparency (brand guideline "Škoda Facets").
 * Drawn with CSS clip-paths in pixel units so the angles stay correct at any size.
 * preset: 'hero' | 'banner' | 'login' | 'corner'; tone: 'electric' | 'emerald'
 */
export function facets(preset = 'hero', tone = 'electric') {
  const n = { hero: 2, banner: 1, login: 2, corner: 1, review: 2 }[preset] || 1;
  return `<span class="facets f-${preset} f-${tone}" aria-hidden="true">${'<i></i>'.repeat(n)}</span>`;
}
/** Hero art (kept for API compatibility): Škoda facets instead of an illustration. */
export function landscape() { return facets('hero'); }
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
export function rewardOverlay(r, { title, subtitle, onContinue, onMap, continueLabel, feedback } = {}) {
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
  const m = modal(`
    <div class="modal-body reward" aria-live="polite">
      <div class="burst">${r.xp || affected.length ? parts : ''}</div>
      ${r.penalty ? `<div style="margin:6px auto 10px;width:96px">${mentorAvatar(96, { bob: true })}</div>` : `<svg class="reward-hex" viewBox="0 0 120 120"><rect x="10" y="10" width="100" height="100" rx="16" fill="${C.box}"/><polygon points="74,10 110,10 110,44" fill="${C.boxFacet}"/><path d="M38 61l15 15 30-32" stroke="${C.boxFg}" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`}
      <h2>${esc(title || t('missionComplete'))}</h2>
      ${subtitle ? `<p class="muted small" style="margin-bottom:4px">${esc(subtitle)}</p>` : ''}
      ${resCards}
      ${r.xp ? `<div class="xp-big">${icon('bolt', 'sm')} +<span data-count="${r.xp}">0</span> XP</div>` : r.penalty ? '' : r.retake ? `<p class="muted small" style="margin-top:8px">${t('retakeNote')}</p>` : r.sim ? '' : `<p class="muted small" style="margin-top:8px">${t('alreadyEarned')}</p>`}
      <div style="max-width:340px;margin:12px auto 0">
        <div class="row small" style="justify-content:space-between"><span>${t('level')} ${lp.n} · ${esc(rankOf())}</span><span class="muted">${lp.need ? `${lp.need} XP ${t('toNext')}` : 'MAX'}</span></div>
        <div class="progress" style="margin-top:6px"><i style="width:0" data-w="${lp.pct}"></i></div>
      </div>
      ${r.levelAfter > r.levelBefore ? `<div class="levelup">${icon('crown')} ${t('levelUp')} ${r.levelAfter} · ${esc(rankOf(r.levelAfter))}</div>` : ''}
      <div style="text-align:left">${capLine}${bonusLines}${depthLine}${topicLines}${nextLine}</div>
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
  if (feedback) {
    // anonymous "was this useful?" rating – shows up in Admin → Analytics
    const box = document.createElement('div'); box.className = 'fb-box';
    box.innerHTML = `<div class="small" style="font-weight:700">${t('fb_q')}</div><div class="fb-stars" role="radiogroup" aria-label="${t('fb_q')}">${[1, 2, 3, 4, 5].map(v => `<button role="radio" data-fb="${v}" aria-label="${v} / 5">★</button>`).join('')}</div>
      <div class="fb-more" hidden><input class="input" maxlength="400" placeholder="${t('fb_comment')}"><button class="btn sm" data-fb-send>${t('fb_send')}</button></div><div class="tiny muted fb-thanks" hidden>${t('fb_thanks')}</div>`;
    m.el.querySelector('.modal-body').append(box);
    let rating = 0;
    const send = comment => { track('feedback', { ...feedback, rating, ...(comment ? { comment } : {}) }); };
    box.querySelectorAll('[data-fb]').forEach(b => {
      b.onclick = () => {
        rating = +b.dataset.fb; box.querySelectorAll('[data-fb]').forEach(x => x.classList.toggle('on', +x.dataset.fb <= rating));
        box.querySelector('.fb-more').hidden = false;
      };
    });
    box.querySelector('[data-fb-send]').onclick = () => { send(box.querySelector('input').value.trim()); box.querySelector('.fb-more').hidden = true; box.querySelector('.fb-thanks').hidden = false; rating = -1; };
    const go = m.el.querySelector('[data-act="go"]'); const prevGo = go.onclick;
    go.onclick = () => { if (rating > 0) send(box.querySelector('input').value.trim()); prevGo(); };
  }
  const mapBtn = m.el.querySelector('[data-act="map"]');
  if (mapBtn) mapBtn.onclick = () => { m.close(); onMap?.(); };
  return m;
}


/** Human text for a lock reason from state.lockReasons(). */
export function reasonText(x) {
  const v = {};
  for (const [k, val] of Object.entries(x.vars || {})) v[k] = typeof val === 'string' ? esc(val) : val;
  if (v.r) v.res = t('m_' + v.r);
  return t(x.key, v);
}

/** Heading for a simulation's resource list: recommendation, or what to regain after a failure. */
export function reqTitle(s) { return recovering(s) ? t('regainToRetry') : S.p.sims[s.id]?.attempts ? t('neededToReplay') : t('recommendedRes'); }
/** Chips for the next step (retakes give reduced resources). */
export function nextGainChips(nxt, opts) {
  if (!nxt || nxt.kind !== 'mission') return '';
  if (!nxt.retake) return gainChips(nxt.m, opts);
  const g = retakeGains(nxt.m);
  return `<span class="chip" style="padding:2px 8px">${icon('refresh', 'sm')} ${t('retakeShort')}</span> ` + RES.filter(r => g[r]).map(r => resChip(r, g[r], opts)).join(' ');
}

/** Fisher–Yates shuffle (new array) – used so answer options never appear in a fixed order. */
export function shuffled(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
