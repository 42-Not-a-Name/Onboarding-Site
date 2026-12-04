import { S, L, save, nextStep, levelOf, mission, journeyStats, xpFor, minutesOf, checkAchievements, resource, bumpDaily, topics, topic, topicUnlocked, targetSim, simRequirements, boosters } from '../state.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { esc, md, $, mentorAvatar, avatar } from '../ui.js';
import { refreshChrome } from '../app.js';

export async function askMentor(messages) {
  const nxt = nextStep();
  const completedTitles = Object.keys(S.p.completed).map(id => L(mission(id)?.title)).filter(Boolean);
  const progress = {
    name: S.p.profile.name, level: levelOf(), completedTitles, resources: { ...S.p.res },
    nextTitle: nxt ? L(nxt.kind === 'sim' ? nxt.s.title : nxt.m.title) : null,
    next: nxt ? (nxt.kind === 'sim'
      ? { title: L(nxt.s.title), minutes: nxt.s.minutes, xp: S.data.settings.xp.simulation }
      : { title: L(nxt.m.title), minutes: minutesOf(nxt.m), xp: xpFor(nxt.m) }) : null,
  };
  S.p.mentorQuestions++; bumpDaily('mentor');
  checkAchievements(); save();
  try {
    const r = await fetch('/api/ai/mentor', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages, lang: S.lang, journey: S.data.journey.id, progress }) });
    return await r.json();
  } catch {
    return { reply: t('mentorOffline'), sources: [] };
  }
}

// ---------- quick actions (work offline: built from the digest question bank and the simulation data) ----------
function quizMe() {
  const last = Object.entries(S.p.completed).sort((a, b) => (b[1].at || 0) - (a[1].at || 0))[0];
  const lm = last && mission(last[0]);
  const reached = topics().filter(topicUnlocked);
  const tp = lm ? topic(lm.topic) : reached[0];
  const bank = S.data.digest?.modules?.[tp?.id]?.questions || [];
  const own = bank.filter(q => q.source?.mission === lm?.id);
  const pool = own.length ? own : bank.length ? bank : reached.flatMap(x => S.data.digest?.modules?.[x.id]?.questions || []);
  if (!pool.length) return { role: 'assistant', content: t('qa_noQuiz') };
  const q = pool[Math.floor(Math.random() * pool.length)];
  const order = q.options.map((_, k) => k).sort(() => Math.random() - 0.5);
  return { role: 'assistant', content: '', quiz: { q: q.q, options: q.options, answer: q.answer, explain: q.explain, order, from: q.source?.mission, title: lm ? L(lm.title) : L(tp?.title) } };
}
function quizBubble(m, idx) {
  const z = m.quiz; const answered = m.picked != null; const right = m.picked === z.answer;
  return `<div class="msg"><div>${mentorAvatar(36)}</div><div class="bubble"><div class="tiny muted" style="margin-bottom:4px">${t('qa_from', { title: esc(z.title || '') })}</div><b>${esc(L(z.q))}</b>
    <div class="qz-opts">${z.order.map((k, n) => `<button class="q-opt ${answered && k === z.answer ? 'right' : answered && k === m.picked ? 'wrong' : ''}" data-qz="${idx}" data-k="${k}" ${answered ? 'disabled' : ''}><span class="key">${String.fromCharCode(65 + n)}</span>${esc(L(z.options[k]))}</button>`).join('')}</div>
    ${answered ? `<div class="small" style="margin-top:6px"><b class="${right ? 'mint' : 'red'}">${right ? t('rightAnswer') : t('notQuite')}</b> ${esc(L(z.explain) || '')}${z.from && mission(z.from) ? ` <a href="#/mission/${z.from}">${t('qa_open')}</a>` : ''}</div>` : ''}</div></div>`;
}
function simPrep() {
  const tg = targetSim() || null;
  const s = tg?.s || Object.values(S.data.simulations || {})[0];
  if (!s) return { role: 'assistant', content: t('qa_noSim') };
  const reqs = simRequirements(s);
  const lines = reqs.filter(x => x.kind === 'res').map(x => `- ${t('m_' + x.r)}: **${x.have}** / ${x.need} ${x.ok ? '✓' : '– ' + t('qa_short', { n: x.need - x.have })}`);
  const short = reqs.filter(x => x.kind === 'res' && !x.ok);
  const helps = [...new Set(short.flatMap(x => boosters(x.r, 2, { retakes: true })))].slice(0, 3);
  const cast = Object.values(s.characters || {}).slice(0, 4).map(c => `${c.name} (${L(c.role)})`).join(', ');
  const content = [
    `**${L(s.title)}** – ${L(s.tagline)}`,
    `${t('qa_goals')}\n${(s.objectives || []).map(o => `- ${L(o)}`).join('\n')}`,
    cast ? `${t('qa_cast')} ${cast}.` : '',
    `${t('qa_res')}\n${lines.join('\n')}`,
    s.pass?.hint ? `${t('qa_tip')} ${L(s.pass.hint)}` : '',
    t('qa_generic'),
  ].filter(Boolean).join('\n\n');
  return { role: 'assistant', content, sources: [...helps.map(m => ({ ref: m.id, title: L(m.title), kind: 'mission' })), { ref: null, title: t('qa_openSim'), kind: 'sim', href: `#/sim/${s.id}` }] };
}

const SUGGEST = {
  dashboard: ['sug_next', 'sug_conflict', 'sug_vacation', 'sug_90'],
};

export function sourceLink(s) {
  if (s.kind === 'sim') return `<a class="chip gold" href="${s.href}">${icon('controller', 'sm')} ${esc(s.title)}</a>`;
  if (s.kind === 'resource') return `<a class="chip" href="#/library?q=${encodeURIComponent(L(resource(s.ref)?.title) || s.title)}">${icon('file', 'sm')} ${esc(s.title)}</a>`;
  if (mission(s.ref)) return `<a class="chip mint" href="#/mission/${s.ref}">${icon('book', 'sm')} ${esc(s.title)}</a>`;
  return `<span class="chip">${esc(s.title)}</span>`;
}

export function render(el, { q }) {
  S.p.mentorLog ||= [];
  const log = S.p.mentorLog;
  const js = journeyStats();
  el.innerHTML = `
    <div class="row wrap" style="justify-content:space-between;margin-bottom:14px">
      <div class="row">${mentorAvatar(52)}<div><h1 style="margin:0">${t('aiMentor')}</h1><div class="small muted">${t('mentorSub')}</div></div></div>
      <div class="row"><span class="chip ${S.data.meta.llm ? 'mint' : ''}">${icon('bolt', 'sm')} ${S.data.meta.llm ? t('llmOn') : t('llmOff')}</span>${log.length ? `<button class="btn ghost sm" data-act="clear">${icon('trash', 'sm')} ${t('clearChat')}</button>` : ''}</div>
    </div>
    <div class="chat card flat" style="padding:16px">
      <div class="chat-log" id="log" aria-live="polite"></div>
      <div class="quick-acts"><button class="btn sm" data-qa="quiz">${icon('target', 'sm')} ${t('qa_quiz')}</button><button class="btn sm" data-qa="sim">${icon('controller', 'sm')} ${t('qa_sim')}</button></div>
      <div class="suggest" id="sug">${SUGGEST.dashboard.map(k => `<button data-s="${k}">${t(k)}</button>`).join('')}</div>
      <form class="chat-input" id="form"><label class="sr-only" for="msg">${t('yourMessage')}</label><textarea id="msg" class="textarea" placeholder="${t('askAnything')}" rows="1"></textarea><button class="btn primary" type="submit" aria-label="${t('send')}">${icon('send')}</button></form>
      <div class="tiny muted" style="margin-top:6px">${t('mentorDisclaimer')}</div>
    </div>`;
  const logEl = $('#log', el), form = $('#form', el), input = $('#msg', el);
  const draw = () => {
    logEl.innerHTML = (log.length ? '' : `<div class="msg"><div>${mentorAvatar(36)}</div><div class="bubble">${md(t('mentorHello', { name: S.p.profile.name, pct: js.pct }))}</div></div>`) +
      log.map(m => m.role === 'user'
        ? `<div class="msg me"><div>${avatar(S.p.profile.name, 36)}</div><div class="bubble">${esc(m.content)}</div></div>`
        : m.quiz ? quizBubble(m, log.indexOf(m))
        : `<div class="msg"><div>${mentorAvatar(36)}</div><div class="bubble">${md(m.content)}${m.sources?.length ? `<div class="sources">${m.sources.map(sourceLink).join('')}</div>` : ''}${m.note ? `<div class="tiny muted" style="margin-top:6px">${esc(m.note)}</div>` : ''}</div></div>`).join('');
    logEl.scrollTop = logEl.scrollHeight;
    logEl.querySelectorAll('[data-qz]').forEach(b => {
      b.onclick = () => {
        const m = log[+b.dataset.qz]; if (!m || m.picked != null) return;
        m.picked = +b.dataset.k; if (m.picked === m.quiz.answer) bumpDaily('quiz');
        S.p.mentorLog = log.slice(-40); save(); draw(); refreshChrome();
      };
    });
  };
  const quickAct = kind => {
    const out = kind === 'quiz' ? quizMe() : simPrep();
    log.push({ role: 'user', content: t(kind === 'quiz' ? 'qa_quiz' : 'qa_sim') });
    log.push(out); S.p.mentorLog = log.slice(-40); save(); draw();
  };
  el.querySelectorAll('[data-qa]').forEach(b => { b.onclick = () => quickAct(b.dataset.qa); });
  const send = async text => {
    text = text.trim(); if (!text) return;
    log.push({ role: 'user', content: text }); input.value = ''; draw();
    logEl.insertAdjacentHTML('beforeend', `<div class="msg" id="typing"><div>${mentorAvatar(36)}</div><div class="bubble"><span class="typing"><i></i><i></i><i></i></span></div></div>`);
    logEl.scrollTop = logEl.scrollHeight;
    const res = await askMentor(log.slice(-10).map(({ role, content }) => ({ role, content })));
    log.push({ role: 'assistant', content: res.reply, sources: res.sources, note: res.note });
    S.p.mentorLog = log.slice(-40); save(); draw(); refreshChrome();
  };
  form.onsubmit = e => { e.preventDefault(); send(input.value); };
  input.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input.value); } };
  el.querySelectorAll('[data-s]').forEach(b => { b.onclick = () => send(t(b.dataset.s)); });
  const c = el.querySelector('[data-act="clear"]'); if (c) c.onclick = () => { S.p.mentorLog = []; save(); render(el, { q }); };
  draw();
  const pre = q.get('ask'); if (pre) { history.replaceState(null, '', '#/mentor'); send(pre); }
  input.focus({ preventScroll: true });
  // the chat fills the screen below the header, so the message box is always visible
  el.classList.add('mentor-view');
  return () => el.classList.remove('mentor-view');
}
