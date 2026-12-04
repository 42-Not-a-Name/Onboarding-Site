// Requirement-profile self-assessment ("Můj požadavkový profil – sebehodnocení").
// Statements, competencies and tips come from the Slack workbook via make ingest
// (data/processed/self-assessment.json) plus English texts from config/self-assessment.json.
import { S, L, save, topic, missionsOf, track, potentialTopics, allMissions, done } from './state.js';
import { t } from './i18n.js';
import { icon } from './icons.js';
import { esc } from './ui.js';

export const selfAssessment = () => S.data.selfAssessment || null;

/** Average per competency (reversed statements count as 6 - answer). */
export function scoreOf(answers, sa = selfAssessment()) {
  if (!sa) return {};
  const [lo, hi] = sa.scale || [1, 5];
  const out = {};
  for (const c of sa.competencies) {
    const vals = sa.statements.filter(s => s.competency === c.id).map(s => {
      const v = answers[s.n]; if (v == null) return null;
      return s.reversed ? lo + hi - v : v;
    }).filter(v => v != null);
    out[c.id] = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  }
  return out;
}
export function verdict(score, sa = selfAssessment()) {
  if (score == null) return null;
  return score > sa.strengthAbove ? 'strength' : score < sa.potentialBelow ? 'potential' : 'balanced';
}

function radar(sa, scores) {
  const n = sa.competencies.length, cx = 170, cy = 150, R = 110;
  const pt = (i, v) => { const a = -Math.PI / 2 + 2 * Math.PI * i / n; return [cx + R * v * Math.cos(a), cy + R * v * Math.sin(a)]; };
  const ring = f => sa.competencies.map((_, i) => pt(i, f).join(',')).join(' ');
  const poly = sa.competencies.map((c, i) => pt(i, ((scores[c.id] ?? 1) - 1) / 4).join(',')).join(' ');
  const labels = sa.competencies.map((c, i) => {
    const [x, y] = pt(i, 1.2); const anchor = x < cx - 10 ? 'end' : x > cx + 10 ? 'start' : 'middle';
    return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" class="sc-axis ${verdict(scores[c.id], sa) || ''}">${esc(L(c.name))}</text>`;
  }).join('');
  return `<svg class="sc-radar" viewBox="-120 -5 580 310" role="img" aria-label="${t('sc_title')}">
    ${[0.25, 0.5, 0.75, 1].map(f => `<polygon points="${ring(f)}" class="sc-ring"/>`).join('')}
    <polygon points="${ring((sa.strengthAbove - 1) / 4)}" class="sc-strength-line"/>
    <polygon points="${poly}" class="sc-poly"/>
    ${sa.competencies.map((c, i) => { const [x, y] = pt(i, ((scores[c.id] ?? 1) - 1) / 4); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" class="sc-dot ${verdict(scores[c.id], sa) || ''}"/>`; }).join('')}
    ${labels}</svg>`;
}

/** Result view: radar, then strengths and potentials with the tips from the workbook. */
export function resultsHtml(answers, { compact = false } = {}) {
  const sa = selfAssessment(); if (!sa) return '';
  const scores = scoreOf(answers, sa);
  const group = kind => sa.competencies.filter(c => verdict(scores[c.id], sa) === kind);
  const card = (c, kind) => {
    const tip = L(c[kind]) || '';
    const topics = (c.topics || []).map(topic).filter(Boolean);
    return `<div class="sc-card ${kind}"><div class="row" style="justify-content:space-between;gap:8px"><b>${esc(L(c.name))}</b><span class="sc-score">${scores[c.id].toFixed(1)}</span></div>
      <div class="tiny muted" style="margin:2px 0 6px">${esc(L(c.desc))}</div>${tip ? `<p class="small" style="margin:0">${esc(tip)}</p>` : ''}
      ${kind === 'potential' && topics.length && !compact ? `<div class="row wrap" style="gap:6px;margin-top:8px">${topics.map(tp => `<a class="chip" href="#/journey?node=${missionsOf(tp.id)[0]?.id || ''}">${icon(tp.icon, 'sm')} ${esc(L(tp.title))}</a>`).join('')}</div>` : ''}</div>`;
  };
  const strong = group('strength'), grow = group('potential');
  return `<div class="sc-results">
    <div class="sc-top">${radar(sa, scores)}
      <div class="sc-legend"><div class="upper">${t('sc_yourProfile')}</div>
        ${sa.competencies.map(c => `<div class="sc-row ${verdict(scores[c.id], sa)}"><span>${esc(L(c.name))}</span><div class="sc-bar"><i style="width:${(((scores[c.id] ?? 1) - 1) / 4 * 100).toFixed(0)}%"></i></div><b>${scores[c.id]?.toFixed(1) ?? '–'}</b></div>`).join('')}
        <div class="tiny muted" style="margin-top:8px">${t('sc_thresholds', { hi: sa.strengthAbove, lo: sa.potentialBelow })}</div></div></div>
    ${compact ? '' : nextForYou()}
    ${compact ? '' : `<div class="grid sc-cols"><div><h3>${icon('star', 'sm')} ${t('sc_strengths')}</h3>${strong.map(c => card(c, 'strength')).join('') || `<p class="small muted">${t('sc_noStrengths')}</p>`}</div>
      <div><h3>${icon('trend', 'sm')} ${t('sc_potentials')}</h3>${grow.map(c => card(c, 'potential')).join('') || `<p class="small muted">${t('sc_noPotentials')}</p>`}</div></div>
    <p class="tiny muted">${icon('info', 'sm')} ${t('sc_disclaimer')}</p>`}</div>`;
}

/** Side missions picked from the potentials for development – the loop assess → learn → practise. */
function nextForYou() {
  const tops = potentialTopics(); if (!tops.length) return '';
  const ms = allMissions().filter(m => tops.includes(m.topic) && m.optional && !done(m.id)).slice(0, 4);
  if (!ms.length) return '';
  return `<div class="card flat sc-next"><div class="upper">${icon('star', 'sm')} ${t('sc_nextForYou')}</div><p class="small muted" style="margin:4px 0 8px">${t('sc_nextSub')}</p>
    <div class="row wrap" style="gap:6px">${ms.map(m => `<a class="chip" href="#/mission/${m.id}">${esc(L(m.title))}</a>`).join('')}</div></div>`;
}
/** Mission content: the questionnaire (one competency per page), then the results. */
export function selfCheckMission(m, ctx) {
  const sa = selfAssessment();
  if (!sa) return null;
  const answers = { ...(S.p.selfAssessment?.answers || {}) };
  const pages = sa.competencies.map(c => sa.statements.filter(s => s.competency === c.id));
  const labels = sa.scaleLabels ? L(sa.scaleLabels) : null;
  let page = 0, showResults = Object.keys(answers).length >= sa.statements.length;
  const answered = () => sa.statements.filter(s => answers[s.n] != null).length;
  const html = `<div class="selfcheck" id="sc"></div>`;
  let root;
  const draw = () => {
    const box = root.querySelector('#sc');
    if (showResults) {
      box.innerHTML = `${resultsHtml(answers)}<button class="btn ghost sm" data-sc="edit" style="margin-top:6px">${icon('edit', 'sm')} ${t('sc_change')}</button>`;
      box.querySelector('[data-sc="edit"]').onclick = () => { showResults = false; page = 0; draw(); };
      ctx.update(); return;
    }
    const list = pages[page];
    box.innerHTML = `${page === 0 ? `<div class="card flat" style="margin-bottom:14px"><p class="small" style="margin:0">${esc(L(sa.intro))}</p></div>` : ''}
      <div class="row" style="justify-content:space-between"><span class="upper">${t('sc_part', { n: page + 1, of: pages.length })}</span><span class="small muted">${answered()} / ${sa.statements.length}</span></div>
      <div class="progress" style="margin:6px 0 14px"><i style="width:${100 * answered() / sa.statements.length}%"></i></div>
      ${list.map(s => `<div class="sc-q"><div class="small" style="font-weight:600">${esc(L(s.text))}</div>
        <div class="sc-scale" role="radiogroup" aria-label="${esc(L(s.text))}">${[1, 2, 3, 4, 5].map(v => `<button role="radio" aria-checked="${answers[s.n] === v}" class="${answers[s.n] === v ? 'on' : ''}" data-n="${s.n}" data-v="${v}" title="${labels ? esc(labels[v - 1]) : v}">${v}</button>`).join('')}</div></div>`).join('')}
      ${labels ? `<div class="sc-labels tiny muted"><span>1 · ${esc(labels[0])}</span><span>5 · ${esc(labels[4])}</span></div>` : ''}
      <div class="row" style="justify-content:space-between;margin-top:14px"><button class="btn ghost sm" data-sc="prev" ${page ? '' : 'disabled'}>${icon('chevLeft', 'sm')} ${t('previous')}</button>
        ${page < pages.length - 1 ? `<button class="btn sm" data-sc="next" ${list.every(s => answers[s.n] != null) ? '' : 'disabled'}>${t('next')} ${icon('chevRight', 'sm')}</button>`
          : `<button class="btn primary sm" data-sc="done" ${answered() >= sa.statements.length ? '' : 'disabled'}>${t('sc_seeProfile')} ${icon('arrowRight', 'sm')}</button>`}</div>`;
    box.querySelectorAll('[data-v]').forEach(b => { b.onclick = () => { answers[+b.dataset.n] = +b.dataset.v; draw(); }; });
    const nav = (k, fn) => { const b = box.querySelector(`[data-sc="${k}"]`); if (b) b.onclick = fn; };
    nav('prev', () => { page--; draw(); });
    nav('next', () => { page++; draw(); box.scrollIntoView?.({ block: 'start', behavior: 'smooth' }); });
    nav('done', () => {
      S.p.selfAssessment = { answers: { ...answers }, at: Date.now(), scores: scoreOf(answers, sa) }; save();
      track('selfassessment', { scores: Object.fromEntries(Object.entries(S.p.selfAssessment.scores).map(([k, v]) => [k, Math.round(v * 10) / 10])) });
      showResults = true; draw();
    });
    ctx.update();
  };
  return { html, bind(r) { root = r; draw(); },
    ready: () => answered() >= sa.statements.length && !!S.p.selfAssessment,
    progress: () => answered() / sa.statements.length };
}
