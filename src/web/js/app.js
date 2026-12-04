import { S, loadProgress, save, syncNow, applyGrants, L, levelProgress, rankOf, nextStep, RES, RES_ICON, cap, streakNow, track, settings, playerTitle, backfillSimXp } from './state.js';
import { t, setLang } from './i18n.js';
import { icon } from './icons.js';
import { $, esc, toast, modal, wordmark, brandLockup, pictomark, facets, celebrate, showPop, levelUpCelebration, chapterCard } from './ui.js';
import { applyTheme, setTheme, theme } from './theme.js';
import { place } from './pixel.js';
import { compose } from './pixel-scene.js';
import { roomSprite, windowSprite, whiteboardSprite, shelvesSprite, plantSprite, deskSprite } from './pixel-office.js';
import { fetchTasks, startPolling, openTasks, taskCard, openTask, onTasksChange } from './tasks.js';
import { acceptCharacter, characterState, loadPreviewCharacter, playerPortrait, watchCharacter, saveCharacter as saveCharacterFn } from './character.js';
import { acceptOffice, watchOffice } from './office.js';
import * as onboarding from './views/onboarding.js';
import * as character from './views/character.js';
import * as dashboard from './views/dashboard.js';
import * as journey from './views/journey.js';
import * as missionView from './views/mission.js';
import * as simView from './views/sim.js';
import * as pages from './views/pages.js';
import * as mentor from './views/mentor.js';
import { mountMentorDock } from './mentor-dock.js';
import * as admin from './views/admin.js';
import * as world from './views/world.js';
import * as customization from './views/customization.js';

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
  ['customization', '#/customization', 'palette'],
  ['settings', '#/settings', 'settings'],
];
const MOBILE_NAV = ['office', 'journey', 'mentor', 'leaderboard', 'achievements'];

let cleanup = null;
let simLock = null;
/** Lets a simulation that cannot start (e.g. not enough resources for a retry) leave the full-screen lock. */
export function releaseSimLock() { simLock = null; }
let prevImmersive = null;
let tourTimer = null;
const announcedCosmetics = new Set();

async function boot() {
  applyTheme();
  window.addEventListener('lq:daily', () => { refreshChrome(); toast(t('dq_doneToast'), 3500); });
  document.addEventListener('lq:theme', () => route());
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
  if (!S.preview && backfillSimXp()) setTimeout(() => toast(t('simXpBackfill')), 900);
  fetchTasks({ silent: true }).then(() => refreshChrome());
  startPolling();
  onTasksChange(refreshChrome);
  window.addEventListener('pagehide', () => syncNow());
  route();
  // A local save may be newer than the one the server returned on sign-in.
  if (S.p.savedAt) syncNow();
}

function loginScreen(app) {
  app.innerHTML = `<div class="login-split">
    <section class="login-brand">${facets('login')}
      <div>${wordmark()}</div>
      <div><h1>${t('loginHeadline')}</h1><p>${t('loginTagline')}</p></div>
      <div class="login-foot">${t('loginFoot')}</div>
    </section>
    <section class="login-form">
      <div class="login-top">${themeSwitch()}<div class="lang-switch" role="group" aria-label="Language"><button data-lang="en" class="${S.lang === 'en' ? 'on' : ''}">EN</button><button data-lang="cs" class="${S.lang === 'cs' ? 'on' : ''}">CZ</button></div></div>
      <div class="brand-lockup-wrap">${brandLockup()}</div>
      <div><h2>${t('signInTitle')}</h2><p class="muted" style="margin:6px 0 0">${t('signInSub')}</p></div>
      <form id="login" class="stack"><div class="field"><label for="un">${t('username')}</label><input id="un" class="input" autocomplete="username" placeholder="alex" required></div>
      <div id="lerr" class="small red" role="alert"></div><div><button class="btn primary lg">${t('signIn')} ${icon('arrowRight')}</button></div></form>
      <p class="small muted" style="margin:0">${t('signInHint')}</p><a class="admin-link small" href="#/admin">${t('adminArea')} ${icon('arrowRight', 'sm')}</a>
    </section></div>`;
  app.querySelectorAll('[data-lang]').forEach(b => { b.onclick = () => { setLang(b.dataset.lang); loginScreen(app); }; });
  bindThemeSwitch(app);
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

/** Light / dark toggle (Flow segmented control). */
function themeSwitch() {
  const cur = theme();
  return `<div class="theme-seg" role="group" aria-label="${t('appearance')}"><button data-theme-set="light" class="${cur === 'light' ? 'on' : ''}" aria-pressed="${cur === 'light'}" title="${t('themeLight')}">${icon('sun', 'sm')}</button><button data-theme-set="dark" class="${cur === 'dark' ? 'on' : ''}" aria-pressed="${cur === 'dark'}" title="${t('themeDark')}">${icon('moon', 'sm')}</button></div>`;
}
function bindThemeSwitch(root = document) {
  root.querySelectorAll('[data-theme-set]').forEach(b => { b.onclick = () => setTheme(b.dataset.themeSet); });
  root.querySelectorAll('[data-theme-toggle]').forEach(b => { b.onclick = () => setTheme(theme() === 'dark' ? 'light' : 'dark'); });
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
  document.querySelectorAll('.monitor-exit-layer').forEach(x => x.remove());
  const { parts, q } = parse();
  const app = $('#app');
  if (parts[0] === 'admin' || !S.p?.profile.onboarded) {
    prevImmersive = null;
    document.body.classList.remove('in-monitor');
  }
  document.querySelectorAll('.mentor-dock').forEach(d => d.remove());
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

  // a running simulation can't be left until it is finished (refreshing resumes it)
  if (simLock && location.hash !== simLock && !location.hash.startsWith(simLock.replace(/\/play$/, '/review'))) { location.hash = simLock; return; }
  if (simLock && location.hash.startsWith(simLock.replace(/\/play$/, '/review'))) simLock = null;
  let name = parts[0] || (S.p.settings.viewMode === 'menu' ? 'dashboard' : 'office');
  const views = {
    office: [world, 'office'], kitchen: [world, 'office'], dashboard: [dashboard, 'dashboard'], journey: [journey, 'journey'], mission: [missionView, 'journey'],
    sim: [simView, 'simulations'], simulations: [pages, 'simulations'], real: [pages, 'real'], leaderboard: [pages, 'leaderboard'],
    library: [pages, 'library'], mentor: [mentor, 'mentor'], achievements: [pages, 'achievements'], settings: [pages, 'settings'],
    customization: [customization, 'customization'],
    wardrobe: [customization, 'customization'],
    company: [customization, 'customization'],
    'company-upgrades': [customization, 'customization'],
    'office-shop': [customization, 'customization'],
    'office-furniture': [customization, 'customization'],
    'office-appearance': [customization, 'customization'],
  };
  if (!views[name]) name = 'dashboard';
  const [mod, active] = views[name];
  if (name === 'sim' && parts[2] === 'play') { // full screen, no chrome, no mentor dock
    simLock = location.hash;
    prevImmersive = null;
    document.body.classList.remove('in-monitor');
    app.innerHTML = '<main id="view" class="content wide sim-fullscreen" tabindex="-1"></main>';
    cleanup = mod.render($('#view'), { name, parts: parts.slice(1), q }) || null;
    return;
  }
  const immersive = name === 'office' || name === 'kitchen';
  const riseIn = prevImmersive === true && !immersive;
  const dropOut = prevImmersive === false && immersive && !S.p.settings.reduceMotion;
  const departingUnit = dropOut ? $('.monitor-unit', app) : null;
  prevImmersive = immersive;
  document.body.classList.toggle('in-monitor', !immersive);
  shell(app, active, immersive, riseIn);
  const main = $('#view');
  main.className = 'content' + (['journey', 'sim', 'office', 'kitchen'].includes(name) ? ' wide' : '');
  cleanup = mod.render(main, { name, parts: parts.slice(1), q }) || null;
  mountMentorDock(name === 'sim' && parts[2] === 'play' ? 'sim-play' : name);
  main.focus({ preventScroll: true });
  main.scrollTop = 0;
  window.scrollTo(0, 0);
  if (departingUnit) {
    departingUnit.classList.remove('monitor-enter');
    const layer = document.createElement('div');
    layer.className = 'monitor-exit-layer';
    layer.inert = true;
    layer.setAttribute('aria-hidden', 'true');
    layer.append(departingUnit);
    document.body.append(layer);
    const done = () => layer.remove();
    departingUnit.addEventListener('animationend', done, { once: true });
    setTimeout(done, 580);
  }
  if (!profile.tourDone && (name === 'office' || name === 'dashboard')) {
    tourTimer = setTimeout(() => {
      tourTimer = null;
      onboarding.tour(name === 'office' ? 'office' : undefined);
    }, name === 'office' ? 500 : 400);
  }
  presentCosmeticRewards();
}

function presentCosmeticRewards() {
  if (!S.p?.profile.onboarded || !$('.shell') || tourTimer || $('.overlay, .tour-tip')) return;
  const fresh = characterState().newItems.filter(id => !announcedCosmetics.has(id));
  if (!fresh.length) return;
  fresh.forEach(id => announcedCosmetics.add(id));
  cosmeticBubble(fresh);
}

/** New cosmetics: a bubble in the same queue as achievements instead of one more pop-up window. */
function cosmeticBubble(ids) {
  const items = (S.data.cosmetics?.items || []).filter(item => ids.includes(item.id));
  if (!items.length) return;
  items.slice(0, 2).forEach(item => celebrate(done => {
    const el = document.createElement('div');
    el.className = `ach-pop cosmetic-pop tier-${item.rarity || 'common'}`;
    el.innerHTML = `<div class="badge cos-ico">${icon('hanger')}</div>
      <div class="ach-pop-text"><div class="ach-pop-kicker">${icon('spark', 'sm')} ${t('characterReward')}</div><b>${esc(L(item.title))}</b>
        <span class="row" style="gap:6px;margin-top:4px"><button class="btn primary sm" data-eq>${t('characterEquip')}</button><a class="btn sm" href="#/wardrobe?item=${encodeURIComponent(item.id)}">${t('nav_wardrobe')}</a></span></div>
      <span class="rarity-pill">${t('characterRarity_' + (item.rarity || 'common'))}</span>`;
    const close = showPop(el, done, 7000);
    el.querySelector('[data-eq]').onclick = async () => {
      try { await saveCharacterFn({ appearance: { [item.slot]: item.id }, seen: [item.id] }); toast(t('characterEquipped')); } catch { toast(t('characterSaveError')); }
      close();
    };
    el.querySelector('a').addEventListener('click', close);
    saveCharacterFn({ seen: [item.id] }).catch(() => {});
  }));
}

function animateHeaderResources(ev) {
  if (!ev) return;
  const pills = $('.res-pills');
  if (!pills) return;
  const cBefore = Math.max(1, ev.capBefore || cap());
  const cAfter = Math.max(1, ev.capAfter || cap());
  for (const r of RES) {
    const before = ev.before?.[r] ?? S.p.res[r];
    const after = ev.after?.[r] ?? S.p.res[r];
    const diff = after - before;
    const meter = pills.querySelector(`.res-meter[data-res="${r}"]`);
    if (!meter) continue;
    const fill = meter.querySelector('.res-meter-fill');
    if (fill && (diff || cAfter !== cBefore)) {
      const wBefore = Math.min(100, (before / cBefore) * 100);
      const wAfter = Math.min(100, (after / cAfter) * 100);
      fill.style.transition = 'none';
      fill.style.width = `${wBefore.toFixed(1)}%`;
      void fill.offsetWidth;
      fill.style.transition = '';
      fill.style.width = `${wAfter.toFixed(1)}%`;
    }
    if (!diff) {
      if (cAfter > cBefore) {
        meter.classList.remove('anim-cap');
        void meter.offsetWidth;
        meter.classList.add('anim-cap');
        setTimeout(() => meter.classList.remove('anim-cap'), 900);
      }
      continue;
    }
    meter.classList.remove('anim-up', 'anim-down');
    void meter.offsetWidth;
    meter.classList.add(diff > 0 ? 'anim-up' : 'anim-down');
    const valEl = meter.querySelector('.res-meter-val');
    if (valEl) {
      const t0 = performance.now();
      const step = now => {
        const k = Math.min(1, (now - t0) / 560);
        const eased = 1 - (1 - k) ** 3;
        valEl.textContent = `${Math.round(before + diff * eased)}`;
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
    const fl = document.createElement('span');
    fl.className = `res-float ${diff > 0 ? 'up' : 'down'}`;
    fl.textContent = `${diff > 0 ? '+' : ''}${diff}`;
    meter.append(fl);
    setTimeout(() => { fl.remove(); meter.classList.remove('anim-up', 'anim-down'); }, 1600);
  }
  const xpEl = $('.xp-meter');
  if (xpEl && ev.xpAfter != null && ev.xpBefore != null && ev.xpAfter !== ev.xpBefore) {
    const diffXp = ev.xpAfter - ev.xpBefore;
    const lpBefore = levelProgress(ev.xpBefore), lpAfter = levelProgress(ev.xpAfter);
    const fill = xpEl.querySelector('.xp-meter-fill');
    if (fill) {
      fill.style.transition = 'none';
      fill.style.width = `${ev.levelAfter > ev.levelBefore ? 0 : lpBefore.pct}%`;
      void fill.offsetWidth;
      fill.style.transition = '';
      fill.style.width = `${lpAfter.pct}%`;
    }
    const numEl = xpEl.querySelector('.xp-meter-num');
    if (numEl) {
      const t0 = performance.now();
      const step = now => {
        const k = Math.min(1, (now - t0) / 560);
        numEl.textContent = `${Math.round(ev.xpBefore + diffXp * (1 - (1 - k) ** 3)).toLocaleString()} XP`;
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
    xpEl.classList.remove('anim-up');
    void xpEl.offsetWidth;
    xpEl.classList.add('anim-up');
    const fl = document.createElement('span');
    fl.className = 'res-float up';
    fl.textContent = ev.levelAfter > ev.levelBefore ? `LVL ${ev.levelAfter}! +${diffXp} XP` : `+${diffXp} XP`;
    xpEl.append(fl);
    setTimeout(() => { fl.remove(); xpEl.classList.remove('anim-up'); }, 1650);
  }
}
document.addEventListener('lq:res-change', e => {
  // Update header right away with smooth animation (when staying on current view)
  const tr = $('.topbar-res'), r = $('.topbar-right');
  if ((tr || r) && S.p) {
    if (tr) tr.innerHTML = topbarResources();
    if (r) r.innerHTML = topbarRight();
    bindChrome();
    animateHeaderResources(e.detail);
    if (S.lastResEvent) S.lastResEvent.animatedOn = location.hash;
  }
  if (e.detail?.levelAfter > e.detail?.levelBefore) levelUpCelebration(e.detail.levelAfter);
});
document.addEventListener('lq:chapter', e => chapterCard(e.detail.prev, e.detail.next, { fastTrack: e.detail.fastTrack }));

watchCharacter((_, { appearanceChanged }) => {
  if (appearanceChanged) refreshChrome();
  presentCosmeticRewards();
});
watchOffice(() => refreshChrome());
document.addEventListener('lq:overlay-closed', () => queueMicrotask(presentCosmeticRewards));

export function refreshChrome() {
  if (!$('.shell') || !S.p) return;
  const pending = S.lastResEvent && (Date.now() - S.lastResEvent.at < 450) ? S.lastResEvent : null;
  S.lastResEvent = null;
  const f = $('.sidebar-foot'); if (f) f.innerHTML = sidebarFoot();
  const tr = $('.topbar-res'); if (tr) tr.innerHTML = topbarResources();
  const r = $('.topbar-right'); if (r) r.innerHTML = topbarRight();
  bindChrome();
  if (pending) animateHeaderResources(pending);
  document.dispatchEvent(new CustomEvent('lq:chrome'));
}

function sidebarFoot() {
  const lp = levelProgress();
  return `<div class="me" data-tour="profile" tabindex="0" role="link" aria-label="${t('nav_achievements')}">
      ${playerPortrait()}
      <div style="min-width:0;flex:1">
        <div class="me-name">${esc(S.p.profile.name || 'Leader')}</div>
        <div class="me-rank">${playerTitle() ? `<span class="me-title">${esc(L(playerTitle().title))}</span>` : `${esc(rankOf())} · ${t('lvl')} ${lp.n}`}</div>
        <div class="lvl-bar"><i style="width:${lp.pct}%"></i></div>
      </div>
    </div>`;
}
function topbarResources() {
  const limit = Math.max(1, cap());
  return `<div class="res-pills" data-tour="resources" role="group" aria-label="${t('resources3')}">${RES.map(r => {
      const pct = Math.min(100, (S.p.res[r] / limit) * 100);
      return `<a class="res-meter ${r}" data-res="${r}" href="#/journey?res=${r}" title="${t('m_' + r)}: ${S.p.res[r]} / ${limit}">
      <div class="res-meter-top"><span class="res-meter-name">${icon(RES_ICON[r], 'sm')}${t('m_' + r)}</span><span class="res-meter-val">${S.p.res[r]}</span></div>
      <div class="res-meter-track" role="meter" aria-valuenow="${S.p.res[r]}" aria-valuemin="0" aria-valuemax="${limit}" aria-label="${t('m_' + r)}"><i class="res-meter-fill" style="width:${pct.toFixed(1)}%"></i></div>
    </a>`;
    }).join('')}</div>`;
}
function topbarRight() {
  const lp = levelProgress();
  const unread = S.p.notifications.filter(n => !n.read).length + openTasks().filter(x => !S.p.taskSeenInBell?.[x.id]).length;
  const streak = streakNow();
  const office = (location.hash.replace(/^#\/?/, '').split(/[/?]/)[0] || (S.p.settings.viewMode === 'menu' ? 'dashboard' : 'office'));
  const inWorld = office === 'office' || office === 'kitchen';
  return `
    ${inWorld ? `<button class="btn sm view-toggle" data-act="view" data-tour="viewtoggle" title="${t('menuView')}">${icon('layers', 'sm')}<span class="lbl">${t('menuView')}</span></button>` : ''}
    <a class="xp-meter" data-tour="xp" href="#/achievements" title="${t('level')} ${lp.n} · ${S.p.xp.toLocaleString()} XP (${lp.need ? `${lp.need} XP ${t('toNext')}` : 'MAX'})">
      <div class="xp-meter-top">
        <span class="xp-meter-lvl"><span class="xp-lvl-lbl">${t('lvl')}</span><b>${lp.n}</b></span>
        <span class="xp-meter-num">${S.p.xp.toLocaleString()} XP</span>
      </div>
      <div class="xp-meter-track" role="progressbar" aria-valuenow="${lp.pct}" aria-valuemin="0" aria-valuemax="100" aria-label="${t('level')} ${lp.n}"><i class="xp-meter-fill" style="width:${lp.pct}%"></i></div>
    </a>
    <a class="streak-pill ${streak ? 'on' : ''}" data-tour="streak" href="#/leaderboard" title="${t('streakTitle', { n: streak })}"><span class="streak-ico">🔥</span><b>${streak}</b></a>
    <div class="lang-switch" data-tour="lang" role="group" aria-label="Language">
      <button data-lang="en" class="${S.lang === 'en' ? 'on' : ''}" aria-pressed="${S.lang === 'en'}">EN</button>
      <button data-lang="cs" class="${S.lang === 'cs' ? 'on' : ''}" aria-pressed="${S.lang === 'cs'}">CZ</button>
    </div>
    <button class="icon-btn theme-btn" data-theme-toggle aria-label="${t('appearance')}: ${t(theme() === 'dark' ? 'themeLight' : 'themeDark')}" title="${t(theme() === 'dark' ? 'themeLight' : 'themeDark')}">${icon(theme() === 'dark' ? 'sun' : 'moon')}</button>
    <button class="icon-btn" data-act="notif" data-tour="bell" aria-label="${t('notifications')}">${icon('bell')}${unread ? `<span class="count">${unread}</span>` : ''}</button>
    <button class="icon-btn" data-act="profile" aria-label="${t('profileMenu')}" style="padding:0;overflow:hidden">${playerPortrait(36)}</button>`;
}

function officeBackdropSvg() {
  // the leader's real office, in the same pixel style, softly out of focus behind the workstation
  const W = 320, H = 180, K = 3;
  const room = roomSprite('backdrop', W, H, { walls: null, floor: null, wallH: 118 });
  const items = [
    { s: windowSprite(70, 58), x: 16, y: 20, z: 1 }, { s: windowSprite(70, 58), x: 92, y: 20, z: 1 },
    { s: whiteboardSprite(), x: 270, y: 26, z: 1 },
    { s: shelvesSprite(null), x: 196, y: 134 }, { s: shelvesSprite({ style: 'open' }), x: 236, y: 134 },
    { s: plantSprite({ style: 'monstera' }), x: 20, y: 172 }, { s: plantSprite({ style: 'ficus' }), x: 300, y: 172 },
    { s: deskSprite(null, 96), x: 160, y: 170 },
  ];
  return `<div class="office-backdrop" aria-hidden="true"><svg viewBox="0 0 ${W * K} ${H * K}" preserveAspectRatio="xMidYMid slice">${place(room, 0, 0, K)}${compose(items, K)}</svg></div>`;
}

function shell(app, active, immersive, riseIn) {
  const nxt = nextStep();
  const preview = S.preview ? `<div class="preview-banner">${icon('eye', 'sm')} ${t('previewBanner')} <button data-act="exit-preview">${t('exitPreview')}</button></div>` : '';
  const innerShell = `<div class="shell ${immersive ? 'immersive' : ''}">
      <aside class="sidebar" aria-label="Main">
        <a class="brand" href="#/" aria-label="LeadQuest">${brandLockup()}<div class="brand-sub">${t('brandSub')}</div></a>
        <nav class="nav">
          ${NAV.map(([k, href, ic]) => `<a href="${href}" data-key="${k}" data-tour="nav-${k}" class="${active === k ? 'active' : ''}" ${active === k ? 'aria-current="page"' : ''}>${icon(ic)}<span>${t('nav_' + k)}</span>${k === 'simulations' && nxt?.kind === 'sim' ? '<span class="badge-dot">1</span>' : ''}</a>`).join('')}
        </nav>
        <div class="sidebar-foot">${sidebarFoot()}</div>
      </aside>
      <div class="main">
        <header class="topbar">
          <a class="m-brand" href="#/" aria-label="LeadQuest">${pictomark(34)}</a>
          ${immersive ? `<a class="brand-inline" href="#/office">${brandLockup()}</a>` : ''}
          <div class="topbar-res">${topbarResources()}</div>
          <div class="spacer"></div>
          <div class="row topbar-right">${topbarRight()}</div>
        </header>
        <main id="view" tabindex="-1"></main>
      </div>
    </div>
    <nav class="bottom-nav" aria-label="Mobile">
      ${NAV.filter(([k]) => MOBILE_NAV.includes(k)).map(([k, href, ic]) => `<a href="${href}" class="${active === k ? 'active' : ''}">${icon(ic)}<span>${t('navShort_' + k)}</span></a>`).join('')}
    </nav>`;
  app.innerHTML = immersive
    ? `${preview}${innerShell}`
    : `${preview}<div class="monitor-stage">${officeBackdropSvg()}<div class="monitor-unit ${riseIn ? 'monitor-enter' : ''}"><div class="monitor-wrap"><div class="monitor-screen">${innerShell}</div><div class="monitor-chin"><span class="chin-brand">${t('monitorLabel')}</span><span class="chin-logo">${wordmark()}</span><span class="chin-right"><a class="chin-office" href="#/office">${icon('building', 'sm')} ${t('backToOffice')}</a><span class="chin-led" aria-hidden="true"></span></span></div></div><div class="monitor-stand" aria-hidden="true"></div></div></div>`;
  bindChrome();
  if (S.lastResEvent && (Date.now() - S.lastResEvent.at < 700) && S.lastResEvent.animatedOn !== location.hash) {
    const ev = S.lastResEvent; S.lastResEvent = null;
    requestAnimationFrame(() => animateHeaderResources(ev));
  }
}

// Each kind of notification has its own colour (rarity colours for achievements, resource colours for the rest).
const NOTIF = { achievement: { icon: 'trophy' }, level: { icon: 'crown' }, depth: { icon: 'layers' }, streak: { icon: 'bolt' },
  task: { icon: 'clipboard' }, missed: { icon: 'clock' }, hr: { icon: 'users' }, info: { icon: 'bell' } };
const NOTIF_ORDER = ['achievement', 'level', 'depth', 'streak', 'task', 'missed', 'hr', 'info'];
function notifKind(n) {
  if (NOTIF[n.kind] && n.kind !== 'info') return n.kind;
  const en = (n.text?.en || n.text || '').toLowerCase(); // older notifications were saved without a kind
  if (en.startsWith('achievement')) return 'achievement';
  if (en.startsWith('level')) return 'level';
  if (en.startsWith('depth')) return 'depth';
  if (en.includes('streak')) return 'streak';
  if (en.startsWith('new task')) return 'task';
  if (en.startsWith('task missed')) return 'missed';
  if (en.startsWith('hr ')) return 'hr';
  return 'info';
}
function notifRow(n) {
  const k = notifKind(n);
  const ach = k === 'achievement' ? settings().achievements.find(a => (n.text?.en || '').endsWith(a.title.en)) : null;
  const tier = k === 'achievement' ? ` tier-${n.rarity || ach?.rarity || 'common'}` : '';
  return `<div class="notif notif-${k}${tier} ${n.read ? '' : 'unread'}"><span class="notif-ico">${icon(n.icon || ach?.icon || NOTIF[k].icon, 'sm')}</span>
    <div style="min-width:0;flex:1"><div class="notif-kind">${t('notif_' + k)}${tier ? ` · ${t('characterRarity_' + (n.rarity || ach?.rarity || 'common'))}` : ''}</div><div class="small">${esc(L(n.text))}</div><div class="tiny muted">${new Date(n.at).toLocaleString(S.lang)}</div></div>${n.read ? '' : '<span class="notif-dot"></span>'}</div>`;
}
export function openNotifications() {
  const list = S.p.notifications;
  const tasks = S.tasks;
  S.p.taskSeenInBell ||= {};
  const m = modal(`<div class="modal-body"><h2>${t('notifications')}</h2>
      <div class="upper" style="margin:14px 0 8px">${t('tasksFromHr')}</div>
      <div class="stack">${tasks.length ? [...tasks].sort((a, b) => (a.state === 'open' ? 0 : 1) - (b.state === 'open' ? 0 : 1)).map(taskCard).join('') : `<p class="small muted">${t('noTasks')}</p>`}</div>
      <div class="upper" style="margin:20px 0 4px">${t('updates')}</div>
      ${list.length ? `<div class="notif-legend">${NOTIF_ORDER.filter(k => list.some(n => notifKind(n) === k)).map(k => `<span class="notif-pill notif-${k}">${icon(NOTIF[k].icon, 'sm')} ${t('notif_' + k)}</span>`).join('')}</div>
        <div class="notif-list">${list.slice(0, 15).map(notifRow).join('')}</div>` : `<p class="small muted">${t('noNotifications')}</p>`}</div>
      <div class="modal-foot"><button class="btn primary" data-close>${t('close')}</button></div>`,
    { onClose: () => { list.forEach(n => { n.read = true; }); tasks.forEach(x => { S.p.taskSeenInBell[x.id] = true; }); save(); refreshChrome(); } });
  m.el.querySelectorAll('[data-task]').forEach(b => { b.onclick = () => { m.close(); openTask(b.dataset.task, () => route()); }; });
}

function bindChrome() {
  bindThemeSwitch();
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
      </div></div>
      <div class="modal-foot"><a class="btn primary" href="#/wardrobe" data-close>${icon('hanger')} ${t('nav_wardrobe')}</a><a class="btn" href="#/settings" data-close>${icon('settings')} ${t('nav_settings')}</a>${sessionStorage.getItem('lq.admin') ? `<a class="btn" href="#/admin" data-close>${icon('sliders')} ${t('adminArea')}</a>` : ''}${S.user ? `<button class="btn danger" data-act="signout">${icon('logout')} ${t('signOut')}</button>` : ''}</div>`);
    const so = m.el.querySelector('[data-act="signout"]'); if (so) so.onclick = signOut;
  };
}

boot().catch(err => {
  console.error(err);
  document.getElementById('app').innerHTML = `<div class="onb"><div class="onb-card"><h2>LeadQuest could not start</h2><p class="muted">${esc(err.message)}</p><p class="muted small">Is the server running? Try <code>make run</code>.</p></div></div>`;
});
