import { S, loadProgress, save, syncNow, applyGrants, L, levelProgress, rankOf, journeyStats, nextStep, RES, RES_ICON, resColor, cap, streakNow, track } from './state.js';
import { t, setLang } from './i18n.js';
import { icon } from './icons.js';
import { $, esc, brandMark, ring, modal, mentorAvatar } from './ui.js';
import { fetchTasks, startPolling, openTasks, taskCard, openTask, onTasksChange } from './tasks.js';
import { acceptCharacter, characterState, loadPreviewCharacter, playerPortrait, watchCharacter } from './character.js';
import { acceptOffice, watchOffice } from './office.js';
import * as onboarding from './views/onboarding.js';
import * as character from './views/character.js';
import * as dashboard from './views/dashboard.js';
import * as journey from './views/journey.js';
import * as missionView from './views/mission.js';
import * as simView from './views/sim.js';
import * as pages from './views/pages.js';
import * as mentor from './views/mentor.js';
import * as admin from './views/admin.js';
import * as world from './views/world.js';
import * as officeShop from './views/office-shop.js';
import * as company from './views/company.js';

const NAV = [
  ['office', '#/office', 'building'],
  ['dashboard', '#/dashboard', 'home'],
  ['journey', '#/journey', 'map'],
  ['simulations', '#/simulations', 'controller'],
  ['real', '#/real', 'flag'],
  ['library', '#/library', 'library'],
  ['mentor', '#/mentor', 'assistant'],
  ['leaderboard', '#/leaderboard', 'trophy'],
  ['achievements', '#/achievements', 'star'],
  ['wardrobe', '#/wardrobe', 'hanger'],
  ['company', '#/company', 'building'],
  ['companyUpgrades', '#/company-upgrades', 'officeTools'],
  ['settings', '#/settings', 'settings'],
];
const MOBILE_NAV = ['office', 'journey', 'mentor', 'leaderboard', 'achievements'];

let cleanup = null;
let tourTimer = null;
const announcedCosmetics = new Set();

async function boot() {
  S.preview = sessionStorage.getItem('lq.preview') === '1';
  const headers = S.preview ? { authorization: 'Bearer ' + sessionStorage.getItem('lq.admin') } : {};
  const jid = sessionStorage.getItem('lq.journey') || 'new-leader';
  const res = await fetch(`/api/bootstrap?journey=${encodeURIComponent(jid)}${S.preview ? '&preview=1' : ''}`, { headers });
  if (!res.ok) { sessionStorage.removeItem('lq.preview'); location.reload(); return; }
  S.data = await res.json();
  window.addEventListener('hashchange', route);
  if (S.preview) { loadProgress(); loadPreviewCharacter(); return start(); }
  try { S.user = JSON.parse(localStorage.getItem('lq.user') || 'null'); } catch { S.user = null; }
  if (S.user) {
    const me = await fetch('/api/me', { headers: { 'x-user': S.user.token } });
    if (me.ok) {
      const d = await me.json();
      loadProgress(d.progress);
      acceptCharacter(d.character);
      acceptOffice(d.office);
      S.tasks = d.tasks || [];
      applyGrants(d.grants || []);
      return start();
    }
    localStorage.removeItem('lq.user'); S.user = null;
  }
  setLang(navigator.language?.startsWith('cs') ? 'cs' : 'en');
  route();
}

function start() {
  setLang(S.p.lang || S.data.settings.app?.defaultLanguage || 'en');
  document.body.classList.toggle('reduce-motion', !!S.p.settings.reduceMotion);
  if (S.user && !S.p.profile.name) S.p.profile.name = S.user.name;
  fetchTasks({ silent: true }).then(() => refreshChrome());
  startPolling();
  onTasksChange(refreshChrome);
  window.addEventListener('pagehide', () => syncNow());
  route();
  // A local save may be newer than the one the server returned on sign-in.
  if (S.p.savedAt) syncNow();
}

function loginScreen(app) {
  app.innerHTML = `<div class="onb"><div class="onb-card" style="max-width:520px">
    <div class="row" style="gap:16px;margin-bottom:18px">${mentorAvatar(76, { bob: true })}<div><div class="upper">LeadQuest</div><h1 style="margin:0">${t('signInTitle')}</h1><div class="small muted">${t('signInSub')}</div></div></div>
    <form id="login" class="stack"><div class="field"><label for="un">${t('username')}</label><input id="un" class="input" autocomplete="username" placeholder="alex" required></div>
    <div id="lerr" class="small red" role="alert"></div><button class="btn primary lg">${t('signIn')} ${icon('arrowRight')}</button></form>
    <p class="tiny muted" style="margin-top:14px">${t('signInHint')}</p><a class="small" href="#/admin">${t('adminArea')} →</a></div></div>`;
  $('#un', app).focus();
  $('#login', app).onsubmit = async e => {
    e.preventDefault();
    const r = await fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: $('#un', app).value }) });
    const d = await r.json();
    if (!r.ok) { $('#lerr', app).textContent = d.error; return; }
    S.user = { ...d.user, token: d.token };
    localStorage.setItem('lq.user', JSON.stringify(S.user));
    loadProgress(d.progress);
    acceptCharacter(d.character);
    acceptOffice(d.office);
    if (!S.p.profile.name) S.p.profile.name = d.user.name;
    location.hash = '#/';
    start();
  };
}

export function signOut() {
  syncNow();
  localStorage.removeItem('lq.user'); S.user = null; S.p = null; S.character = null; S.office = null; S.tasks = [];
  location.hash = '#/'; location.reload();
}

export function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }

export function changeLang(lang) { setLang(lang); S.p.lang = lang; save(); route(); }

export function setViewMode(mode) {
  S.p.settings.viewMode = mode; save();
  go(mode === 'office' ? '#/office' : '#/dashboard');
}

function parse() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, query] = h.split('?');
  return { parts: path.split('/').filter(Boolean), q: new URLSearchParams(query || '') };
}

function route() {
  cleanup?.(); cleanup = null;
  clearTimeout(tourTimer); tourTimer = null;
  window.speechSynthesis?.cancel();
  const { parts, q } = parse();
  const app = $('#app');
  if (parts[0] === 'admin') { cleanup = admin.render(app, parts.slice(1), q); return; }
  if (!S.p) { loginScreen(app); return; }
  const profile = S.p.profile;
  if (!profile.onboarded) {
    if (profile.characterPending && parts[0] === 'character-creator') {
      cleanup = character.renderCreator(app, {
        onBack: () => go('#/'),
        onDone: () => {
          profile.onboarded = true;
          delete profile.characterPending;
          save();
          track('onboarded', {});
          go('#/');
        },
      }) || null;
    } else {
      cleanup = onboarding.render(app);
    }
    return;
  }

  let name = parts[0] || (S.p.settings.viewMode === 'menu' ? 'dashboard' : 'office');
  const views = {
    office: [world, 'office'], kitchen: [world, 'office'], dashboard: [dashboard, 'dashboard'], journey: [journey, 'journey'], mission: [missionView, 'journey'],
    sim: [simView, 'simulations'], simulations: [pages, 'simulations'], real: [pages, 'real'], leaderboard: [pages, 'leaderboard'],
    library: [pages, 'library'], mentor: [mentor, 'mentor'], achievements: [pages, 'achievements'], settings: [pages, 'settings'],
    wardrobe: [character, 'wardrobe'],
    company: [company, 'company'],
    'company-upgrades': [officeShop, 'companyUpgrades'],
    'office-shop': [officeShop, 'companyUpgrades'],
    'office-furniture': [officeShop, 'office'],
    'office-appearance': [officeShop, 'office'],
  };
  if (!views[name]) name = 'dashboard';
  const [mod, active] = views[name];
  const immersive = name === 'office' || name === 'kitchen';
  shell(app, active, name, immersive);
  const main = $('#view');
  main.className = 'content' + (['journey', 'sim', 'office', 'kitchen'].includes(name) ? ' wide' : '');
  cleanup = mod.render(main, { name, parts: parts.slice(1), q }) || null;
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
  if (!profile.tourDone && (name === 'office' || name === 'dashboard')) {
    tourTimer = setTimeout(() => {
      tourTimer = null;
      onboarding.tour(name === 'office' ? 'office' : undefined);
    }, 400);
  }
  presentCosmeticRewards();
}

function presentCosmeticRewards() {
  if (!S.p?.profile.onboarded || !$('.shell') || tourTimer || $('.overlay, .tour-tip')) return;
  const fresh = characterState().newItems.filter(id => !announcedCosmetics.has(id));
  if (fresh.length && character.showCosmeticReward(fresh)) fresh.forEach(id => announcedCosmetics.add(id));
}

watchCharacter((_, { appearanceChanged }) => {
  if (appearanceChanged) refreshChrome();
  presentCosmeticRewards();
});
watchOffice(() => refreshChrome());
document.addEventListener('lq:overlay-closed', () => queueMicrotask(presentCosmeticRewards));

export function refreshChrome() {
  if (!$('.shell') || !S.p) return;
  const f = $('.sidebar-foot'); if (f) f.innerHTML = sidebarFoot();
  const r = $('.topbar-right'); if (r) r.innerHTML = topbarRight();
  bindChrome();
  document.dispatchEvent(new CustomEvent('lq:chrome'));
}

function sidebarFoot() {
  const lp = levelProgress();
  return `<div class="me" data-tour="profile" tabindex="0" role="link" aria-label="${t('nav_achievements')}">
      ${playerPortrait()}
      <div style="min-width:0;flex:1">
        <div class="me-name">${esc(S.p.profile.name || 'Leader')}</div>
        <div class="me-rank">${esc(rankOf())} · ${t('lvl')} ${lp.n}</div>
        <div class="lvl-bar"><i style="width:${lp.pct}%"></i></div>
      </div>
    </div>`;
}
function topbarRight() {
  const js = journeyStats();
  const unread = S.p.notifications.filter(n => !n.read).length + openTasks().filter(x => !S.p.taskSeenInBell?.[x.id]).length;
  const streak = streakNow();
  const office = (location.hash.replace(/^#\/?/, '').split(/[/?]/)[0] || (S.p.settings.viewMode === 'menu' ? 'dashboard' : 'office'));
  const inWorld = office === 'office' || office === 'kitchen';
  return `
    <button class="btn sm view-toggle" data-act="view" data-tour="viewtoggle" title="${inWorld ? t('menuView') : t('officeView')}">${icon(inWorld ? 'layers' : 'building', 'sm')}<span class="lbl">${inWorld ? t('menuView') : t('officeView')}</span></button>
    <div class="res-pills" data-tour="resources" role="group" aria-label="${t('resources3')}">${RES.map(r => `<a class="res-pill" href="#/journey?res=${r}" title="${t('m_' + r)}: ${S.p.res[r]}% (${t('capShort')} ${cap()}%)" style="color:${resColor(r)};text-decoration:none">${icon(RES_ICON[r])}${S.p.res[r]}%</a>`).join('')}</div>
    <a class="streak-pill ${streak ? 'on' : ''}" data-tour="streak" href="#/leaderboard" title="${t('streakTitle', { n: streak })}">🔥 ${streak}</a>
    <div class="journey-pill" data-tour="completion" title="${t('journeyCompletion')}">${ring(js.pct, 30)}<span class="txt"><b style="color:var(--text)">${js.pct}%</b> ${t('journeyShort')}</span></div>
    <div class="xp-pill" data-tour="xp"><svg class="hex" viewBox="0 0 24 24"><polygon points="12,1.5 21.5,7 21.5,17 12,22.5 2.5,17 2.5,7" fill="#1C6B51" stroke="#78FAAE" stroke-width="1.5"/><text x="12" y="15.5" text-anchor="middle" font-size="8" font-weight="800" fill="#78FAAE" font-family="Inter,sans-serif">XP</text></svg>${S.p.xp.toLocaleString()}<span class="lbl muted" style="font-weight:500"> XP</span></div>
    <div class="lang-switch" data-tour="lang" role="group" aria-label="Language">
      <button data-lang="en" class="${S.lang === 'en' ? 'on' : ''}" aria-pressed="${S.lang === 'en'}">EN</button>
      <button data-lang="cs" class="${S.lang === 'cs' ? 'on' : ''}" aria-pressed="${S.lang === 'cs'}">CZ</button>
    </div>
    <button class="icon-btn" data-act="notif" data-tour="bell" aria-label="${t('notifications')}">${icon('bell')}${unread ? `<span class="count">${unread}</span>` : ''}</button>
    <button class="icon-btn" data-act="profile" aria-label="${t('profileMenu')}" style="padding:0;overflow:hidden">${playerPortrait(36)}</button>`;
}

function shell(app, active, name, immersive) {
  const crumbs = { office: t('nav_office'), kitchen: t('commonSpace'), dashboard: t('nav_dashboard'), journey: t('nav_journey'), mission: t('nav_journey'), sim: t('nav_simulations'),
    simulations: t('nav_simulations'), real: t('nav_real'), library: t('nav_library'), mentor: t('nav_mentor'), leaderboard: t('nav_leaderboard'),
    achievements: t('nav_achievements'), settings: t('nav_settings'), wardrobe: t('nav_wardrobe'),
    company: t('nav_company'), 'company-upgrades': t('nav_companyUpgrades'), 'office-shop': t('nav_companyUpgrades'),
    'office-furniture': t('nav_officeAppearance'), 'office-appearance': t('nav_officeAppearance') }[name];
  const nxt = nextStep();
  app.innerHTML = `
    ${S.preview ? `<div class="preview-banner">${icon('eye', 'sm')} ${t('previewBanner')} <button data-act="exit-preview">${t('exitPreview')}</button></div>` : ''}
    <div class="shell ${immersive ? 'immersive' : ''}">
      <aside class="sidebar" aria-label="Main">
        <div class="brand">${brandMark()}<div><div class="brand-name">LeadQuest</div><div class="brand-sub">${t('brandSub')}</div></div></div>
        <nav class="nav">
          ${NAV.map(([k, href, ic]) => `<a href="${href}" data-key="${k}" data-tour="nav-${k}" class="${active === k ? 'active' : ''}" ${active === k ? 'aria-current="page"' : ''}>${icon(ic)}<span>${t('nav_' + k)}</span>${k === 'simulations' && nxt?.kind === 'sim' ? '<span class="badge-dot">1</span>' : ''}</a>`).join('')}
        </nav>
        <div class="sidebar-foot">${sidebarFoot()}</div>
      </aside>
      <div class="main">
        <header class="topbar">
          <a class="m-brand" href="#/" aria-label="LeadQuest">${brandMark(32)}</a>
          ${immersive ? `<a class="brand-inline" href="#/office">${brandMark(30)}<b>LeadQuest</b></a>` : ''}
          <div class="crumbs">${immersive ? '' : `${esc(L(S.data.journey.title))} ${icon('chevRight', 'sm')} `}<b>${esc(crumbs)}</b></div>
          <div class="spacer"></div>
          <div class="row topbar-right">${topbarRight()}</div>
        </header>
        <main id="view" tabindex="-1"></main>
      </div>
    </div>
    <nav class="bottom-nav" aria-label="Mobile">
      ${NAV.filter(([k]) => MOBILE_NAV.includes(k)).map(([k, href, ic]) => `<a href="${href}" class="${active === k ? 'active' : ''}">${icon(ic)}<span>${t('navShort_' + k)}</span></a>`).join('')}
    </nav>`;
  bindChrome();
}

export function openNotifications() {
  const list = S.p.notifications;
  const tasks = S.tasks;
  S.p.taskSeenInBell ||= {};
  const m = modal(`<div class="modal-body"><h2>${t('notifications')}</h2>
      <div class="upper" style="margin:14px 0 8px">${t('tasksFromHr')}</div>
      <div class="stack">${tasks.length ? [...tasks].sort((a, b) => (a.state === 'open' ? 0 : 1) - (b.state === 'open' ? 0 : 1)).map(taskCard).join('') : `<p class="small muted">${t('noTasks')}</p>`}</div>
      <div class="upper" style="margin:20px 0 4px">${t('updates')}</div>
      ${list.length ? list.slice(0, 15).map(n => `<div class="row" style="padding:9px 0;border-bottom:1px solid var(--line)">${icon(n.read ? 'bell' : 'spark')}<div><div class="small">${esc(L(n.text))}</div><div class="tiny muted">${new Date(n.at).toLocaleString(S.lang)}</div></div></div>`).join('') : `<p class="small muted">${t('noNotifications')}</p>`}</div>
      <div class="modal-foot"><button class="btn primary" data-close>${t('close')}</button></div>`,
    { onClose: () => { list.forEach(n => { n.read = true; }); tasks.forEach(x => { S.p.taskSeenInBell[x.id] = true; }); save(); refreshChrome(); } });
  m.el.querySelectorAll('[data-task]').forEach(b => { b.onclick = () => { m.close(); openTask(b.dataset.task, () => route()); }; });
}

function bindChrome() {
  document.querySelectorAll('[data-lang]').forEach(b => { b.onclick = () => changeLang(b.dataset.lang); });
  const me = $('.me'); if (me) { me.onclick = () => go('#/achievements'); me.onkeydown = e => { if (e.key === 'Enter') go('#/achievements'); }; }
  const ex = $('[data-act="exit-preview"]'); if (ex) ex.onclick = () => { sessionStorage.removeItem('lq.preview'); location.hash = '#/admin'; location.reload(); };
  const vt = $('[data-act="view"]');
  if (vt) vt.onclick = () => { const cur = location.hash.replace(/^#\/?/, '').split(/[/?]/)[0] || (S.p.settings.viewMode === 'menu' ? 'dashboard' : 'office'); setViewMode(cur === 'office' || cur === 'kitchen' ? 'menu' : 'office'); };
  const nb = $('[data-act="notif"]'); if (nb) nb.onclick = openNotifications;
  const pb = $('[data-act="profile"]');
  if (pb) pb.onclick = () => {
    const pr = S.p.profile;
    const m = modal(`<div class="modal-body"><div class="row">${playerPortrait(56)}<div><h2 style="margin:0">${esc(pr.name)}</h2><div class="mint small">${esc(rankOf())} · ${t('lvl')} ${levelProgress().n}</div>${S.user ? `<div class="tiny muted">@${esc(S.user.id)}</div>` : ''}</div></div>
      <div class="divider"></div>
      <div class="stack small">
        <div class="row" style="justify-content:space-between"><span class="muted">${t('q_experience')}</span><b>${esc(t('exp_' + pr.experience))}</b></div>
        ${pr.dept ? `<div class="row" style="justify-content:space-between"><span class="muted">${t('q_dept')}</span><b>${esc(t('dept_' + pr.dept))}</b></div>` : ''}
        <div class="row" style="justify-content:space-between"><span class="muted">${t('q_format')}</span><b>${esc(t('fmt_' + pr.format))}</b></div>
      </div></div>
      <div class="modal-foot"><a class="btn primary" href="#/wardrobe" data-close>${icon('hanger')} ${t('nav_wardrobe')}</a><a class="btn" href="#/settings" data-close>${icon('settings')} ${t('nav_settings')}</a><a class="btn" href="#/admin" data-close>${icon('sliders')} ${t('adminArea')}</a>${S.user ? `<button class="btn danger" data-act="signout">${icon('logout')} ${t('signOut')}</button>` : ''}</div>`);
    const so = m.el.querySelector('[data-act="signout"]'); if (so) so.onclick = signOut;
  };
}

boot().catch(err => {
  console.error(err);
  document.getElementById('app').innerHTML = `<div class="onb"><div class="onb-card"><h2>LeadQuest could not start</h2><p class="muted">${esc(err.message)}</p><p class="muted small">Is the server running? Try <code>make run</code>.</p></div></div>`;
});
