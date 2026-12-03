import { registerNavigation } from './navigation.js';
import { S, loadProgress, save, L, levelProgress, rankOf, journeyStats, nextStep, RES, RES_ICON, resColor, cap } from './state.js';
import { t, setLang } from './i18n.js';
import { icon } from './icons.js';
import { $, esc, avatar, brandMark, ring, modal } from './ui.js';
import * as onboarding from './views/onboarding.js';
import * as dashboard from './views/dashboard.js';
import * as journey from './views/journey.js';
import * as missionView from './views/mission.js';
import * as simView from './views/sim.js';
import * as pages from './views/pages.js';
import * as mentor from './views/mentor.js';
import * as admin from './views/admin.js';

const NAV = [
  ['dashboard', '#/', 'home'],
  ['journey', '#/journey', 'map'],
  ['simulations', '#/simulations', 'controller'],
  ['real', '#/real', 'flag'],
  ['library', '#/library', 'library'],
  ['mentor', '#/mentor', 'assistant'],
  ['achievements', '#/achievements', 'trophy'],
  ['settings', '#/settings', 'settings'],
];
const MOBILE_NAV = ['dashboard', 'journey', 'simulations', 'mentor', 'achievements'];

let cleanup = null;

async function boot() {
  S.preview = sessionStorage.getItem('lq.preview') === '1';
  const headers = S.preview ? { authorization: 'Bearer ' + sessionStorage.getItem('lq.admin') } : {};
  const jid = sessionStorage.getItem('lq.journey') || 'new-leader';
  const res = await fetch(`/api/bootstrap?journey=${encodeURIComponent(jid)}${S.preview ? '&preview=1' : ''}`, { headers });
  if (!res.ok) { sessionStorage.removeItem('lq.preview'); location.reload(); return; }
  S.data = await res.json();
  loadProgress();
  setLang(S.p.lang || S.data.settings.app?.defaultLanguage || 'en');
  document.body.classList.toggle('reduce-motion', !!S.p.settings.reduceMotion);
  window.addEventListener('hashchange', route);
  route();
}

export function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }

export function changeLang(lang) {
  setLang(lang); S.p.lang = lang; save(); route();
}

function parse() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, query] = h.split('?');
  return { parts: path.split('/').filter(Boolean), q: new URLSearchParams(query || '') };
}

function route() {
  cleanup?.(); cleanup = null;
  window.speechSynthesis?.cancel();
  const { parts, q } = parse();
  const app = $('#app');
  if (parts[0] === 'admin') { cleanup = admin.render(app, parts.slice(1), q); return; }
  if (!S.p.profile.onboarded) { cleanup = onboarding.render(app); return; }

  const name = parts[0] || 'dashboard';
  const views = {
    dashboard: [dashboard, 'dashboard'], journey: [journey, 'journey'], mission: [missionView, 'journey'],
    sim: [simView, 'simulations'], simulations: [pages, 'simulations'], real: [pages, 'real'],
    library: [pages, 'library'], mentor: [mentor, 'mentor'], achievements: [pages, 'achievements'], settings: [pages, 'settings'],
  };
  const [mod, active] = views[name] || views.dashboard;
  shell(app, active, name);
  const main = $('#view');
  main.className = 'content' + (['journey', 'sim'].includes(name) ? ' wide' : '');
  cleanup = mod.render(main, { name, parts: parts.slice(1), q }) || null;
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
  if (!S.p.profile.tourDone && name === 'dashboard') setTimeout(() => onboarding.tour(), 400);
}

export function refreshChrome() {
  const { parts } = parse();
  const active = $('.nav a.active')?.dataset.key || 'dashboard';
  const holder = $('.shell');
  if (!holder) return;
  $('.sidebar-foot').innerHTML = sidebarFoot();
  $('.topbar-right').innerHTML = topbarRight();
  bindChrome();
  void parts; void active;
}

function sidebarFoot() {
  const lp = levelProgress();
  return `<div class="me" data-href="#/achievements" data-tour="profile" tabindex="0" role="link" aria-label="${t('nav_achievements')}">
      ${avatar(S.p.profile.name || 'Leader', 40)}
      <div style="min-width:0;flex:1">
        <div class="me-name">${esc(S.p.profile.name || 'Leader')}</div>
        <div class="me-rank">${esc(rankOf())} · ${t('lvl')} ${lp.n}</div>
        <div class="lvl-bar"><i style="width:${lp.pct}%"></i></div>
      </div>
    </div>`;
}
function topbarRight() {
  const js = journeyStats();
  const unread = S.p.notifications.filter(n => !n.read).length;
  return `
    <div class="res-pills" data-tour="resources" role="group" aria-label="${t('resources3')}">${RES.map(r => `<a class="res-pill" href="#/journey?res=${r}" title="${t('m_' + r)}: ${S.p.res[r]}% (${t('capShort')} ${cap()}%)" style="color:${resColor(r)};text-decoration:none">${icon(RES_ICON[r])}${S.p.res[r]}%</a>`).join('')}</div>
    <div class="journey-pill" data-tour="completion" title="${t('journeyCompletion')}">${ring(js.pct, 30)}<span class="txt"><b style="color:var(--text)">${js.pct}%</b> ${t('journeyShort')}</span></div>
    <div class="xp-pill" data-tour="xp"><svg class="hex" viewBox="0 0 24 24"><polygon points="12,1.5 21.5,7 21.5,17 12,22.5 2.5,17 2.5,7" fill="#1C6B51" stroke="#78FAAE" stroke-width="1.5"/><text x="12" y="15.5" text-anchor="middle" font-size="8" font-weight="800" fill="#78FAAE" font-family="Inter,sans-serif">XP</text></svg>${S.p.xp.toLocaleString()}<span class="lbl muted" style="font-weight:500"> XP</span></div>
    <div class="lang-switch" data-tour="lang" role="group" aria-label="Language">
      <button data-lang="en" class="${S.lang === 'en' ? 'on' : ''}" aria-pressed="${S.lang === 'en'}">EN</button>
      <button data-lang="cs" class="${S.lang === 'cs' ? 'on' : ''}" aria-pressed="${S.lang === 'cs'}">CZ</button>
    </div>
    <button class="icon-btn" data-act="notif" aria-label="${t('notifications')}">${icon('bell')}${unread ? '<span class="dot"></span>' : ''}</button>
    <button class="icon-btn" data-act="profile" aria-label="${t('profileMenu')}" style="padding:0;overflow:hidden">${avatar(S.p.profile.name || 'Leader', 36)}</button>`;
}

function shell(app, active, name) {
  const crumbs = { dashboard: t('nav_dashboard'), journey: t('nav_journey'), mission: t('nav_journey'), sim: t('nav_simulations'),
    simulations: t('nav_simulations'), real: t('nav_real'), library: t('nav_library'), mentor: t('nav_mentor'),
    achievements: t('nav_achievements'), settings: t('nav_settings') }[name];
  const nxt = nextStep();
  app.innerHTML = `
    ${S.preview ? `<div class="preview-banner">${icon('eye', 'sm')} ${t('previewBanner')} <button data-act="exit-preview">${t('exitPreview')}</button></div>` : ''}
    <div class="shell">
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
          <div class="crumbs">${esc(L(S.data.journey.title))} ${icon('chevRight', 'sm')} <b>${esc(crumbs)}</b></div>
          <div class="spacer"></div>
          <div class="row topbar-right" style="gap:10px">${topbarRight()}</div>
        </header>
        <main id="view" tabindex="-1"></main>
      </div>
    </div>
    <nav class="bottom-nav" aria-label="Mobile">
      ${NAV.filter(([k]) => MOBILE_NAV.includes(k)).map(([k, href, ic]) => `<a href="${href}" class="${active === k ? 'active' : ''}">${icon(ic)}<span>${t('navShort_' + k)}</span></a>`).join('')}
    </nav>`;
  bindChrome();
}

function bindChrome() {
  document.querySelectorAll('[data-lang]').forEach(b => { b.onclick = () => changeLang(b.dataset.lang); });
  const me = $('.me'); if (me) { me.onclick = () => go('#/achievements'); me.onkeydown = e => { if (e.key === 'Enter') go('#/achievements'); }; }
  const ex = $('[data-act="exit-preview"]'); if (ex) ex.onclick = () => { sessionStorage.removeItem('lq.preview'); location.hash = '#/admin'; location.reload(); };
  const nb = $('[data-act="notif"]');
  if (nb) nb.onclick = () => {
    const list = S.p.notifications;
    modal(`<div class="modal-body"><h2>${t('notifications')}</h2>${list.length ? list.map(n => `<div class="row" style="padding:10px 0;border-bottom:1px solid var(--line)">${icon(n.read ? 'bell' : 'spark')}<div><div>${esc(L(n.text))}</div><div class="tiny muted">${new Date(n.at).toLocaleString(S.lang)}</div></div></div>`).join('') : `<p class="muted">${t('noNotifications')}</p>`}</div><div class="modal-foot"><button class="btn primary" data-close>${t('close')}</button></div>`,
      { onClose: () => { list.forEach(n => { n.read = true; }); save(); refreshChrome(); } });
  };
  const pb = $('[data-act="profile"]');
  if (pb) pb.onclick = () => {
    const pr = S.p.profile;
    const m = modal(`<div class="modal-body"><div class="row">${avatar(pr.name || 'Leader', 56)}<div><h2 style="margin:0">${esc(pr.name)}</h2><div class="mint small">${esc(rankOf())} · ${t('lvl')} ${levelProgress().n}</div></div></div>
      <div class="divider"></div>
      <div class="stack small">
        <div class="row" style="justify-content:space-between"><span class="muted">${t('q_experience')}</span><b>${esc(t('exp_' + pr.experience))}</b></div>
        <div class="row" style="justify-content:space-between"><span class="muted">${t('q_dept')}</span><b>${esc(t('dept_' + pr.dept))}</b></div>
        <div class="row" style="justify-content:space-between"><span class="muted">${t('q_format')}</span><b>${esc(t('fmt_' + pr.format))}</b></div>
      </div></div>
      <div class="modal-foot"><a class="btn" href="#/settings" data-close>${icon('settings')} ${t('nav_settings')}</a><button class="btn" data-act="tour">${icon('compass')} ${t('replayTour')}</button><a class="btn" href="#/admin" data-close>${icon('sliders')} ${t('adminArea')}</a></div>`);
    m.el.querySelector('[data-act="tour"]').onclick = () => { m.close(); go('#/'); setTimeout(() => onboarding.tour(), 300); };
  };
}

registerNavigation({ route, changeLang, refreshChrome });
boot().catch(err => {
  console.error(err);
  document.getElementById('app').innerHTML = `<div class="onb"><div class="onb-card"><h2>LeadQuest could not start</h2><p class="muted">${esc(err.message)}</p><p class="muted small">Is the server running? Try <code>make run</code>.</p></div></div>`;
});
