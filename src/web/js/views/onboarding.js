import { S, save, L, topics, track } from '../state.js';
import { t, setLang } from '../i18n.js';
import { icon } from '../icons.js';
import { esc, mentorAvatar, $ } from '../ui.js';
import { go } from '../app.js';
import { characterState } from '../character.js';

export function render(app) {
  const pr = S.p.profile;
  pr.experience ||= 'first';
  pr.format ||= 'read';
  pr.priorities ||= [];
  const pill = (key, v, label, ic) => `<button type="button" class="pill ${pr[key] === v ? 'on' : ''}" data-k="${key}" data-v="${v}" role="radio" aria-checked="${pr[key] === v}">${ic ? icon(ic, 'sm') : ''}${esc(label)}</button>`;
  function draw() {
    app.innerHTML = `<div class="onb"><form class="onb-card onb-single" id="onb">
      <div class="onb-banner"><div class="row" style="gap:16px">${mentorAvatar(68, { bob: true })}<div><div class="upper">${t('onbKicker')}</div><h1 style="margin:2px 0 0">${t('onbWelcome')}</h1><div class="small muted" style="margin-top:4px">${t('onbOneScreen')}</div></div></div></div>
      <div class="onb-body">
      <div class="onb-grid">
        <div class="field"><label for="nm">${t('q_name')}</label><input id="nm" class="input" value="${esc(pr.name)}" placeholder="Alex" autocomplete="given-name" required></div>
        <div class="field"><label>${t('language')}</label><div class="pills" role="radiogroup"><button type="button" class="pill ${S.lang === 'en' ? 'on' : ''}" data-lang="en">English</button><button type="button" class="pill ${S.lang === 'cs' ? 'on' : ''}" data-lang="cs">Čeština</button></div></div>
      </div>
      <div class="field"><label>${t('q_experience')}</label><div class="pills" role="radiogroup">${pill('experience', 'first', t('exp_first'), 'sprout')}${pill('experience', 'some', t('exp_some'), 'users')}${pill('experience', 'experienced', t('exp_experienced'), 'crown')}</div></div>
      <div class="field"><label>${t('q_priorities_short')}</label><div class="pills">${topics().map(tp => `<button type="button" class="pill ${pr.priorities.includes(tp.id) ? 'on' : ''}" data-topic="${tp.id}" aria-pressed="${pr.priorities.includes(tp.id)}">${icon(tp.icon, 'sm')}${esc(L(tp.title))}</button>`).join('')}</div></div>
      <div class="field"><label>${t('q_format')}</label><div class="pills" role="radiogroup">${pill('format', 'read', t('fmt_read'), 'book')}${pill('format', 'watch', t('fmt_watch'), 'play')}${pill('format', 'listen', t('fmt_listen'), 'headphones')}${pill('format', 'do', t('fmt_do'), 'flag')}</div></div>
      <p class="tiny muted" style="margin:0">${icon('info', 'sm')} ${t('mandatoryNote')}</p>
      <button class="btn primary lg" style="align-self:flex-start">${characterState().customized ? t('startJourney') : t('characterCustomize')} ${icon('arrowRight')}</button></div>
    </form></div>`;
    const nm = $('#nm', app);
    nm.oninput = () => { pr.name = nm.value; };
    app.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => { pr[b.dataset.k] = b.dataset.v; pr.name = nm.value; draw(); }; });
    app.querySelectorAll('[data-topic]').forEach(b => { b.onclick = () => { const v = b.dataset.topic; pr.name = nm.value; pr.priorities = pr.priorities.includes(v) ? pr.priorities.filter(x => x !== v) : [...pr.priorities, v].slice(-3); draw(); }; });
    app.querySelectorAll('[data-lang]').forEach(b => { b.onclick = () => { pr.name = nm.value; setLang(b.dataset.lang); S.p.lang = b.dataset.lang; draw(); }; });
    $('#onb', app).onsubmit = e => {
      e.preventDefault();
      pr.name = nm.value.trim(); if (!pr.name) return nm.focus();
      if (characterState().customized) {
        pr.onboarded = true;
        delete pr.characterPending;
        save();
        track('onboarded', {});
        go('#/');
      } else {
        pr.characterPending = true;
        save();
        go('#/character-creator');
      }
    };
    if (!pr.name) nm.focus();
  }
  draw();
}

// ---------- guided tour ----------
const MENU_TOUR = [
  ['nav-dashboard', 'tour_dashboard'], ['nav-journey', 'tour_journey'], ['nav-simulations', 'tour_sims'],
  ['nav-real', 'tour_real'], ['nav-library', 'tour_library'], ['nav-mentor', 'tour_mentor'],
  ['nav-achievements', 'tour_achievements'], ['resources', 'tour_resources'], ['xp', 'tour_xp'], ['lang', 'tour_lang'],
  ['continue', 'tour_continue'],
];

const OFFICE_TOUR = [
  ['computer', 'otour_computer'], ['door', 'otour_door'], ['whiteboard', 'otour_whiteboard'], ['panel', 'otour_panel'],
  ['viewtoggle', 'otour_view'], ['resources', 'tour_resources'], ['streak', 'otour_streak'], ['bell', 'otour_bell'],
];
export function tour(kind) {
  const TOUR = kind === 'office' ? OFFICE_TOUR : MENU_TOUR;
  let i = 0;
  const hole = document.createElement('div'); hole.className = 'tour-hole';
  const tip = document.createElement('div'); tip.className = 'tour-tip'; tip.setAttribute('role', 'dialog'); tip.setAttribute('aria-modal', 'true');
  const blocker = document.createElement('div'); blocker.style.cssText = 'position:fixed;inset:0;z-index:149';
  document.body.append(blocker, hole, tip);
  const end = () => {
    hole.remove(); tip.remove(); blocker.remove();
    document.removeEventListener('keydown', onKey);
    S.p.profile.tourDone = true;
    save();
    document.dispatchEvent(new Event('lq:overlay-closed'));
  };
  const onKey = e => { if (e.key === 'Escape') end(); if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); };
  document.addEventListener('keydown', onKey);
  function step(d) { i += d; if (i < 0) i = 0; if (i >= TOUR.length) return end(); show(); }
  function show() {
    const [sel, key] = TOUR[i];
    const el = document.querySelector(`[data-tour="${sel}"]`);
    const visible = el && el.offsetParent !== null && el.getBoundingClientRect().width > 0;
    const vw = window.innerWidth, vh = window.innerHeight;
    if (visible) {
      el.scrollIntoView({ block: 'nearest' });
      const r = el.getBoundingClientRect();
      Object.assign(hole.style, { left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px', opacity: 1 });
      let left = r.right + 18, top = r.top - 4;
      if (left + 330 > vw) { left = Math.max(16, Math.min(vw - 336, r.left)); top = r.bottom + 16; }
      if (top + 220 > vh) top = Math.max(16, r.top - 230);
      Object.assign(tip.style, { left: left + 'px', top: top + 'px' });
    } else {
      Object.assign(hole.style, { left: vw / 2 + 'px', top: vh / 2 + 'px', width: '0px', height: '0px' });
      Object.assign(tip.style, { left: Math.max(16, vw / 2 - 160) + 'px', top: vh / 2 - 110 + 'px' });
    }
    tip.innerHTML = `<div class="tiny muted">${t('tourStep', { a: i + 1, b: TOUR.length })}</div>
      <h3>${t(key + '_t')}</h3><p class="small" style="margin-bottom:14px">${t(key)}</p>
      <div class="row" style="justify-content:space-between"><button class="btn ghost sm" data-t="skip">${t('skipTour')}</button>
      <div class="row" style="gap:6px">${i ? `<button class="btn sm" data-t="prev">${icon('chevLeft', 'sm')}</button>` : ''}<button class="btn primary sm" data-t="next">${i === TOUR.length - 1 ? t('letsGo') : t('next')}</button></div></div>`;
    tip.querySelector('[data-t="skip"]').onclick = end;
    tip.querySelector('[data-t="next"]').onclick = () => step(1);
    const p = tip.querySelector('[data-t="prev"]'); if (p) p.onclick = () => step(-1);
    tip.querySelector('[data-t="next"]').focus();
  }
  show();
}
