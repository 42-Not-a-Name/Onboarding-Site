import { S, save, L, topics, recommended, track } from '../state.js';
import { t, setLang } from '../i18n.js';
import { icon } from '../icons.js';
import { esc, brandMark, mentorAvatar, $ } from '../ui.js';
import { go } from '../navigation.js';

const SKILL_AREAS = ['team', 'communication', 'hr', 'finance', 'digital', 'legal'];
const LEVELS = ['beginner', 'advanced', 'pro'];

export function render(app) {
  let step = 0;
  const pr = S.p.profile;
  const steps = ['welcome', 'experience', 'skills', 'dept', 'priorities', 'format', 'ready'];

  const canNext = () => ({
    welcome: pr.name.trim().length > 0,
    experience: !!pr.experience,
    skills: SKILL_AREAS.every(a => pr.skills[a]),
    dept: !!pr.dept,
    priorities: pr.priorities.length > 0,
    format: !!pr.format,
    ready: true,
  }[steps[step]]);

  function choiceGrid(key, options, multi = false) {
    return `<div class="choice-grid" role="${multi ? 'group' : 'radiogroup'}">${options.map(([v, title, sub]) => {
      const on = multi ? pr[key].includes(v) : pr[key] === v;
      return `<button class="choice ${on ? 'on' : ''}" data-k="${key}" data-v="${v}" role="${multi ? 'checkbox' : 'radio'}" aria-checked="${on}"><b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</button>`;
    }).join('')}</div>`;
  }

  function body() {
    switch (steps[step]) {
      case 'welcome': return `
        <div class="row" style="gap:16px;margin-bottom:18px">${mentorAvatar(84, { bob: true })}<div><div class="upper">${t('onbKicker')}</div><h1 style="margin:0">${t('onbWelcome')}</h1><div class="small muted" style="margin-top:4px">${t('onbMentorHi')}</div></div></div>
        <p class="muted">${t('onbIntro')}</p>
        <div class="field" style="margin-top:18px"><label for="nm">${t('q_name')}</label><input id="nm" class="input" value="${esc(pr.name)}" placeholder="Alex" autocomplete="given-name"></div>
        <div class="field" style="margin-top:14px"><label>${t('language')}</label><div class="seg"><button data-lang="en" class="${S.lang === 'en' ? 'on' : ''}">English</button><button data-lang="cs" class="${S.lang === 'cs' ? 'on' : ''}">Čeština</button></div></div>`;
      case 'experience': return `<h2>${t('q_experience')}</h2><p class="muted">${t('q_experience_sub')}</p>` + choiceGrid('experience', [
        ['first', t('exp_first'), t('exp_first_sub')], ['some', t('exp_some'), t('exp_some_sub')], ['experienced', t('exp_experienced'), t('exp_experienced_sub')]]);
      case 'skills': return `<h2>${t('q_skills')}</h2><p class="muted">${t('q_skills_sub')}</p>
        <div style="margin-top:10px">${SKILL_AREAS.map(a => {
          const tp = topics().find(x => x.id === a);
          return `<div class="skill-row"><span>${esc(L(tp?.title) || a)}</span><div class="seg" role="radiogroup" aria-label="${esc(L(tp?.title))}">${LEVELS.map(l => `<button data-skill="${a}" data-v="${l}" class="${pr.skills[a] === l ? 'on' : ''}" role="radio" aria-checked="${pr.skills[a] === l}">${t('skill_' + l)}</button>`).join('')}</div></div>`;
        }).join('')}</div>`;
      case 'dept': return `<h2>${t('q_dept')}</h2><p class="muted">${t('q_dept_sub')}</p>` + choiceGrid('dept', [
        ['production', t('dept_production'), t('dept_production_sub')], ['technical', t('dept_technical'), t('dept_technical_sub')],
        ['admin', t('dept_admin'), t('dept_admin_sub')], ['it', t('dept_it'), t('dept_it_sub')], ['other', t('dept_other'), '']]);
      case 'priorities': return `<h2>${t('q_priorities')}</h2><p class="muted">${t('q_priorities_sub')}</p>` +
        choiceGrid('priorities', topics().map(tp => [tp.id, L(tp.title), L(tp.description)]), true);
      case 'format': return `<h2>${t('q_format')}</h2><p class="muted">${t('q_format_sub')}</p>` + choiceGrid('format', [
        ['read', t('fmt_read'), t('fmt_read_sub')], ['watch', t('fmt_watch'), t('fmt_watch_sub')],
        ['listen', t('fmt_listen'), t('fmt_listen_sub')], ['do', t('fmt_do'), t('fmt_do_sub')]]);
      case 'ready': {
        const recs = (S.data.journey.missions || []).filter(recommended);
        const focus = topics().filter(tp => pr.priorities.includes(tp.id) || pr.skills[tp.id] === 'beginner');
        return `<div class="row" style="gap:14px;align-items:center">${mentorAvatar(64, { bob: true })}<div class="upper mint">${t('onbReadyKicker')}</div></div><h1>${t('onbReady', { name: esc(pr.name) })}</h1>
          <p class="muted">${t('onbReadySub')}</p>
          <div class="grid" style="grid-template-columns:1fr 1fr;margin-top:16px">
            <div class="card flat"><div class="upper">${t('focusTopics')}</div><div class="stack" style="margin-top:10px">${focus.length ? focus.map(tp => `<div class="row small">${icon(tp.icon, 'sm')} ${esc(L(tp.title))}</div>`).join('') : `<span class="muted small">—</span>`}</div></div>
            <div class="card flat"><div class="upper">${t('sideMissionsForYou')}</div><div class="stack" style="margin-top:10px">${recs.length ? recs.map(m => `<div class="row small">${icon('star', 'sm')} ${esc(L(m.title))}</div>`).join('') : `<span class="muted small">${t('noRecs')}</span>`}</div></div>
          </div>
          <p class="small muted" style="margin-top:14px">${icon('info', 'sm')} ${t('mandatoryNote')}</p>`;
      }
    }
    return '';
  }

  function draw() {
    app.innerHTML = `<div class="onb"><div class="onb-card">
      <div class="onb-steps" aria-hidden="true">${steps.map((_, i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>
      <div class="sr-only" aria-live="polite">${t('stepOf', { a: step + 1, b: steps.length })}</div>
      <div id="onb-body">${body()}</div>
      <div class="row" style="justify-content:space-between;margin-top:22px">
        <button class="btn ghost" data-act="back" ${step === 0 ? 'style="visibility:hidden"' : ''}>${icon('chevLeft')} ${t('back')}</button>
        <button class="btn primary ${step === steps.length - 1 ? 'lg' : ''}" data-act="next" ${canNext() ? '' : 'disabled'}>${step === steps.length - 1 ? t('startJourney') : t('next')} ${icon('arrowRight')}</button>
      </div></div></div>`;
    const nm = $('#nm', app);
    if (nm) { nm.oninput = () => { pr.name = nm.value; $('[data-act="next"]', app).disabled = !canNext(); }; nm.onkeydown = e => { if (e.key === 'Enter' && canNext()) next(); }; nm.focus(); }
    app.querySelectorAll('[data-lang]').forEach(b => { b.onclick = () => { setLang(b.dataset.lang); S.p.lang = b.dataset.lang; draw(); }; });
    app.querySelectorAll('.choice').forEach(b => {
      b.onclick = () => {
        const { k, v } = b.dataset;
        if (Array.isArray(pr[k])) {
          pr[k] = pr[k].includes(v) ? pr[k].filter(x => x !== v) : [...pr[k], v].slice(-3);
        } else pr[k] = v;
        draw();
      };
    });
    app.querySelectorAll('[data-skill]').forEach(b => { b.onclick = () => { pr.skills[b.dataset.skill] = b.dataset.v; draw(); }; });
    $('[data-act="back"]', app).onclick = () => { step = Math.max(0, step - 1); draw(); };
    $('[data-act="next"]', app).onclick = next;
  }
  function next() {
    if (!canNext()) return;
    if (step < steps.length - 1) { step++; draw(); return; }
    pr.onboarded = true; save();
    track('onboarded', {});
    go('#/');
  }
  draw();
}

// ---------- guided tour ----------
const TOUR = [
  ['nav-dashboard', 'tour_dashboard'], ['nav-journey', 'tour_journey'], ['nav-simulations', 'tour_sims'],
  ['nav-real', 'tour_real'], ['nav-library', 'tour_library'], ['nav-mentor', 'tour_mentor'],
  ['nav-achievements', 'tour_achievements'], ['resources', 'tour_resources'], ['xp', 'tour_xp'], ['completion', 'tour_completion'], ['lang', 'tour_lang'],
  ['continue', 'tour_continue'],
];

export function tour() {
  let i = 0;
  const hole = document.createElement('div'); hole.className = 'tour-hole';
  const tip = document.createElement('div'); tip.className = 'tour-tip'; tip.setAttribute('role', 'dialog'); tip.setAttribute('aria-modal', 'true');
  const blocker = document.createElement('div'); blocker.style.cssText = 'position:fixed;inset:0;z-index:149';
  document.body.append(blocker, hole, tip);
  const end = () => { hole.remove(); tip.remove(); blocker.remove(); document.removeEventListener('keydown', onKey); S.p.profile.tourDone = true; save(); };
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
