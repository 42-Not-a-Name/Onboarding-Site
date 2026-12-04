import { setTheme, themePref, C } from '../theme.js';
import { S, L, topics, topic, missionsOf, missionState, simOf, simState, done, xpFor, minutesOf, settings, metric, save, resetProgress, lesson, mission, resource, topicProgress, levelProgress, rankOf, nextRank, xpForLevel, journeyStats, depths, completeMission, completeSim, RES, RES_ICON, simRequirements, depthOf } from '../state.js';
import { t } from '../i18n.js';
import { icon, TYPE_ICON } from '../icons.js';
import { esc, $, hexBadge, tierBadge, toast, avatar, modal, gainChips, mentorAvatar } from '../ui.js';
import { streakNow, syncNow, RARITIES, rarityOf, maxDepth, levelOf, grantReward, checkAchievements, today, earnedAchievements, playerTitle } from '../state.js';
import { go, changeLang, setViewMode, signOut, refreshChrome } from '../app.js';
import { knowledgeTest, knowledgeSummary } from '../knowledge.js';
import { playerPortrait } from '../character.js';
import { selfAssessment, resultsHtml } from '../selfcheck.js';

export function render(el, ctx) {
  return ({ simulations, real, library, achievements, leaderboard, settings: settingsPage })[ctx.name](el, ctx);
}

function simulations(el) {
  const list = topics().filter(simOf);
  el.innerHTML = `<h1>${t('nav_simulations')}</h1><p class="muted">${t('simsIntro')}</p>
    <div class="lib-grid" style="grid-template-columns:repeat(auto-fill,minmax(320px,1fr));margin-top:18px">${list.map(tp => {
      const s = simOf(tp); const st = simState(tp); const rec = S.p.sims[s.id];
      return `<a class="card lib-item ${st === 'current' ? 'glow' : ''}" href="#/sim/${s.id}" style="text-decoration:none;color:inherit">
        <div class="row" style="justify-content:space-between"><svg width="54" height="54" viewBox="0 0 100 100"><rect x="6" y="6" width="88" height="88" rx="10" fill="${st === 'locked' ? C.locked : st === 'completed' ? C.box : C.electric}" stroke="${st === 'locked' ? C.lockedStroke : st === 'completed' ? C.box : C.emerald}" stroke-width="3"/><g transform="translate(30 30) scale(1.65)" fill="none" stroke="${st === 'locked' ? C.lockedText : st === 'completed' ? C.boxFg : C.emerald}" stroke-width="1.6">${icon(st === 'locked' ? 'lock' : 'controller').replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g></svg>
          <span class="chip status-flag ${st === 'completed' ? 'mint' : st === 'locked' ? '' : 'gold'}">${t('state_' + st)}</span></div>
        <div class="upper" style="color:var(--mint)">${t('depth')} ${depthOf(tp)} · ${esc(L(tp.title))}</div><h2 style="margin:0">${esc(L(s.title))}</h2><p class="small muted" style="margin:0">${esc(L(s.tagline))}</p>
        <div class="row wrap" style="gap:6px;margin-top:4px">${simRequirements(s).map(x => x.kind === 'res' ? `<span class="res-chip ${x.r}">${icon(RES_ICON[x.r])}<b class="res-num">${x.have}/${x.need}</b><span class="res-lbl">${t('m_' + x.r)}</span></span>` : `<span class="res-chip" style="background:var(--bg-2);border:1.5px solid var(--line-2);color:${x.ok ? 'var(--mint)' : 'var(--text-2)'}">${icon('book')}<b class="res-num">${x.have}/${x.need}</b></span>`).join('')}</div>
        <div class="row small muted" style="gap:14px;margin-top:auto">${icon('clock', 'sm')} ${s.minutes} min ${rec ? `<span>${t('attempts')}: ${rec.attempts}</span>` : ''}</div></a>`;
    }).join('')}
    <div class="card flat lib-item" style="border-style:dashed">${mentorAvatar(48)}<h3 style="margin:0">${t('moreSimsSoon')}</h3><p class="small muted" style="margin:0">${t('moreSimsSoonSub')}</p></div></div>`;
}

function real(el) {
  const all = topics().flatMap(tp => missionsOf(tp.id).filter(m => m.type === 'real'));
  const doneN = all.filter(m => done(m.id)).length;
  el.innerHTML = `<div class="row wrap" style="justify-content:space-between"><div><h1>${t('nav_real')}</h1><p class="muted" style="margin:0">${t('realIntro')}</p></div><span class="chip mint">${doneN}/${all.length} ${t('completedLower')}</span></div>
    <div class="stack" style="margin-top:18px">${all.map(m => {
      const st = missionState(m); const c = S.p.completed[m.id];
      return `<a class="card lib-item real-card" href="#/mission/${m.id}" style="${st === 'locked' ? 'opacity:.6' : ''}">
        <div class="row" style="align-items:center;gap:14px;flex:1;min-width:0">
          <div class="type-ico" style="${st === 'completed' ? '' : st === 'locked' ? 'background:var(--bg-2);color:var(--text-2)' : ''}">${icon(st === 'locked' ? 'lock' : st === 'completed' ? 'check' : 'flag')}</div>
          <div style="flex:1;min-width:0"><div class="upper">${esc(L(topic(m.topic).title))}</div><b style="font-size:16px">${esc(L(m.title))}</b><div class="small muted" style="margin-top:2px">${esc(L(m.description))}</div>
          ${c?.note ? `<div class="small" style="margin-top:8px;padding:8px 10px;background:var(--bg-2);border-radius:6px">“${esc(c.note)}” <span class="tiny muted">· ${esc(c.date || '')}</span></div>` : ''}</div>
        </div>
        <div class="real-rewards">
          <div class="real-chips">${gainChips(m)}</div>
          <div class="row" style="gap:10px">${st === 'completed' ? '' : `<span class="gold xp-tag">+${xpFor(m)} XP</span>`}<span class="chip status-flag ${st === 'completed' ? 'mint' : st === 'locked' ? 'lock' : 'gold'}">${t('state_' + st)}</span></div>
        </div></a>`;
    }).join('')}</div>`;
}

function library(el, { q }) {
  const kinds = ['all', 'article', 'video', 'audio', 'policy', 'contact', 'tool'];
  let kind = q.get('kind') || 'all', topicF = 'all', query = q.get('q') || '';
  const items = [];
  for (const tp of topics()) for (const m of missionsOf(tp.id)) {
    if (!['article', 'video', 'audio'].includes(m.type)) continue;
    const les = m.source && lesson(m.source);
    items.push({ kind: m.type, topic: tp.id, title: L(m.title), desc: L(m.description), href: `#/mission/${m.id}`, open: done(m.id) || missionState(m) !== 'locked', done: done(m.id),
      text: (les ? les.slides.map(s => s.narration.join(' ')).join(' ') : L(m.body) || '').toLowerCase(), ico: TYPE_ICON[m.type], minutes: minutesOf(m) });
  }
  for (const r of S.data.resources) items.push({ kind: r.kind === 'guide' ? 'article' : r.kind, topic: r.topic, title: L(r.title), desc: L(r.desc), where: L(r.where), open: true, essential: r.essential,
    text: '', ico: { policy: 'file', contact: 'user', tool: 'cpu', guide: 'book' }[r.kind] });
  const ks = knowledgeSummary();
  el.innerHTML = `<h1>${t('nav_library')}</h1><p class="muted">${t('libraryIntro')}</p>
    <div class="card kt-banner"><div class="kt-ico">${icon('target')}</div>
      <div class="kt-banner-text"><div class="upper">${t('kt_kicker')}</div><h2>${t('kt_title')}</h2><div class="small muted">${t('kt_bannerSub')}</div>
        <div class="tiny muted" style="margin-top:6px">${t('kt_meta', { q: ks.questions, m: ks.modules.length })}${ks.digestAt ? ` · ${t('kt_digest', { date: new Date(ks.digestAt).toLocaleDateString(S.lang) })}` : ''}${ks.best != null ? ` · ${t('kt_best', { pct: Math.round(ks.best * 100) })}` : ''} · ${t('kt_kioskHint')}</div></div>
      <div class="row wrap" style="gap:8px"><button class="btn" data-kt="choose">${icon('sliders', 'sm')} ${t('kt_choose')}</button><button class="btn primary" data-kt="quick" ${ks.questions ? '' : 'disabled'}>${t('kt_quickStart')} ${icon('arrowRight')}</button></div></div>
    <div class="row wrap" style="margin:16px 0">
      <div style="position:relative;flex:1;min-width:240px"><span style="position:absolute;left:12px;top:11px;color:var(--text-2)">${icon('search', 'sm')}</span><input class="input" id="q" placeholder="${t('searchLibrary')}" value="${esc(query)}" style="padding-left:36px" aria-label="${t('searchLibrary')}"></div>
      <select class="select" id="tf" style="width:auto" aria-label="${t('topic')}"><option value="all">${t('allTopics')}</option>${topics().map(tp => `<option value="${tp.id}">${esc(L(tp.title))}</option>`).join('')}</select>
    </div>
    <div class="seg" style="margin-bottom:18px;flex-wrap:wrap" role="group">${kinds.map(k => `<button data-k="${k}" class="${k === kind ? 'on' : ''}">${t('kind_' + k)}</button>`).join('')}</div>
    <div class="lib-grid" id="grid"></div>`;
  const draw = () => {
    const ql = query.toLowerCase();
    const list = items.filter(i => (kind === 'all' || i.kind === kind) && (topicF === 'all' || i.topic === topicF) &&
      (!ql || i.title.toLowerCase().includes(ql) || i.desc.toLowerCase().includes(ql) || i.text.includes(ql)));
    $('#grid', el).innerHTML = list.map(i => `<${i.href && i.open ? `a href="${i.href}"` : 'div'} class="card lib-item" style="text-decoration:none;color:inherit;${i.open ? '' : 'opacity:.6'}">
      <div class="row" style="justify-content:space-between"><div class="type-ico">${icon(i.open ? i.ico : 'lock')}</div><div class="row" style="gap:4px">${i.essential ? `<span class="chip gold">${t('alwaysAvailable')}</span>` : ''}${i.done ? `<span class="chip mint">${icon('check', 'sm')}</span>` : ''}</div></div>
      <b>${esc(i.title)}</b><div class="small muted">${esc(i.desc)}</div>
      <div class="row tiny muted" style="margin-top:auto;justify-content:space-between"><span>${esc(L(topic(i.topic)?.title) || '')}</span><span>${i.where ? esc(i.where) : i.minutes ? i.minutes + ' min' : ''}</span></div>
      ${!i.open ? `<div class="tiny muted">${icon('lock', 'sm')} ${t('unlockInJourney')}</div>` : ''}</${i.href && i.open ? 'a' : 'div'}>`).join('') || `<div class="empty">${t('noResults')}</div>`;
  };
  el.querySelectorAll('[data-kt]').forEach(b => { b.onclick = () => knowledgeTest({ quick: b.dataset.kt === 'quick', onClose: () => library(el, { q }) }); });
  $('#q', el).oninput = e => { query = e.target.value; draw(); };
  $('#tf', el).onchange = e => { topicF = e.target.value; draw(); };
  el.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => { kind = b.dataset.k; el.querySelectorAll('[data-k]').forEach(x => x.classList.toggle('on', x === b)); draw(); }; });
  draw();
}

function achievements(el) {
  const lp = levelProgress(); const nr = nextRank(lp.n); const js = journeyStats();
  const ach = settings().achievements.filter(a => a.id !== 'weekly-rhythm' || S.p.settings.streaks);
  el.innerHTML = `<div class="card" style="display:flex;gap:22px;align-items:center;flex-wrap:wrap;margin-bottom:20px">
      ${avatar(S.p.profile.name, 84)}
      <div style="flex:1;min-width:220px"><div class="upper">${t('leadershipRank')}</div><h1 style="margin:2px 0">${esc(rankOf())}</h1>${playerTitle() ? `<div class="title-tag tier-${rarityOf(playerTitle())}">${icon('award', 'sm')} ${esc(L(playerTitle().title))}</div>` : ''}<div class="muted small">${t('level')} ${lp.n} · ${S.p.xp} XP${nr ? ` · ${t('nextRankAt', { rank: esc(L(nr.title)), n: nr.level, xp: xpForLevel(nr.level) - S.p.xp })}` : ''}</div>
        <div class="progress" style="margin-top:10px;max-width:420px"><i style="width:${lp.pct}%"></i></div></div>
      <div class="row" style="gap:26px"><div class="kpi"><b>${Object.keys(S.p.achievements).length}</b><span>${t('badges')}</span></div><div class="kpi"><b>${js.minutes}</b><span>${t('minLearned')}</span></div></div>
      <div class="title-pick"><label class="upper" for="title-sel">${t('yourTitle')}</label>
        ${earnedAchievements().length ? `<select id="title-sel" class="input"><option value="">${t('titleNone')}</option>${earnedAchievements().map(a => `<option value="${a.id}" ${S.p.profile.title === a.id ? 'selected' : ''}>${esc(L(a.title))} · ${t('characterRarity_' + rarityOf(a))}</option>`).join('')}</select><div class="tiny muted">${t('titleHint')}</div>` : `<div class="tiny muted">${t('titleEarnMore')}</div>`}</div></div>
    <h2>${t('ranks')}</h2><div class="row wrap" style="gap:10px;margin-bottom:24px">${settings().levels.ranks.map(r => `<div class="card flat" style="padding:12px 16px;${lp.n >= r.level ? 'border-color:var(--mint);background:var(--mint-dim)' : 'opacity:.6'}"><div class="tiny muted">${t('level')} ${r.level}</div><b class="${lp.n >= r.level ? 'mint' : ''}">${esc(L(r.title))}</b></div>`).join('')}</div>
    ${selfAssessment() ? `<div class="card sc-summary" style="margin-bottom:24px"><div class="row wrap" style="justify-content:space-between;gap:10px"><div><h2 style="margin:0">${icon('target', 'sm')} ${t('sc_cardTitle')}</h2>${S.p.selfAssessment ? `<div class="tiny muted">${new Date(S.p.selfAssessment.at).toLocaleDateString(S.lang)}</div>` : `<p class="small muted" style="margin:4px 0 0">${t('sc_cardEmpty')}</p>`}</div>
      <a class="btn ${S.p.selfAssessment ? '' : 'primary'} sm" href="#/mission/tr-selfcheck">${S.p.selfAssessment ? icon('edit', 'sm') + ' ' + t('sc_change') : t('sc_open') + ' ' + icon('arrowRight', 'sm')}</a></div>
      ${S.p.selfAssessment ? `<div style="margin-top:10px">${resultsHtml(S.p.selfAssessment.answers, { compact: true })}</div>` : ''}</div>` : ''}
    <div class="row wrap" style="justify-content:space-between;align-items:flex-end;gap:12px"><h2 style="margin:0">${t('nav_achievements')}</h2>
      <div class="rarity-legend">${RARITIES.map(r => { const all = ach.filter(a => rarityOf(a) === r); return all.length ? `<span class="rarity-pill tier-${r}">${t('characterRarity_' + r)} <b>${all.filter(a => S.p.achievements[a.id]).length}/${all.length}</b></span>` : ''; }).join('')}</div></div>
    ${RARITIES.map(r => {
      const group = ach.filter(a => rarityOf(a) === r).sort((x, y) => !!S.p.achievements[y.id] - !!S.p.achievements[x.id]);
      if (!group.length) return '';
      return `<div class="ach-tier tier-${r}"><div class="ach-tier-head"><span class="rarity-dot"></span>${t('characterRarity_' + r)}<span class="muted tiny">${t('rarityHint_' + r)}</span></div>
      <div class="ach-grid">${group.map(a => {
        const got = S.p.achievements[a.id]; const v = Math.min(metric(a.metric), a.gte);
        return `<div class="card ach tier-${r} ${got ? 'earned' : 'locked'}">${got ? `<span class="ach-earned-tag">${icon('check', 'sm')} ${t('earned')}</span>` : `<span class="ach-lock">${icon('lock', 'sm')}</span>`}
          <div class="badge">${got ? tierBadge() : hexBadge('locked')}${icon(a.icon)}</div><span class="rarity-pill">${t('characterRarity_' + r)}</span><b>${esc(L(a.title))}</b><div class="small muted">${esc(L(a.desc))}</div>
          ${got ? `<div class="tiny ach-date">${new Date(got).toLocaleDateString(S.lang)}</div>` : `<div class="progress ach-progress" style="margin-top:10px;height:5px"><i style="width:${100 * v / a.gte}%"></i></div><div class="tiny muted" style="margin-top:4px">${v} / ${a.gte}</div>`}</div>`;
      }).join('')}</div></div>`;
    }).join('')}
    <h2 style="margin-top:26px">${t('topicMastery')}</h2>
    <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(240px,1fr))">${topics().map(tp => { const p = topicProgress(tp); return `<div class="card flat"><div class="row">${icon(tp.icon)}<b class="small" style="flex:1">${esc(L(tp.title))}</b>${p.mastered ? `<span class="chip gold">${t('mastered')}</span>` : ''}</div><div class="progress" style="margin-top:10px"><i style="width:${p.pct}%;background:var(--mint)"></i></div><div class="tiny muted" style="margin-top:4px">${p.got}/${p.total}</div></div>`; }).join('')}</div>`;
  const sel = $('#title-sel', el);
  if (sel) sel.onchange = () => { S.p.profile.title = sel.value || null; save(); syncNow?.(); refreshChrome(); toast(t('titleSet')); achievements(el); };
}

function leaderboard(el) {
  let tab = 'week', data = null;
  const draw = () => {
    const rows = data ? data[tab] : [];
    const key = tab === 'week' ? 'weekXp' : 'xp';
    const me = rows.findIndex(r => r.me);
    el.innerHTML = `<div class="row wrap" style="justify-content:space-between;margin-bottom:14px"><div><h1>${t('nav_leaderboard')}</h1><p class="muted" style="margin:0">${t('lbIntro')}</p></div>
        <div class="seg"><button data-tab="week" class="${tab === 'week' ? 'on' : ''}">${t('thisWeek')}</button><button data-tab="all" class="${tab === 'all' ? 'on' : ''}">${t('allTime')}</button></div></div>
      <div class="grid" style="grid-template-columns:minmax(0,2fr) minmax(260px,1fr)">
        <div class="card">${!data ? `<div class="empty">${t('loading')}</div>` : `
          <div class="lb-head"><span>#</span><span>${t('leader')}</span><span>${t('level')}</span><span>🔥 ${t('streakShort')}</span><span>⚡ ${t('quickShort')}</span><span>XP</span></div>
          ${rows.map((r, i) => `<div class="lb-full ${r.me ? 'me' : ''}"><span class="lb-rank">${['🥇', '🥈', '🥉'][i] || i + 1}</span><span class="lb-name">${esc(r.name)}${r.me ? ` <span class="chip mint" style="padding:0 6px">${t('you')}</span>` : ''}${r.title ? `<span class="lb-title tier-${r.title.rarity || 'common'}">${esc(L(r.title))}</span>` : ''}</span><span>${r.level}</span><span>${r.streak}</span><span>${r.quick}</span><b>${r[key]}</b></div>`).join('')}`}</div>
        <div class="stack">
          <div class="card"><div class="row"><span style="font-size:34px">🔥</span><div><b style="font-size:20px">${t('streakDays', { n: streakNow() })}</b><div class="small muted">${t('bestStreak')}: ${S.p.streak?.best || 0}</div></div></div>
            <div class="stack small" style="margin-top:12px">${(settings().streaks?.milestones || []).map(m => `<div class="row" style="justify-content:space-between"><span>${t('daysN', { n: m.days })}</span><b class="${(S.p.streak?.best || 0) >= m.days ? 'mint' : 'muted'}">+${m.xp} XP</b></div>`).join('')}</div></div>
          <div class="card"><div class="row"><span style="font-size:30px">⚡</span><div><b>${t('quickLearner')}</b><div class="small muted">${t('quickExplain', { pct: Math.round((settings().speed?.bonusPct ?? .2) * 100) })}</div></div></div></div>
          ${me >= 0 ? `<div class="card flat small">${t('yourPosition', { n: me + 1, total: rows.length })}</div>` : ''}
          <p class="tiny muted">${t('lbPrivacy')}</p>
        </div></div>`;
    el.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => { tab = b.dataset.tab; draw(); }; });
  };
  draw();
  fetch('/api/leaderboard', { headers: { 'x-user': S.user?.token || '' } }).then(r => r.json()).then(d => { data = d; draw(); }).catch(() => {});
}

export const isAdmin = () => !!sessionStorage.getItem('lq.admin');

function settingsPage(el) {
  const st = S.p.settings; const pr = S.p.profile;
  if (!pr.joinedAt) { pr.joinedAt = Math.min(Date.now(), ...Object.values(S.p.completed).map(c => c.at || Date.now())); save(); }
  const sections = [['account', 'user'], ['appearance', 'sun'], ['learningSec', 'book'], ['access', 'eye'], ['privacy', 'shield'], ['demo', 'bolt'], ['aboutSec', 'info']];
  const toggle = (key, title, sub, on) => `<label class="set-row"><span><b>${t(title)}</b><span class="small muted">${t(sub)}</span></span><span class="switch"><input type="checkbox" data-s="${key}" ${on ? 'checked' : ''}><i></i></span></label>`;
  const row = (label, value) => `<div class="set-info"><span class="muted small">${label}</span><b class="small">${value}</b></div>`;
  const demoBtn = (act, ic, label, sub) => `<button class="demo-btn" data-demo="${act}">${icon(ic)}<span><b>${t(label)}</b><span class="tiny muted">${t(sub)}</span></span></button>`;
  const nd = depths().find(x => x.depth > maxDepth());
  el.innerHTML = `<div class="row wrap" style="justify-content:space-between;align-items:flex-end"><div><h1 style="margin-bottom:4px">${t('nav_settings')}</h1><p class="muted" style="margin:0">${t('settingsIntro')}</p></div></div>
    <div class="settings-layout">
      <nav class="settings-nav" aria-label="${t('nav_settings')}">${sections.map(([k, ic]) => `<a href="#set-${k}" data-jump="${k}">${icon(ic, 'sm')} ${t('set_' + k)}</a>`).join('')}</nav>
      <div class="settings-body">
        <section class="card set-sec" id="set-account"><h3>${icon('user', 'sm')} ${t('set_account')}</h3>
          <div class="row wrap" style="gap:16px;margin-bottom:14px"><span class="set-portrait">${playerPortrait(62)}</span><div style="min-width:0;flex:1 1 160px"><b style="font-size:18px">${esc(pr.name)}</b><div class="small muted">${S.user ? '@' + esc(S.user.id) : t('localProfile')} · ${esc(rankOf())} · ${t('level')} ${levelOf()}</div></div>
            <a class="btn sm" href="#/wardrobe" style="margin-left:auto">${icon('hanger', 'sm')} ${t('editCharacter')}</a></div>
          <div class="field"><label for="sn">${t('displayName')}</label><input id="sn" class="input" value="${esc(pr.name)}" maxlength="40"></div>
          <div class="set-grid">${row(t('set_exp'), t('exp_' + (pr.experience || 'null')))}${row(t('set_dept'), pr.dept ? t('dept_' + pr.dept) : '—')}${row(t('journeyLabel'), esc(L(S.data.journey.title)))}${row(t('memberSince'), new Date(pr.joinedAt).toLocaleDateString(S.lang))}</div>
          <div class="row wrap" style="margin-top:14px"><button class="btn sm" data-act="redo">${icon('refresh', 'sm')} ${t('redoQuestionnaire')}</button>${S.user ? `<button class="btn ghost sm" data-act="signout">${icon('logout', 'sm')} ${t('signOut')}</button>` : ''}</div></section>

        <section class="card set-sec" id="set-appearance"><h3>${icon('sun', 'sm')} ${t('set_appearance')}</h3>
          <div class="set-row"><span><b>${t('appearance')}</b><span class="small muted">${t('appearanceSub')}</span></span><div class="seg">${['light', 'dark', 'system'].map(k => `<button data-th="${k}" class="${themePref() === k ? 'on' : ''}">${icon(k === 'light' ? 'sun' : k === 'dark' ? 'moon' : 'settings', 'sm')} ${t('theme' + k[0].toUpperCase() + k.slice(1))}</button>`).join('')}</div></div>
          <div class="set-row"><span><b>${t('language')}</b><span class="small muted">${t('languageSub')}</span></span><div class="seg"><button data-l="en" class="${S.lang === 'en' ? 'on' : ''}">English</button><button data-l="cs" class="${S.lang === 'cs' ? 'on' : ''}">Čeština</button></div></div>
          <div class="set-row"><span><b>${t('homeView')}</b><span class="small muted">${t('homeViewSub')}</span></span><div class="seg"><button data-vm="office" class="${st.viewMode !== 'menu' ? 'on' : ''}">${t('officeView')}</button><button data-vm="menu" class="${st.viewMode === 'menu' ? 'on' : ''}">${t('menuView')}</button></div></div></section>

        <section class="card set-sec" id="set-learningSec"><h3>${icon('book', 'sm')} ${t('set_learningSec')}</h3>
          ${toggle('streaks', 'setStreaks', 'setStreaksSub', st.streaks)}
          ${toggle('simTimers', 'setSimTimers', 'setSimTimersSub', st.simTimers !== false)}
          ${toggle('voice', 'setVoice', 'setVoiceSub', st.voice)}
          <div class="set-row"><span><b>${t('replayTour')}</b><span class="small muted">${t('replayTourSub')}</span></span><button class="btn sm" data-act="tour">${icon('compass', 'sm')} ${t('replayTour')}</button></div></section>

        <section class="card set-sec" id="set-access"><h3>${icon('eye', 'sm')} ${t('set_access')}</h3>
          ${toggle('reduceMotion', 'setMotion', 'setMotionSub', st.reduceMotion)}
          ${toggle('captions', 'setCaptions', 'setCaptionsSub', st.captions)}</section>

        <section class="card set-sec" id="set-privacy"><h3>${icon('shield', 'sm')} ${t('set_privacy')}</h3>
          ${toggle('anonymous', 'setAnon', 'setAnonSub', st.anonymous)}
          <p class="small muted" style="margin:10px 0 0">${t('privacyNote')}</p>
          <div class="set-row"><span><b>${t('exportData')}</b><span class="small muted">${t('exportDataSub')}</span></span><button class="btn sm" data-act="export">${icon('download', 'sm')} ${t('download')}</button></div>
          <div class="set-row danger-zone"><span><b>${t('resetProgress')}</b><span class="small muted">${t('resetProgressSub')}</span></span><button class="btn danger sm" data-act="reset">${icon('trash', 'sm')} ${t('reset')}</button></div></section>

        <section class="card set-sec" id="set-demo"><h3>${icon('bolt', 'sm')} ${t('set_demo')} <span class="chip gold">${t('demoOnly')}</span></h3>
          <p class="small muted" style="margin:0 0 12px">${t('demoToolsSub')}</p>
          <div class="demo-grid">
            ${demoBtn('xp', 'bolt', 'demoXp', 'demoXpSub')}
            ${demoBtn('res', 'trend', 'demoRes', 'demoResSub')}
            ${nd ? demoBtn('depth', 'layers', 'demoDepth', 'demoDepthSub') : ''}
            ${demoBtn('talks', 'chat', 'demoTalks', 'demoTalksSub')}
            ${demoBtn('popquiz', 'target', 'demoPopQuiz', 'demoPopQuizSub')}
            ${demoBtn('ach', 'trophy', 'demoAch', 'demoAchSub')}
            ${demoBtn('m1', 'check', 'demoTopic1', 'demoTopic1Sub')}
            ${demoBtn('m2', 'check', 'demoTopic2', 'demoTopic2Sub')}
          </div></section>

        <section class="card set-sec" id="set-aboutSec"><h3>${icon('info', 'sm')} ${t('set_aboutSec')}</h3>
          <p class="small muted" style="margin:0 0 10px">${t('aboutText')}</p>
          <div class="set-grid">${row(t('appVersion'), 'LeadQuest 1.0 (MVP)')}${row(t('contentUpdated'), S.data.meta.ingestedAt ? new Date(S.data.meta.ingestedAt).toLocaleString(S.lang) : t('notIngested'))}${row(t('digestUpdated'), S.data.digest?.generatedAt ? new Date(S.data.digest.generatedAt).toLocaleString(S.lang) : t('notDigested'))}${row(t('aiMode'), S.data.meta.llm ? t('llmOn') : t('llmOff'))}${row(t('support'), 'onboarding-help@example.com')}</div>
          ${isAdmin() ? `<a class="btn sm" href="#/admin" style="margin-top:14px">${icon('sliders', 'sm')} ${t('adminArea')}</a>` : ''}
          <div class="duck-note" style="margin-top:14px">${t('duck')}</div></section>
      </div>
    </div>`;
  el.querySelectorAll('[data-jump]').forEach(a => { a.onclick = e => { e.preventDefault(); $('#set-' + a.dataset.jump, el).scrollIntoView({ behavior: 'smooth', block: 'start' }); }; });
  $('#sn', el).onchange = e => { pr.name = e.target.value.trim() || pr.name; save(); toast(t('saved')); };
  el.querySelectorAll('[data-l]').forEach(b => { b.onclick = () => changeLang(b.dataset.l); });
  el.querySelectorAll('[data-th]').forEach(b => { b.onclick = () => { setTheme(b.dataset.th); settingsPage(el); }; });
  el.querySelectorAll('[data-s]').forEach(x => { x.onchange = () => { st[x.dataset.s] = x.checked; save(); document.body.classList.toggle('reduce-motion', !!st.reduceMotion); toast(t('saved')); }; });
  el.querySelectorAll('[data-vm]').forEach(b => { b.onclick = () => setViewMode(b.dataset.vm); });
  const so = el.querySelector('[data-act="signout"]'); if (so) so.onclick = signOut;
  $('[data-act="redo"]', el).onclick = () => { pr.onboarded = false; save(); go('#/'); };
  $('[data-act="tour"]', el).onclick = () => { pr.tourDone = false; save(); go('#/'); };
  $('[data-act="export"]', el).onclick = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), user: S.user?.id || null, progress: S.p }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `leadquest-progress-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('[data-act="reset"]', el).onclick = () => {
    const m = modal(`<div class="modal-body"><h2>${t('resetProgress')}?</h2><p class="muted">${t('resetConfirm')}</p></div><div class="modal-foot"><button class="btn" data-close>${t('cancel')}</button><button class="btn danger" data-yes>${t('resetProgress')}</button></div>`);
    m.el.querySelector('[data-yes]').onclick = () => { const keepLang = S.p.lang; resetProgress(); S.p.lang = keepLang; save(); m.close(); go('#/'); };
  };
  let preparingDemo = false;
  const demo = async upto => {
    if (preparingDemo) return;
    preparingDemo = true;
    if (!S.p.demoMode) await syncNow();
    S.p.demoMode = true;
    for (const tp of topics().slice(0, upto)) {
      for (const m of missionsOf(tp.id)) if (!done(m.id)) completeMission(m, { score: m.type === 'quiz' ? 1 : undefined });
      const s = simOf(tp);
      if (s && upto > 1 && !S.p.sims[s.id]?.passed) completeSim(s, { passed: true, start: { ...S.p.res }, meters: Object.fromEntries(RES.map(r => [r, S.p.res[r] + 8])), comps: {}, timeline: [], strengths: [], improvements: [], recommended: [], net: 24 });
    }
    for (const id of Object.keys(S.p.completed)) S.p.completed[id].at -= 864e5 * 3;
    S.p.activeDays.push(new Date(Date.now() - 864e5 * 8).toISOString().slice(0, 10));
    save(); toast(t('demoApplied')); go('#/');
  };
  const quick = {
    xp: () => { grantReward({ xp: 100 }, { kind: 'demo' }); toast(t('demoXpDone')); },
    res: () => { grantReward({ res: { reputation: 10, budget: 10, productivity: 10 } }, { kind: 'demo' }); toast(t('demoResDone')); },
    depth: () => { if (!nd) return; S.p.depthOverride = nd.depth; toast(t('demoDepthDone', { n: nd.depth, title: L(nd.title) })); },
    talks: () => { S.p.encounters = {}; toast(t('demoTalksDone')); },
    popquiz: () => { S.p.popQuiz = {}; toast(t('demoPopQuizDone')); },
    ach: () => { const a = settings().achievements.find(x => !S.p.achievements[x.id]) || settings().achievements[0]; S.p.achievements[a.id] = Date.now(); window.dispatchEvent(new CustomEvent('lq:achievements', { detail: [a] })); },
  };
  el.querySelectorAll('[data-demo]').forEach(b => {
    b.onclick = () => {
      const k = b.dataset.demo;
      if (k === 'm1') return demo(1);
      if (k === 'm2') return demo(2);
      S.p.demoMode = true; quick[k](); checkAchievements(); save(); refreshChrome(); settingsPage(el);
    };
  });
}
void mission; void resource; void simState;
