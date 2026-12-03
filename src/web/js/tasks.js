// Tasks assigned by HR/admins. They arrive in the notification bell with a deadline.
import { S, L, save, grantReward, notify, mission, syncNow, applyGrants } from './state.js';
import { t } from './i18n.js';
import { icon } from './icons.js';
import { esc, modal, toast, rewardOverlay, resChip } from './ui.js';

let pollTimer = null;
const listeners = new Set();
export const onTasksChange = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach(fn => { try { fn(); } catch { /* view gone */ } });

function headers() { return { 'content-type': 'application/json', 'x-user': S.user?.token || '' }; }

export async function fetchTasks({ silent = false } = {}) {
  if (!S.user || S.preview) return S.tasks;
  try {
    const r = await fetch('/api/me/tasks', { headers: headers() });
    if (!r.ok) return S.tasks;
    const { tasks, grants } = await r.json();
    if (applyGrants(grants || []) && !silent) toast(t('grantToast'), 4000);
    const known = new Set(S.tasks.map(x => x.id));
    S.tasks = tasks;
    processPenalties();
    const fresh = tasks.filter(x => !known.has(x.id) && x.state === 'open' && !S.p.seenTasks?.[x.id]);
    if (fresh.length) {
      S.p.seenTasks ||= {};
      fresh.forEach(x => { S.p.seenTasks[x.id] = true; notify({ en: `New task: ${x.title}`, cs: `Nový úkol: ${x.title}` }); });
      save();
      if (!silent) toast(`${icon('bell', 'sm')} ${t('newTaskToast', { title: fresh[0].title })}`.replace(/<[^>]+>/g, ''), 4000);
    }
    emit();
  } catch { /* offline */ }
  return S.tasks;
}
export function startPolling() { clearInterval(pollTimer); pollTimer = setInterval(() => fetchTasks(), 30000); }

/** Missed deadlines cost resources once. */
function processPenalties() {
  for (const x of S.tasks) {
    if (x.state !== 'missed' || S.p.taskPenalized[x.id]) continue;
    S.p.taskPenalized[x.id] = Date.now();
    const pen = Object.fromEntries(Object.entries(x.penalty || {}).map(([k, v]) => [k, -Math.abs(v)]));
    if (Object.keys(pen).length) grantReward({ res: pen }, { kind: 'task-missed' });
    notify({ en: `Task missed: ${x.title}`, cs: `Úkol nesplněn: ${x.title}` });
    save();
  }
}

export const openTasks = () => S.tasks.filter(x => x.state === 'open');

export function timeLeft(deadline) {
  const ms = new Date(deadline).getTime() - Date.now();
  if (ms <= 0) return t('overdue');
  const h = Math.floor(ms / 36e5), d = Math.floor(h / 24);
  if (d >= 1) return t('leftDays', { n: d, h: h % 24 });
  if (h >= 1) return t('leftHours', { n: h });
  return t('leftMinutes', { n: Math.max(1, Math.round(ms / 6e4)) });
}
export function urgent(deadline) { return new Date(deadline).getTime() - Date.now() < 24 * 36e5; }

function rewardChips(x) {
  return `${x.reward?.xp ? `<span class="res-chip" style="background:rgba(245,199,107,.14);color:var(--gold)">${icon('bolt')} +${x.reward.xp} XP</span>` : ''}${['reputation', 'budget', 'productivity'].filter(k => x.reward?.[k]).map(k => resChip(k, x.reward[k])).join(' ')}`;
}

export function taskCard(x) {
  const st = x.state;
  return `<button class="task-card ${st} ${st === 'open' && urgent(x.deadline) ? 'urgent' : ''}" data-task="${x.id}">
    <span class="task-ico">${icon(st === 'done' ? 'check' : st === 'missed' ? 'x' : 'clipboard')}</span>
    <span style="flex:1;min-width:0;text-align:left"><b>${esc(x.title)}</b><span class="tiny muted" style="display:block">${st === 'open' ? `${icon('clock', 'sm')} ${timeLeft(x.deadline)}` : st === 'done' ? t('taskDone') : t('taskMissed')}</span></span>
    ${st === 'open' ? `<span class="chip gold" style="flex:none">+${x.reward?.xp || 0} XP</span>` : ''}</button>`;
}

async function complete(x, note) {
  const r = await fetch(`/api/me/tasks/${x.id}/complete`, { method: 'POST', headers: headers(), body: JSON.stringify({ note }) });
  const d = await r.json();
  if (!r.ok) { toast(d.error || 'Error'); return null; }
  Object.assign(x, d.task);
  if (!S.p.taskRewarded[x.id]) {
    S.p.taskRewarded[x.id] = Date.now();
    S.p.tasksDone = (S.p.tasksDone || 0) + 1;
    const rw = grantReward({ xp: x.reward?.xp || 0, res: Object.fromEntries(Object.entries(x.reward || {}).filter(([k]) => k !== 'xp')) }, { kind: 'task' });
    save(); syncNow(); emit();
    return rw;
  }
  emit();
  return null;
}

/** Called after a mission is completed: finish open tasks linked to it. */
export async function autoCompleteFor(missionId) {
  const linked = openTasks().filter(x => x.mission === missionId);
  for (const x of linked) {
    const rw = await complete(x, 'Completed via linked mission');
    if (rw) toast(t('taskAutoDone', { title: x.title }), 4000);
  }
}

export function openTask(id, after) {
  const x = S.tasks.find(y => y.id === id); if (!x) return;
  const m = x.mission && mission(x.mission);
  const md = modal(`<div class="modal-body">
      <div class="row" style="gap:12px"><div class="type-ico" style="background:var(--gold);color:#0E3A2F">${icon('clipboard')}</div><div><div class="upper gold">${t('taskFromHr')}</div><h2 style="margin:2px 0 0">${esc(x.title)}</h2></div></div>
      <div class="row wrap" style="gap:6px;margin:14px 0">${x.state === 'open' ? `<span class="chip ${urgent(x.deadline) ? 'red' : ''}">${icon('clock', 'sm')} ${t('deadline')}: ${new Date(x.deadline).toLocaleString(S.lang)} · ${timeLeft(x.deadline)}</span>` : `<span class="chip ${x.state === 'done' ? 'mint' : 'red'}">${x.state === 'done' ? t('taskDone') : t('taskMissed')}</span>`}</div>
      ${x.description ? `<p style="white-space:pre-wrap">${esc(x.description)}</p>` : ''}
      <div class="upper" style="margin:12px 0 6px">${t('reward')}</div><div class="row wrap" style="gap:6px">${rewardChips(x) || '—'}</div>
      ${Object.keys(x.penalty || {}).length ? `<p class="small" style="margin-top:10px;color:var(--red)">${icon('info', 'sm')} ${t('taskPenaltyNote')} ${Object.entries(x.penalty).map(([k, v]) => resChip(k, -v)).join(' ')}</p>` : ''}
      ${m ? `<div class="card flat" style="margin-top:14px;padding:12px"><div class="small muted">${t('taskLinked')}</div><b>${esc(L(m.title))}</b></div>` : ''}
      ${x.state === 'open' && !m ? `<div class="field" style="margin-top:14px"><label for="tn">${t('taskNote')}</label><textarea id="tn" class="textarea" rows="3"></textarea></div>` : ''}
    </div>
    <div class="modal-foot"><button class="btn" data-close>${t('close')}</button>
      ${x.state === 'open' ? (m ? `<a class="btn primary" href="#/mission/${m.id}" data-close>${t('openMission')} ${icon('arrowRight')}</a>` : `<button class="btn primary" data-done>${icon('check')} ${t('markDone')}</button>`) : ''}</div>`);
  const b = md.el.querySelector('[data-done]');
  if (b) b.onclick = async () => {
    b.disabled = true;
    const rw = await complete(x, md.el.querySelector('#tn')?.value || '');
    md.close();
    if (rw) rewardOverlay(rw, { title: t('taskComplete'), subtitle: x.title, onContinue: after });
  };
}
