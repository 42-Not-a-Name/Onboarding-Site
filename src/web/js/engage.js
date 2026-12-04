// Command Center extras: daily quests, "your first days" checklist, the cohort challenge
// and the visible personalisation note.
import { S, L, save, settings, dailyQuests, done, mission, allMissions, recommended, topic } from './state.js';
import { t } from './i18n.js';
import { icon } from './icons.js';
import { esc } from './ui.js';

/** A collapsible card: one summary line, details on demand (remembers open/closed per player). */
export function fold(key, summary, body, { open = false, cls = '' } = {}) {
  const isOpen = S.p.settings.folds?.[key] ?? open;
  return `<details class="fold ${cls}" data-fold="${key}" ${isOpen ? 'open' : ''}><summary>${summary}<span class="fold-chev">${icon('chevDown', 'sm')}</span></summary><div class="fold-body">${body}</div></details>`;
}
export function bindFolds(root) {
  root.querySelectorAll('details[data-fold]').forEach(d => {
    d.addEventListener('toggle', () => { (S.p.settings.folds ||= {})[d.dataset.fold] = d.open; save(); });
  });
}
/** Daily quests folded into one line: three dots and the reward. */
export function dailyFold({ open = false } = {}) {
  const qs = dailyQuests(); if (!qs.length) return '';
  const all = qs.every(q => q.done);
  const rw = settings().dailyQuests?.reward || {};
  const summary = `${icon('calendar', 'sm')}<b>${t('dq_title')}</b><span class="fold-dots" aria-label="${qs.filter(q => q.done).length}/${qs.length}">${qs.map(q => `<i class="${q.done ? 'on' : ''}"></i>`).join('')}</span><span class="chip ${all ? 'mint' : 'gold'} sm-chip">${all ? `${icon('check', 'sm')} ${t('dq_done')}` : `+${rw.xp || 0} XP`}</span>`;
  const body = qs.map(q => `<div class="dq-row ${q.done ? 'done' : ''}"><span class="dq-ico">${icon(q.done ? 'check' : q.icon, 'sm')}</span><span class="dq-text">${esc(L(q.title))}</span><span class="dq-count">${q.have}/${q.target}</span></div>`).join('')
    + `<div class="tiny muted" style="margin-top:6px">${all ? t('dq_comeBack') : t('dq_hint')}</div>`;
  return fold('daily', summary, body, { open, cls: `daily-fold ${all ? 'all-done' : ''}` });
}
export function dayOneItems() {
  const cfg = settings().dayOne?.items || [];
  const manual = S.p.dayOne || {};
  return cfg.map(it => ({ ...it, done: it.mission ? done(it.mission) || !!manual[it.id] : !!manual[it.id], auto: !!it.mission && !!mission(it.mission) }));
}
export function dayOneCard() {
  const items = dayOneItems(); if (!items.length || S.p.dayOneHidden) return '';
  const n = items.filter(i => i.done).length;
  if (n === items.length && S.p.dayOneCelebrated) return '';
  const summary = `${icon('flag', 'sm')}<b>${t('d1_title')}</b><span class="d1-mini"><i style="width:${100 * n / items.length}%"></i></span><b class="d1-count">${n}/${items.length}</b>`;
  const body = `<div class="row" style="justify-content:space-between;gap:8px"><div class="small muted">${t('d1_sub')}</div><button class="btn ghost sm" data-d1-hide>${t('d1_hide')}</button></div>
    <div class="d1-grid" style="margin-top:10px">${items.map(it => {
      const href = it.mission && mission(it.mission) ? `#/mission/${it.mission}` : it.link || '';
      return `<div class="d1-item ${it.done ? 'done' : ''}">
        ${it.auto ? `<span class="d1-check" title="${t('d1_auto')}">${icon(it.done ? 'check' : it.icon, 'sm')}</span>` : `<button class="d1-check" data-d1="${it.id}" aria-pressed="${it.done}" aria-label="${esc(L(it.title))}">${icon(it.done ? 'check' : it.icon, 'sm')}</button>`}
        ${href ? `<a href="${href}">${esc(L(it.title))}</a>` : `<span>${esc(L(it.title))}</span>`}</div>`;
    }).join('')}</div>
    ${n === items.length ? `<div class="d1-celebrate">${icon('spark', 'sm')} ${t('d1_allDone')} <button class="btn sm" data-d1-celebrated>${t('close')}</button></div>` : ''}`;
  return `<section class="card day-one fold-card" aria-label="${t('d1_title')}">${fold('dayone', summary, body, { open: n === 0 })}</section>`;
}
export function bindDayOne(root, rerender) {
  root.querySelectorAll('[data-d1]').forEach(b => { b.onclick = () => { const m = (S.p.dayOne ||= {}); m[b.dataset.d1] = !m[b.dataset.d1]; save(); rerender(); }; });
  const h = root.querySelector('[data-d1-hide]'); if (h) h.onclick = () => { S.p.dayOneHidden = true; save(); rerender(); };
  const c = root.querySelector('[data-d1-celebrated]'); if (c) c.onclick = () => { S.p.dayOneCelebrated = true; save(); rerender(); };
}

/** Everyone onboarding together: the cohort's XP this week against a shared goal (no ranking). */
export function cohortCard(lb) {
  const c = lb?.cohort; if (!c) return '';
  const pct = Math.min(100, Math.round(100 * c.weekXp / c.goal));
  const mine = (lb.week || []).find(r => r.me)?.weekXp || 0;
  return `<div class="card cohort-card"><div class="card-head"><h3>${icon('users', 'sm')} ${t('co_title')}</h3><span class="small muted">${c.members} ${t('co_leaders')}</span></div>
    <div class="row" style="justify-content:space-between;align-items:baseline"><b style="font-size:22px">${c.weekXp.toLocaleString()} <span class="small muted">/ ${c.goal.toLocaleString()} XP</span></b><span class="small">${pct}%</span></div>
    <div class="cohort-bar"><i style="width:${pct}%"></i>${mine ? `<em style="width:${Math.min(100, 100 * mine / c.goal)}%"></em>` : ''}</div>
    <div class="tiny muted" style="margin-top:6px">${mine ? t('co_you', { xp: mine }) : t('co_join')} · ${t('co_sub')}</div></div>`;
}

/** Makes the questionnaire's effect visible: which side missions were added and why. */
export function personalNote() {
  const pr = S.p.profile;
  const recs = allMissions().filter(recommended);
  if (!recs.length) return '';
  const why = [pr.experience === 'first' ? t('pn_first') : pr.experience === 'experienced' ? t('pn_exp') : t('pn_some'),
    ...(pr.priorities || []).slice(0, 2).map(id => L(topic(id)?.title)).filter(Boolean)].join(', ');
  return `<div class="personal-note">${icon('star', 'sm')}<span>${t('pn_text', { why: esc(why), n: recs.length })}</span>
    <span class="pn-list">${recs.slice(0, 3).map(m => `<a class="chip" href="#/mission/${m.id}">${esc(L(m.title))}</a>`).join('')}</span></div>`;
}
