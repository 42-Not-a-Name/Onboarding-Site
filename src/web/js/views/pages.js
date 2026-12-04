import { setTheme, themePref, C } from '../theme.js';
import { S, L, topics, topic, missionsOf, missionState, simOf, simState, done, xpFor, minutesOf, settings, metric, save, resetProgress,
  lesson, mission, resource, topicProgress, levelProgress, rankOf, nextRank, xpForLevel, journeyStats, depths, topicsAt, completeMission, completeSim,
  RES, RES_ICON, resColor, simRequirements, depthOf, gainsFor } from '../state.js';
import { t } from '../i18n.js';
import { icon, TYPE_ICON } from '../icons.js';
import { esc, $, hexBadge, hexPoints, toast, avatar, modal, gainChips, mentorAvatar } from '../ui.js';
import { streakNow, syncNow } from '../state.js';
import { go, changeLang, setViewMode, signOut } from '../app.js';
import { leaderRows } from './world.js';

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
  el.innerHTML = `<h1>${t('nav_library')}</h1><p class="muted">${t('libraryIntro')}</p>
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
      <div style="flex:1;min-width:220px"><div class="upper">${t('leadershipRank')}</div><h1 style="margin:2px 0">${esc(rankOf())}</h1><div class="muted small">${t('level')} ${lp.n} · ${S.p.xp} XP${nr ? ` · ${t('nextRankAt', { rank: esc(L(nr.title)), n: nr.level, xp: xpForLevel(nr.level) - S.p.xp })}` : ''}</div>
        <div class="progress" style="margin-top:10px;max-width:420px"><i style="width:${lp.pct}%"></i></div></div>
      <div class="row" style="gap:26px"><div class="kpi"><b>${Object.keys(S.p.achievements).length}</b><span>${t('badges')}</span></div><div class="kpi"><b>${js.minutes}</b><span>${t('minLearned')}</span></div></div></div>
    <h2>${t('ranks')}</h2><div class="row wrap" style="gap:10px;margin-bottom:24px">${settings().levels.ranks.map(r => `<div class="card flat" style="padding:12px 16px;${lp.n >= r.level ? 'border-color:var(--mint);background:var(--mint-dim)' : 'opacity:.6'}"><div class="tiny muted">${t('level')} ${r.level}</div><b class="${lp.n >= r.level ? 'mint' : ''}">${esc(L(r.title))}</b></div>`).join('')}</div>
    <h2>${t('nav_achievements')}</h2>
    <div class="ach-grid">${ach.map(a => {
      const got = S.p.achievements[a.id]; const v = Math.min(metric(a.metric), a.gte);
      return `<div class="card ach ${got ? '' : 'locked'}"><div class="badge">${hexBadge(got ? 'gold' : 'locked')}${icon(a.icon)}</div><b>${esc(L(a.title))}</b><div class="small muted">${esc(L(a.desc))}</div>
        ${got ? `<div class="tiny gold" style="margin-top:8px">${new Date(got).toLocaleDateString(S.lang)}</div>` : `<div class="progress gold" style="margin-top:10px;height:5px"><i style="width:${100 * v / a.gte}%"></i></div><div class="tiny muted" style="margin-top:4px">${v} / ${a.gte}</div>`}</div>`;
    }).join('')}</div>
    <h2 style="margin-top:26px">${t('topicMastery')}</h2>
    <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(240px,1fr))">${topics().map(tp => { const p = topicProgress(tp); return `<div class="card flat"><div class="row">${icon(tp.icon)}<b class="small" style="flex:1">${esc(L(tp.title))}</b>${p.mastered ? `<span class="chip gold">${t('mastered')}</span>` : ''}</div><div class="progress" style="margin-top:10px"><i style="width:${p.pct}%;background:var(--mint)"></i></div><div class="tiny muted" style="margin-top:4px">${p.got}/${p.total}</div></div>`; }).join('')}</div>`;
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
          ${rows.map((r, i) => `<div class="lb-full ${r.me ? 'me' : ''}"><span class="lb-rank">${['🥇', '🥈', '🥉'][i] || i + 1}</span><span class="lb-name">${esc(r.name)}${r.me ? ` <span class="chip mint" style="padding:0 6px">${t('you')}</span>` : ''}</span><span>${r.level}</span><span>${r.streak}</span><span>${r.quick}</span><b>${r[key]}</b></div>`).join('')}`}</div>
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
  void leaderRows;
}

function settingsPage(el) {
  const st = S.p.settings; const pr = S.p.profile;
  el.innerHTML = `<h1>${t('nav_settings')}</h1>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(320px,1fr));margin-top:16px">
      <div class="card stack"><h3>${t('profile')}</h3>
        <div class="field"><label for="sn">${t('q_name')}</label><input id="sn" class="input" value="${esc(pr.name)}"></div>
        <div class="field"><label>${t('appearance')}</label><div class="seg">${['light', 'dark', 'system'].map(k => `<button data-th="${k}" class="${themePref() === k ? 'on' : ''}">${icon(k === 'light' ? 'sun' : k === 'dark' ? 'moon' : 'settings', 'sm')} ${t('theme' + k[0].toUpperCase() + k.slice(1))}</button>`).join('')}</div><div class="tiny muted">${t('appearanceSub')}</div></div>
        <div class="field"><label>${t('language')}</label><div class="seg"><button data-l="en" class="${S.lang === 'en' ? 'on' : ''}">English</button><button data-l="cs" class="${S.lang === 'cs' ? 'on' : ''}">Čeština</button></div></div>
        <div class="row wrap"><button class="btn sm" data-act="redo">${icon('refresh', 'sm')} ${t('redoQuestionnaire')}</button>${S.user ? `<button class="btn danger sm" data-act="signout">${icon('logout', 'sm')} ${t('signOut')} (@${esc(S.user.id)})</button>` : ''}</div></div>
      <div class="card stack"><h3>${t('learning')}</h3>
        <label class="check"><input type="checkbox" data-s="streaks" ${st.streaks ? 'checked' : ''}><span><b>${t('setStreaks')}</b><div class="small muted">${t('setStreaksSub')}</div></span></label>
        <label class="check"><input type="checkbox" data-s="voice" ${st.voice ? 'checked' : ''}><span><b>${t('setVoice')}</b><div class="small muted">${t('setVoiceSub')}</div></span></label>
        <label class="check"><input type="checkbox" data-s="captions" ${st.captions ? 'checked' : ''}><span><b>${t('setCaptions')}</b><div class="small muted">${t('setCaptionsSub')}</div></span></label>
        <label class="check"><input type="checkbox" data-s="anonymous" ${st.anonymous ? 'checked' : ''}><span><b>${t('setAnon')}</b><div class="small muted">${t('setAnonSub')}</div></span></label>
        <div class="field"><label>${t('homeView')}</label><div class="seg"><button data-vm="office" class="${st.viewMode !== 'menu' ? 'on' : ''}">${t('officeView')}</button><button data-vm="menu" class="${st.viewMode === 'menu' ? 'on' : ''}">${t('menuView')}</button></div></div>
        <label class="check"><input type="checkbox" data-s="simTimers" ${st.simTimers !== false ? 'checked' : ''}><span><b>${t('setSimTimers')}</b><div class="small muted">${t('setSimTimersSub')}</div></span></label>
        <label class="check"><input type="checkbox" data-s="reduceMotion" ${st.reduceMotion ? 'checked' : ''}><span><b>${t('setMotion')}</b><div class="small muted">${t('setMotionSub')}</div></span></label></div>
      <div class="card stack"><h3>${t('demoTools')}</h3><p class="small muted" style="margin:0">${t('demoToolsSub')}</p>
        <button class="btn sm" data-act="demo1">${icon('bolt', 'sm')} ${t('demoTopic1')}</button>
        <button class="btn sm" data-act="demo2">${icon('bolt', 'sm')} ${t('demoTopic2')}</button>
        <button class="btn sm" data-act="tour">${icon('compass', 'sm')} ${t('replayTour')}</button>
        <button class="btn danger sm" data-act="reset">${icon('trash', 'sm')} ${t('resetProgress')}</button></div>
      <div class="card stack"><h3>${t('about')}</h3><p class="small muted" style="margin:0">${t('aboutText')}</p>
        <div class="small">${t('contentUpdated')}: <b>${S.data.meta.ingestedAt ? new Date(S.data.meta.ingestedAt).toLocaleString(S.lang) : t('notIngested')}</b></div>
        <div class="small">${t('aiMode')}: <b>${S.data.meta.llm ? t('llmOn') : t('llmOff')}</b></div>
        <a class="btn sm" href="#/admin" style="align-self:flex-start">${icon('sliders', 'sm')} ${t('adminArea')}</a>
        <div class="duck-note">${t('duck')}</div></div>
    </div>`;
  $('#sn', el).onchange = e => { pr.name = e.target.value.trim() || pr.name; save(); toast(t('saved')); };
  el.querySelectorAll('[data-l]').forEach(b => { b.onclick = () => changeLang(b.dataset.l); });
  el.querySelectorAll('[data-th]').forEach(b => { b.onclick = () => setTheme(b.dataset.th); });
  el.querySelectorAll('[data-s]').forEach(x => { x.onchange = () => { st[x.dataset.s] = x.checked; save(); document.body.classList.toggle('reduce-motion', !!st.reduceMotion); toast(t('saved')); }; });
  el.querySelectorAll('[data-vm]').forEach(b => { b.onclick = () => setViewMode(b.dataset.vm); });
  const so = el.querySelector('[data-act="signout"]'); if (so) so.onclick = signOut;
  $('[data-act="redo"]', el).onclick = () => { pr.onboarded = false; save(); go('#/'); };
  $('[data-act="tour"]', el).onclick = () => { pr.tourDone = false; save(); go('#/'); };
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
  $('[data-act="demo1"]', el).onclick = () => demo(1);
  $('[data-act="demo2"]', el).onclick = () => demo(2);
}
void mission; void resource; void simState;
