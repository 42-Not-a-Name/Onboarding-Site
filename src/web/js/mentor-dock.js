// Sprout, the AI mentor, docked in the corner of every page. Clicking it opens a small chat window
// that shares its conversation with the full AI Mentor page.
import { S, save, journeyStats } from './state.js';
import { t } from './i18n.js';
import { icon } from './icons.js';
import { esc, md } from './ui.js';
import { place } from './pixel.js';
import { sproutSprite } from './pixel-people.js';
import { playerPortrait } from './character.js';
import { askMentor, sourceLink } from './views/mentor.js';

let open = false, busy = false;
const SUGGEST = ['sug_next', 'sug_conflict', 'sug_vacation', 'sug_90'];
const sprout = size => { const s = sproutSprite(0); return `<svg class="dock-sprout" width="${size}" height="${size * s.h / s.w}" viewBox="0 0 ${s.w} ${s.h}" aria-hidden="true">${place(s, s.ox, s.oy, 1)}</svg>`; };

function messages() {
  const log = S.p.mentorLog ||= [];
  const hello = `<div class="msg"><div class="dock-av">${sprout(26)}</div><div class="bubble">${md(t('mentorHello', { name: S.p.profile.name, pct: journeyStats().pct }))}</div></div>`;
  return (log.length ? '' : hello) + log.map(m => m.role === 'user'
    ? `<div class="msg me"><div class="dock-av">${playerPortrait(28)}</div><div class="bubble">${esc(m.content)}</div></div>`
    : `<div class="msg"><div class="dock-av">${sprout(26)}</div><div class="bubble">${md(m.content)}${m.sources?.length ? `<div class="sources">${m.sources.map(sourceLink).join('')}</div>` : ''}</div></div>`).join('')
    + (busy ? `<div class="msg"><div class="dock-av">${sprout(26)}</div><div class="bubble"><span class="typing"><i></i><i></i><i></i></span></div></div>` : '');
}

function panel() {
  const log = S.p.mentorLog || [];
  return `<section class="dock-panel" role="dialog" aria-label="${t('aiMentor')}">
    <header class="dock-head">${sprout(30)}<div class="dock-title"><b>${t('aiMentor')}</b><span class="${S.data.meta?.llm ? 'on' : ''}">${S.data.meta?.llm ? t('llmOn') : t('llmOff')}</span></div>
      <a class="icon-btn" href="#/mentor" data-dock="full" aria-label="${t('openFullChat')}" title="${t('openFullChat')}">${icon('fwd', 'sm')}</a>
      <button class="icon-btn" type="button" data-dock="close" aria-label="${t('close')}">${icon('x', 'sm')}</button></header>
    <div class="dock-log" aria-live="polite">${messages()}</div>
    ${log.length ? '' : `<div class="dock-suggest">${SUGGEST.map(k => `<button type="button" data-s="${k}">${t(k)}</button>`).join('')}</div>`}
    <form class="dock-input"><label class="sr-only" for="dock-msg">${t('yourMessage')}</label>
      <textarea id="dock-msg" class="textarea" rows="1" placeholder="${t('askMentor')}…"></textarea>
      <button class="btn primary" type="submit" aria-label="${t('send')}" ${busy ? 'disabled' : ''}>${icon('send')}</button></form>
  </section>`;
}

/** Mount (or remount) the dock after each route. `route` is the current view name. */
export function mountMentorDock(route) {
  document.querySelectorAll('.mentor-dock').forEach(d => d.remove());
  if (!S.p?.profile?.onboarded || route === 'mentor') return;
  const host = document.querySelector('.main') || document.body;
  const dock = document.createElement('div');
  dock.className = `mentor-dock route-${route}${open ? ' open' : ''}`;
  host.appendChild(dock);
  const draw = (focus = false) => {
    dock.classList.toggle('open', open);
    dock.innerHTML = `${open ? panel() : ''}<button class="dock-btn" type="button" aria-expanded="${open}" aria-label="${open ? t('close') : t('mentorOpen')}" title="${t('mentorOpen')}">${open ? icon('x') : sprout(40)}</button>`;
    const log = dock.querySelector('.dock-log'); if (log) log.scrollTop = log.scrollHeight;
    bind(); if (focus && open) dock.querySelector('#dock-msg')?.focus();
  };
  const send = async text => {
    text = text.trim(); if (!text || busy) return;
    const log = S.p.mentorLog ||= [];
    log.push({ role: 'user', content: text }); busy = true; draw();
    const res = await askMentor(log.slice(-10).map(({ role, content }) => ({ role, content })));
    log.push({ role: 'assistant', content: res.reply, sources: res.sources, note: res.note });
    S.p.mentorLog = log.slice(-40); busy = false; save();
    if (dock.isConnected) draw(true);
  };
  function bind() {
    dock.querySelector('.dock-btn').onclick = () => { open = !open; draw(true); };
    if (!open) return;
    dock.querySelector('[data-dock="close"]').onclick = () => { open = false; draw(); dock.querySelector('.dock-btn').focus(); };
    dock.querySelector('[data-dock="full"]').onclick = () => { open = false; };
    const input = dock.querySelector('#dock-msg');
    dock.querySelector('.dock-input').onsubmit = e => { e.preventDefault(); send(input.value); };
    input.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input.value); } if (e.key === 'Escape') { open = false; draw(); } };
    dock.querySelectorAll('[data-s]').forEach(b => { b.onclick = () => send(t(b.dataset.s)); });
  }
  draw();
}
