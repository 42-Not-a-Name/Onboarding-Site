// "Test your knowledge": a mixed quiz over the modules (topics) the learner has reached.
// Opened from the kiosk in the common space and from the top of the Resource Library.
import { S, L, save, bumpDaily, topics, mission, missionsOf, topicUnlocked, nextStep, grantReward, today, settings, gainsFor, RES, RES_ICON } from './state.js';
import { t } from './i18n.js';
import { icon } from './icons.js';
import { esc, modal, shuffled, ring } from './ui.js';
import { refreshChrome } from './app.js';

const cfg = () => ({ resPerCorrect: 2, resDailyMax: 30, passScore: 0.7, passXp: 20, ...(settings().knowledgeTest || {}) });

/** The resource a question trains: the biggest gain of the lesson it comes from, else of its module. */
function resourceOf(q) {
  const pickMax = g => RES.slice().sort((a, b) => (g[b] || 0) - (g[a] || 0)).find(r => g[r] > 0);
  const own = q.from?.gives ? pickMax(gainsFor(q.from)) : null;
  if (own) return own;
  const sum = {}; for (const m of missionsOf(q.topic.id)) for (const [r, v] of Object.entries(gainsFor(m))) sum[r] = (sum[r] || 0) + v;
  return pickMax(sum) || RES[0];
}
const pill = (r, v, i = 0) => `<span class="res-impact-pill ${r}" style="--delay:${i * 90}ms">${icon(RES_ICON[r])}<b class="res-num">+${v}</b><span class="res-lbl">${t('m_' + r)}</span></span>`;

/** Practice questions of a module. Prefers the bank built by `make digest` (authored quizzes plus
 *  questions generated from the fed lessons); falls back to the authored quizzes in the journey. */
function questionsOf(tp) {
  const bank = S.data.digest?.modules?.[tp.id]?.questions;
  if (bank?.length) {
    return bank.filter(q => q.options?.length > 1).map(q => ({ ...q, topic: tp, from: mission(q.source?.mission) || { id: q.source?.mission, title: q.source?.title || {} } }));
  }
  return missionsOf(tp.id).flatMap(m => {
    if (m.type === 'quiz') return (m.quiz?.questions || []).map(q => ({ q: q.q, options: q.options, answer: q.answer, explain: q.explain, topic: tp, from: m }));
    if (m.type === 'discovery' && m.discovery?.question) { const d = m.discovery; return [{ q: d.question, options: d.options, answer: d.answer, explain: d.explain, topic: tp, from: m }]; }
    return [];
  }).filter(x => x.options?.length > 1);
}

/** Modules reached so far: every unlocked module up to and including the one the learner is on now. */
export function reachedModules() {
  const all = topics();
  const cur = nextStep()?.t;
  let idx = cur ? all.findIndex(x => x.id === cur.id) : -1;
  if (idx < 0) all.forEach((x, i) => { if (topicUnlocked(x)) idx = i; });
  return all.slice(0, Math.max(idx, 0) + 1).filter(topicUnlocked);
}
export function knowledgeSummary() {
  const mods = reachedModules();
  return { modules: mods, questions: mods.reduce((n, tp) => n + questionsOf(tp).length, 0), best: S.p.knowledge?.best ?? null, digestAt: S.data.digest?.generatedAt || null };
}

/** Opens the test. With `quick` it starts at once on the default modules; otherwise it opens on module selection. */
export function knowledgeTest({ scene = false, onClose, quick = false } = {}) {
  const all = topics();
  const reached = new Set(reachedModules().map(x => x.id));
  let picked = new Set(reached);
  let size = 10;
  let run = null;

  const md = modal('<div class="modal-body" id="kt"></div><div class="modal-foot" id="ktf"></div>', { wide: true, scene, onClose });
  const body = md.el.querySelector('#kt'), foot = md.el.querySelector('#ktf');

  const head = sub => `<div class="row" style="gap:14px;margin-bottom:14px"><div class="kt-ico">${icon('target')}</div><div><div class="upper">${t('kt_kicker')}</div><h2 style="margin:2px 0 0">${t('kt_title')}</h2>${sub ? `<div class="small muted">${sub}</div>` : ''}</div></div>`;

  function setup() {
    const pool = all.filter(tp => picked.has(tp.id)).flatMap(questionsOf);
    body.innerHTML = `${head(t('kt_setupSub'))}
      <div class="row wrap" style="justify-content:space-between;gap:8px;margin-bottom:8px"><div class="upper">${t('kt_modules')}</div>
        <div class="row" style="gap:6px"><button class="btn ghost sm" data-sel="reached">${t('kt_upToCurrent')}</button><button class="btn ghost sm" data-sel="none">${t('kt_clear')}</button></div></div>
      <div class="kt-mods">${all.map((tp, i) => {
        const open = topicUnlocked(tp); const n = questionsOf(tp).length;
        return `<label class="kt-mod ${open ? '' : 'locked'} ${picked.has(tp.id) ? 'on' : ''}"><input type="checkbox" data-mod="${tp.id}" ${picked.has(tp.id) ? 'checked' : ''} ${open && n ? '' : 'disabled'}>
          <span class="swatch" style="background:${tp.accent}"></span><span class="kt-mod-name"><b>${i + 1}. ${esc(L(tp.title))}</b><span class="tiny muted">${open ? `${n} ${t('kt_questionsLower')}` : t('locked')}</span></span>${open ? '' : icon('lock', 'sm')}</label>`;
      }).join('')}</div>
      <div class="row wrap" style="gap:8px;margin-top:16px;align-items:center"><span class="upper" style="margin-right:6px">${t('kt_length')}</span>
        <div class="seg">${[5, 10, 20].map(n => `<button class="${size === n ? 'on' : ''}" data-size="${n}">${n}</button>`).join('')}</div>
        <span class="small muted" style="margin-left:auto">${t('kt_poolInfo', { n: pool.length })}</span></div>
      <p class="small muted" style="margin:14px 0 0">${icon('trend', 'sm')} ${t('kt_resHint')}</p>
      ${S.p.knowledge?.best != null ? `<p class="small muted" style="margin:14px 0 0">${icon('trophy', 'sm')} ${t('kt_best', { pct: Math.round(S.p.knowledge.best * 100) })}</p>` : ''}`;
    foot.innerHTML = `<button class="btn" data-close>${t('close')}</button><button class="btn primary" data-start ${pool.length ? '' : 'disabled'}>${t('kt_start')} ${icon('arrowRight')}</button>`;
    body.querySelectorAll('[data-mod]').forEach(c => { c.onchange = () => { c.checked ? picked.add(c.dataset.mod) : picked.delete(c.dataset.mod); setup(); }; });
    body.querySelector('[data-sel="reached"]').onclick = () => { picked = new Set(reached); setup(); };
    body.querySelector('[data-sel="none"]').onclick = () => { picked = new Set(); setup(); };
    body.querySelectorAll('[data-size]').forEach(b => { b.onclick = () => { size = +b.dataset.size; setup(); }; });
    foot.querySelector('[data-start]').onclick = () => start(pool);
    foot.querySelector('[data-close]').onclick = () => md.close();
  }

  function start(pool) {
    const qs = shuffled(pool).slice(0, size).map(q => ({ ...q, order: shuffled(q.options.map((_, k) => k)) }));
    run = { qs, i: 0, answers: [], gained: {} };
    ask();
  }

  function ask() {
    const q = run.qs[run.i];
    body.innerHTML = `${head(`${t('question')} ${run.i + 1} / ${run.qs.length} · ${esc(L(q.topic.title))}`)}
      <div class="progress" style="margin-bottom:16px"><i style="width:${100 * run.i / run.qs.length}%"></i></div>
      <h3 style="margin:0 0 12px;font-size:17px">${esc(L(q.q))}</h3>
      <div id="ktq">${q.order.map((k, n) => `<button class="q-opt" data-k="${k}"><span class="key">${String.fromCharCode(65 + n)}</span>${esc(L(q.options[k]))}</button>`).join('')}</div><div id="ktx"></div>`;
    foot.innerHTML = `<button class="btn" data-close>${t('kt_quit')}</button><button class="btn primary" data-next disabled>${run.i < run.qs.length - 1 ? t('next') : t('kt_seeResults')} ${icon('arrowRight')}</button>`;
    foot.querySelector('[data-close]').onclick = () => md.close();
    body.querySelectorAll('[data-k]').forEach(b => {
      b.onclick = () => {
        const k = +b.dataset.k; const right = k === q.answer; if (right) bumpDaily('quiz');
        run.answers.push({ q, k, right });
        let gain = '';
        if (right) {
          // small resource reward for the topic of the question – never a loss, capped per day
          const kn = S.p.knowledge || (S.p.knowledge = { history: [] });
          if (kn.resDay !== today()) { kn.resDay = today(); kn.resToday = 0; }
          const room = Math.max(0, cfg().resDailyMax - kn.resToday);
          const r = resourceOf(q); const want = Math.min(cfg().resPerCorrect, room);
          const applied = want > 0 ? (grantReward({ res: { [r]: want } }, { kind: 'knowledge', learning: true }).res[r]?.applied || 0) : 0;
          kn.resToday += applied; save(); refreshChrome();
          if (applied > 0) { run.gained[r] = (run.gained[r] || 0) + applied; gain = `<div class="res-impact-row" style="justify-content:flex-start">${pill(r, applied)}</div>`; }
          else gain = `<p class="tiny muted" style="margin:8px 0 0">${room ? t('kt_capFull') : t('kt_dailyCap')}</p>`;
        } else gain = `<p class="tiny muted" style="margin:8px 0 0">${t('kt_noLoss')}</p>`;
        body.querySelectorAll('[data-k]').forEach(x => { x.disabled = true; const kk = +x.dataset.k; if (kk === q.answer) x.classList.add('right'); else if (kk === k) x.classList.add('wrong'); });
        body.querySelector('#ktx').innerHTML = `<div class="explain" style="margin-top:6px"><b class="${right ? 'mint' : 'red'}">${right ? t('rightAnswer') : t('notQuite')}</b> ${esc(L(q.explain) || '')}</div>${gain}`;
        const nx = foot.querySelector('[data-next]'); nx.disabled = false; nx.focus();
      };
    });
    foot.querySelector('[data-next]').onclick = () => { run.i++; run.i < run.qs.length ? ask() : results(); };
  }

  function results() {
    const n = run.answers.length, ok = run.answers.filter(a => a.right).length, pct = n ? ok / n : 0;
    const kn = S.p.knowledge || (S.p.knowledge = { history: [] });
    kn.history = [...(kn.history || []), { at: Date.now(), score: pct, n, modules: [...picked] }].slice(-20);
    kn.best = Math.max(kn.best ?? 0, pct);
    let reward = null;
    const PASS = cfg().passScore;
    if (pct >= PASS && kn.rewardDay !== today()) { kn.rewardDay = today(); reward = grantReward({ xp: cfg().passXp }, { kind: 'knowledge', learning: true }); }
    const gainedPills = RES.filter(r => run.gained[r]).map((r, i) => pill(r, run.gained[r], i)).join('');
    save(); refreshChrome();
    const byMod = [...new Set(run.answers.map(a => a.q.topic.id))].map(id => {
      const as = run.answers.filter(a => a.q.topic.id === id); return { tp: as[0].q.topic, ok: as.filter(a => a.right).length, n: as.length };
    });
    const wrong = run.answers.filter(a => !a.right);
    body.innerHTML = `${head(pct >= PASS ? t('kt_passed') : t('kt_keepGoing'))}
      <div class="kt-score"><div class="kt-ring">${ring(pct * 100, 112, 10)}<b>${Math.round(pct * 100)}%</b></div>
        <div><div style="font-size:22px;font-weight:750">${t('kt_scoreLine', { ok, n })}</div>
        <div class="upper" style="margin-top:10px">${t('kt_youGained')}</div>
        <div class="res-impact-row" style="justify-content:flex-start;margin-top:6px">${gainedPills}${reward ? `<span class="res-impact-pill xp">${icon('bolt')}<b class="res-num">+${reward.xp}</b><span class="res-lbl">XP</span></span>` : ''}${!gainedPills && !reward ? `<span class="small muted">${t('kt_nothingGained')}</span>` : ''}</div>
        ${reward ? '' : `<div class="tiny muted" style="margin-top:6px">${pct >= PASS ? t('kt_rewardTaken') : t('kt_passHint', { pct: Math.round(PASS * 100), xp: cfg().passXp })}</div>`}</div></div>
      <div class="upper" style="margin:18px 0 8px">${t('kt_byModule')}</div>
      ${byMod.map(x => `<div class="kt-bar"><span class="swatch" style="background:${x.tp.accent}"></span><span class="small" style="flex:1;min-width:0">${esc(L(x.tp.title))}</span><div class="progress" style="width:38%"><i style="width:${100 * x.ok / x.n}%"></i></div><b class="small" style="width:44px;text-align:right">${x.ok}/${x.n}</b></div>`).join('')}
      ${wrong.length ? `<details class="kt-review"><summary class="upper">${t('kt_review', { n: wrong.length })}</summary>${wrong.map(a => `<div class="kt-wrong"><b class="small">${esc(L(a.q.q))}</b><div class="small"><span class="red">${icon('x', 'sm')} ${esc(L(a.q.options[a.k]))}</span></div><div class="small"><span class="mint">${icon('check', 'sm')} ${esc(L(a.q.options[a.q.answer]))}</span></div><div class="tiny muted">${t('fromLesson')}: <a href="#/mission/${a.q.from.id}">${esc(L(a.q.from.title))}</a></div></div>`).join('')}</details>` : ''}`;
    foot.innerHTML = `<button class="btn" data-setup>${icon('sliders', 'sm')} ${t('kt_changeModules')}</button><button class="btn" data-again>${icon('refresh', 'sm')} ${t('kt_again')}</button><button class="btn primary" data-close>${t('kt_done')}</button>`;
    foot.querySelector('[data-setup]').onclick = setup;
    foot.querySelector('[data-again]').onclick = () => start(all.filter(tp => picked.has(tp.id)).flatMap(questionsOf));
    foot.querySelector('[data-close]').onclick = () => md.close();
    body.querySelectorAll('a[href^="#/mission/"]').forEach(a => a.addEventListener('click', () => md.close()));
  }

  if (quick) start(all.filter(tp => picked.has(tp.id)).flatMap(questionsOf)); else setup();
  return md;
}
