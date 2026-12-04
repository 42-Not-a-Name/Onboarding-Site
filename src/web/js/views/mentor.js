import { S, L, save, nextStep, levelOf, mission, journeyStats, xpFor, minutesOf, checkAchievements, resource } from '../state.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { esc, md, $, mentorAvatar, avatar, toast } from '../ui.js';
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
  S.p.mentorQuestions++;
  const fresh = checkAchievements(); save();
  if (fresh.length) toast(`${t('achievementUnlocked')}: ${L(fresh[0].title)}`);
  try {
    const r = await fetch('/api/ai/mentor', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages, lang: S.lang, journey: S.data.journey.id, progress }) });
    return await r.json();
  } catch {
    return { reply: t('mentorOffline'), sources: [] };
  }
}

const SUGGEST = {
  dashboard: ['sug_next', 'sug_conflict', 'sug_vacation', 'sug_90'],
};

export function sourceLink(s) {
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
      <div class="suggest" id="sug">${SUGGEST.dashboard.map(k => `<button data-s="${k}">${t(k)}</button>`).join('')}</div>
      <form class="chat-input" id="form"><label class="sr-only" for="msg">${t('yourMessage')}</label><textarea id="msg" class="textarea" placeholder="${t('askAnything')}" rows="1"></textarea><button class="btn primary" type="submit" aria-label="${t('send')}">${icon('send')}</button></form>
      <div class="tiny muted" style="margin-top:6px">${t('mentorDisclaimer')}</div>
    </div>`;
  const logEl = $('#log', el), form = $('#form', el), input = $('#msg', el);
  const draw = () => {
    logEl.innerHTML = (log.length ? '' : `<div class="msg"><div>${mentorAvatar(36)}</div><div class="bubble">${md(t('mentorHello', { name: S.p.profile.name, pct: js.pct }))}</div></div>`) +
      log.map(m => m.role === 'user'
        ? `<div class="msg me"><div>${avatar(S.p.profile.name, 36)}</div><div class="bubble">${esc(m.content)}</div></div>`
        : `<div class="msg"><div>${mentorAvatar(36)}</div><div class="bubble">${md(m.content)}${m.sources?.length ? `<div class="sources">${m.sources.map(sourceLink).join('')}</div>` : ''}${m.note ? `<div class="tiny muted" style="margin-top:6px">${esc(m.note)}</div>` : ''}</div></div>`).join('');
    logEl.scrollTop = logEl.scrollHeight;
  };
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
  input.focus();
}
