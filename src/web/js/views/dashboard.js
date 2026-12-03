import { S, L, nextStep, levelProgress, rankOf, nextRank, xpForLevel, journeyStats, topics, topicProgress, topicUnlocked,
  xpFor, minutesOf, weekActivity, recommended, focusTopic, settings, missionState, done, RES, RES_ICON, resColor, cap, maxDepth, depthInfo,
  depths, targetSim, simRequirements, boosters, gainsFor, depthOf, simReady } from '../state.js';
import { t } from '../i18n.js';
import { icon, TYPE_ICON } from '../icons.js';
import { esc, hexBadge, mentorAvatar, ring, landscape, gainChips, resBar, resChip, reqTitle, nextGainChips } from '../ui.js';

function typeBadge(type, color = '#78FAAE') {
  return `<div style="width:84px;height:84px;border-radius:26px;background:${color};display:grid;place-items:center;flex:none;box-shadow:0 10px 30px rgba(120,250,174,.25)"><span style="color:#0E3A2F">${icon(TYPE_ICON[type] || type, 'lg')}</span></div>`;
}

export function render(el) {
  const pr = S.p.profile;
  const lp = levelProgress();
  const js = journeyStats();
  const nxt = nextStep();
  const nr = nextRank(lp.n);
  const week = weekActivity();
  const maxW = Math.max(10, ...week);
  const days = t('weekdays').split(',');
  const today = (new Date().getDay() + 6) % 7;
  const hour = new Date().getHours();
  const greet = hour < 11 ? t('goodMorning') : hour < 18 ? t('welcomeBack') : t('goodEvening');
  const tgt = targetSim();
  const reqs = tgt ? simRequirements(tgt.s) : [];
  const reqOf = r => reqs.find(x => x.kind === 'res' && x.r === r)?.need;
  const d = depthInfo(maxDepth());

  // Continue card
  let hero;
  if (nxt?.kind === 'mission') {
    const m = nxt.m;
    const why = nxt.reason?.kind === 'recover' ? t('whyRecover', { r: `<b style="color:${resColor(nxt.reason.r)}">${t('m_' + nxt.reason.r)}</b>`, sim: esc(L(tgt?.s.title)) })
      : nxt.reason?.kind === 'res' ? t('whyRes', { r: `<b style="color:${resColor(nxt.reason.r)}">${t('m_' + nxt.reason.r)}</b>`, sim: esc(L(tgt?.s.title)) })
      : nxt.reason?.kind === 'topic' ? t('whyTopic', { sim: esc(L(tgt?.s.title)) }) : '';
    hero = `<div class="hero-mission row" style="gap:20px;align-items:center;flex-wrap:wrap">${typeBadge(m.type)}
      <div style="flex:1;min-width:240px;max-width:520px">
        <div class="row wrap" style="gap:8px;margin-bottom:6px"><span class="chip mint">${icon(TYPE_ICON[m.type], 'sm')} ${t('type_' + m.type)}</span><span class="chip">${esc(L(nxt.t.title))}</span></div>
        <h2 style="font-size:25px;margin-bottom:6px">${esc(L(m.title))}</h2>
        <p class="muted" style="margin:0">${esc(L(m.description))}</p>
        <div class="row wrap" style="margin-top:12px;gap:8px">${nextGainChips(nxt)}<span class="res-chip" style="background:rgba(255,255,255,.06);color:var(--text-2)">${icon('clock')} ${minutesOf(m)} min</span><span class="res-chip" style="background:rgba(255,255,255,.06);color:var(--gold)">${icon('bolt')} +${xpFor(m)} XP</span></div>
        ${why ? `<p class="small" style="margin:10px 0 0">${icon('target', 'sm')} ${why}</p>` : ''}
        <div class="row wrap" style="margin-top:16px"><a class="btn primary lg" href="#/mission/${m.id}">${nxt.retake ? t('retakeShort') : t('continue')} ${icon('arrowRight')}</a>${tgt && simReady(tgt.s) ? `<a class="btn gold" href="#/sim/${tgt.s.id}">${icon('controller', 'sm')} ${t('orTrySim')}</a>` : ''}</div>
      </div></div>`;
  } else if (nxt?.kind === 'sim') {
    hero = `<div class="hero-mission row" style="gap:20px;align-items:center;flex-wrap:wrap">${typeBadge('controller', '#F5C76B')}
      <div style="flex:1;min-width:240px;max-width:520px"><div class="row" style="gap:8px;margin-bottom:6px"><span class="chip gold">${icon('controller', 'sm')} ${t('type_simulation')}</span><span class="chip">${esc(L(nxt.t.title))}</span></div>
      <h2 style="font-size:25px;margin-bottom:6px">${esc(L(nxt.s.title))}</h2><p class="muted" style="margin:0">${esc(L(nxt.s.tagline))}</p>
      <p class="small" style="margin:10px 0 0">${icon('check', 'sm')} ${t('simReadyLine')}</p>
      <a class="btn gold lg" style="margin-top:16px" href="#/sim/${nxt.s.id}">${t('startSim')} ${icon('arrowRight')}</a></div></div>`;
  } else {
    hero = `<div class="hero-mission row" style="gap:20px">${mentorAvatar(84, { bob: true })}<div><h2>${t('journeyDone')}</h2><p class="muted">${t('journeyDoneSub')}</p></div></div>`;
  }

  // Next simulation card
  let simCard = '';
  if (tgt) {
    const s = tgt.s; const ready = simReady(s);
    simCard = `<div class="card ${ready ? 'glow' : ''}">
      <div class="card-head"><div><div class="upper">${t('nextSimulation')} · ${t('depth')} ${depthOf(tgt.t)}</div><h3 style="margin-top:4px">${esc(L(s.title))}</h3></div>
      <div style="width:46px;height:46px;border-radius:15px;display:grid;place-items:center;background:${ready ? 'var(--gold)' : 'rgba(255,255,255,.07)'};color:${ready ? '#0E3A2F' : 'var(--text-2)'}">${icon('controller')}</div></div>
      <p class="small muted">${esc(L(s.tagline))}</p>
      <div class="upper" style="margin:10px 0 6px">${reqTitle(s)}</div>
      ${reqs.map(x => x.kind === 'res'
        ? `<div class="req ${x.ok ? 'ok' : ''}">${icon(x.ok ? 'check' : RES_ICON[x.r], 'sm')} <span style="flex:1">${t('m_' + x.r)}</span><b style="color:${x.ok ? 'var(--mint)' : resColor(x.r)}">${x.have}% / ${x.need}%</b></div>`
        : `<div class="req ${x.ok ? 'ok' : ''}">${icon(x.ok ? 'check' : 'book', 'sm')} <span style="flex:1">${t('lessonsInTopic', { title: esc(L(x.topic.title)) })}</span><b>${x.have} / ${x.need}</b></div>`).join('')}
      <a class="btn ${ready ? 'gold' : ''} sm" style="margin-top:12px;width:100%" href="#/sim/${s.id}">${ready ? t('startSim') : t('viewDetails')}</a></div>`;
  }

  // Mentor advice: weakest resource for the next simulation, then personalisation
  const deficit = reqs.filter(x => x.kind === 'res' && !x.ok).sort((a, b) => (b.need - b.have) - (a.need - a.have))[0];
  let advice;
  if (deficit) {
    const b = boosters(deficit.r, 1)[0];
    advice = t('mentorBehind', { r: `<b style="color:${resColor(deficit.r)}">${t('m_' + deficit.r)}</b>`, n: deficit.need - deficit.have })
      + (b ? ` ${t('mentorTry')} <a href="#/mission/${b.id}">${esc(L(b.title))}</a> ${resChip(deficit.r, gainsFor(b)[deficit.r], { label: false })}` : '');
  } else {
    const rec = (S.data.journey.missions || []).find(m => recommended(m) && !done(m.id) && missionState(m) !== 'locked');
    const focus = topics().find(tp => focusTopic(tp) && topicUnlocked(tp) && !topicProgress(tp).mastered);
    advice = rec ? t('mentorRec', { title: `<b>${esc(L(rec.title))}</b>` }) + ` <a href="#/mission/${rec.id}">${t('open')} →</a>`
      : focus ? t('mentorFocus', { topic: `<b>${esc(L(focus.title))}</b>` }) : t('mentorDefault');
  }

  const earned = settings().achievements.filter(a => S.p.achievements[a.id]).sort((a, b) => S.p.achievements[b.id] - S.p.achievements[a.id]);
  const badges = earned.slice(0, 5).map(a => `<div class="badge" title="${esc(L(a.title))}">${hexBadge('gold')}${icon(a.icon)}</div>`).join('')
    || settings().achievements.slice(0, 4).map(a => `<div class="badge locked" title="${esc(L(a.title))}">${hexBadge('locked')}${icon(a.icon)}</div>`).join('');
  const nextDepth = depths().find(x => x.depth > maxDepth());

  el.innerHTML = `
    <div class="row wrap" style="justify-content:space-between;margin-bottom:22px">
      <div class="row" style="gap:14px">${mentorAvatar(58, { bob: true })}<div><h1 style="margin:0">${greet}, ${esc(pr.name)}!</h1><p class="muted" style="margin:2px 0 0">${t('readyNext')}</p></div></div>
      <div class="row"><span class="chip mint">${icon('layers', 'sm')} ${t('depth')} ${d.depth} · ${esc(L(d.title))}</span><span class="chip">${icon('crown', 'sm')} ${esc(rankOf())} · ${t('lvl')} ${lp.n}</span></div>
    </div>
    <div class="dash">
      <div class="grid" style="align-content:start">
        <section class="card hero glow" data-tour="continue" aria-label="${t('continueJourney')}" style="overflow:hidden;min-height:250px">
          ${landscape()}
          <div class="upper mint" style="margin-bottom:14px;position:relative">${t('continueJourney')}</div>${hero}
        </section>
        <section class="card" aria-label="${t('yourResources')}">
          <div class="card-head"><div><h3>${t('yourResources')}</h3><div class="small muted">${t('resourcesSub', { cap: cap() })}</div></div><a class="small" href="#/journey">${t('findBoosts')}</a></div>
          ${RES.map((r, i) => `<div class="res-row"><span class="lab" style="color:${resColor(r)}">${icon(RES_ICON[r])} ${t('m_' + r)}</span>${resBar(r, S.p.res[r], { req: reqOf(r), capLabel: i === 0 })}<b>${S.p.res[r]}%</b></div>`).join('')}
          <div class="row wrap tiny muted" style="gap:14px;margin-top:6px"><span><span style="display:inline-block;width:2px;height:10px;background:rgba(255,255,255,.55);vertical-align:middle"></span> ${t('capLegend', { cap: cap() })}</span>${tgt ? `<span><span style="display:inline-block;width:3px;height:10px;background:var(--cream);vertical-align:middle"></span> ${t('reqLegend', { sim: esc(L(tgt.s.title)) })}</span>` : ''}</div>
        </section>
        <div class="stats">
          <div class="card stat"><div class="kpi"><span>${t('levelRank')}</span><b>${lp.n} <span class="small mint" style="font-weight:600">${esc(rankOf())}</span></b></div><div class="progress" style="margin-top:10px"><i style="width:${lp.pct}%"></i></div><div class="tiny muted" style="margin-top:6px">${lp.need ? `${lp.need} XP ${t('toNext')}` : 'MAX'}</div></div>
          <div class="card stat"><div class="kpi"><span>${t('totalXp')}</span><b class="mint">${S.p.xp.toLocaleString()}</b></div><div class="tiny muted" style="margin-top:6px">${icon('bolt', 'sm')} ${t('xpHint')}</div></div>
          <div class="card stat"><div class="row" style="justify-content:space-between"><div class="kpi"><span>${t('onboarding')}</span><b>${js.pct}%</b></div>${ring(js.pct, 46, 5)}</div><div class="tiny muted" style="margin-top:6px">${js.got}/${js.total} ${t('coreSteps')}</div></div>
          <div class="card stat"><div class="kpi"><span>${t('missionsDone')}</span><b>${js.missions}</b></div><div class="tiny muted" style="margin-top:6px">${icon('clock', 'sm')} ${js.minutes} ${t('minLearned')}</div></div>
        </div>
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr))">
          <div class="card"><div class="card-head"><h3>${t('weeklyActivity')}</h3><span class="small muted">${week.reduce((a, b) => a + b, 0)} min</span></div>
            <div class="week-bars" role="img" aria-label="${t('weeklyActivity')}">${week.map((v, i) => `<div><i class="${i === today ? 'on' : ''}" style="height:${Math.round(80 * v / maxW) + 4}%"></i><span>${days[i]}</span></div>`).join('')}</div>
            ${S.p.settings.streaks ? `<div class="tiny muted" style="margin-top:10px">${icon('calendar', 'sm')} ${t('noPressure')}</div>` : ''}</div>
          <div class="card topic-list"><div class="card-head"><h3>${t('topics')}</h3><a class="small" href="#/journey">${t('viewMap')}</a></div>
            ${topics().map(tp => { const p = topicProgress(tp); const un = topicUnlocked(tp); return `<div class="t-row">${un ? icon(p.mastered ? 'check' : tp.icon, 'sm') : icon('lock', 'sm')}<div style="min-width:0"><div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;${un ? '' : 'color:var(--text-2)'}">${esc(L(tp.title))}</div><div class="progress" style="height:4px;margin-top:4px"><i style="width:${p.pct}%;background:${tp.accent}"></i></div></div><span class="small muted" style="text-align:right">D${depthOf(tp)}</span></div>`; }).join('')}
          </div>
        </div>
      </div>
      <div class="grid" style="align-content:start">
        ${simCard}
        <div class="card mentor-card"><div class="row" style="align-items:flex-start">${mentorAvatar(52)}<div><div class="upper">${t('aiMentor')}</div><p class="small" style="margin:6px 0 10px">${advice}</p><a class="btn sm" href="#/mentor">${icon('chat', 'sm')} ${t('askMentor')}</a></div></div></div>
        <div class="card"><div class="card-head"><h3>${t('recentAchievements')}</h3><a class="small" href="#/achievements">${t('all')}</a></div><div class="badge-row">${badges}</div>${earned.length ? '' : `<p class="tiny muted" style="margin:10px 0 0">${t('firstBadgeHint')}</p>`}</div>
        <div class="card"><div class="upper" style="margin-bottom:10px">${t('upcomingMilestone')}</div>
          ${nextDepth ? `<div class="row"><div class="badge" style="width:44px;height:44px">${hexBadge('mint')}${icon('layers')}</div><div><b>${t('depth')} ${nextDepth.depth} · ${esc(L(nextDepth.title))}</b><div class="small muted">${t('depthMilestone', { cap: nextDepth.cap, n: topics().filter(x => depthOf(x) === nextDepth.depth).length })}</div></div></div>` : ''}
          ${nr ? `<div class="row" style="margin-top:12px"><div class="badge" style="width:44px;height:44px">${hexBadge('gold')}${icon('crown')}</div><div><b>${esc(L(nr.title))}</b><div class="small muted">${t('reachLevel', { n: nr.level })} · ${Math.max(0, xpForLevel(nr.level) - S.p.xp)} XP</div></div></div>` : ''}
        </div>
      </div>
    </div>`;
}
