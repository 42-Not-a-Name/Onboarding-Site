import { acceptCharacter } from './character.js';
import { acceptOffice, officeGain } from './office.js';

// Learner progress + journey rules. Progress is cached per browser and synced to the server.
//
// Journey model
// - Topics sit at a depth (1 = foundations). Every mission in an unlocked depth is open, in any order.
// - Passing a simulation of depth d opens depth d+1 (more topics = more options the deeper you go).
// - Three resources (reputation, budget, productivity) are percentages that carry across the journey.
//   Missions add resources scaled by their depth's multiplier, capped by the deepest unlocked depth.
// - A simulation needs minimum resources + some missions of its topic. It starts from your resources;
//   passing keeps the changes, failing costs a percentage (never below the entry requirement).
export const S = {
  data: null,        // bootstrap payload from the server
  p: null,           // progress
  lang: 'en',
  preview: false,
  user: null,        // { id, name, token }
  character: null,   // server-checked appearance and cosmetics, separate from progress
  office: null,      // server-owned equipment and confirmed Budget balance
  tasks: [],         // admin-assigned tasks for this user
};
export const RES = ['reputation', 'budget', 'productivity'];
export const RES_ICON = { reputation: 'heart', budget: 'wallet', productivity: 'trend' };

const KEY = () => (S.preview ? 'leadquest.preview.v2' : 'leadquest.v2.' + (S.user?.id || 'guest'));

function blank() {
  return {
    profile: { name: '', experience: null, dept: null, skills: {}, priorities: [], format: null, onboarded: false, tourDone: false },
    completed: {}, sims: {}, simRun: {}, xp: 0, achievements: {}, mentorQuestions: 0, activeDays: [],
    res: null, notifications: [], settings: { reduceMotion: false, streaks: true, voice: true, captions: true, viewMode: 'office', panelOpen: true, anonymous: false },
    xpLog: [], streak: { count: 0, last: null, best: 0 }, encounters: {}, encounterCount: 0, popQuiz: {}, taskPenalized: {}, taskRewarded: {}, tasksDone: 0,
    anon: Math.random().toString(36).slice(2, 10), lang: null,
  };
}

export function loadProgress(serverProgress = null) {
  let local = null;
  try { local = JSON.parse(localStorage.getItem(KEY()) || 'null'); } catch { local = null; }
  // the newer of server copy and local copy wins
  const pick = serverProgress && (!local || (serverProgress.savedAt || 0) >= (local.savedAt || 0)) ? serverProgress : local;
  const b = blank();
  S.p = Object.assign(b, pick || {});
  S.p.settings = Object.assign(b.settings, (pick || {}).settings || {});
  if (!S.p.res) S.p.res = { ...(S.data?.settings?.resources?.start || { reputation: 5, budget: 5, productivity: 5 }) };
  return S.p;
}
let syncTimer = null;
export function save() {
  S.p.savedAt = Math.max(Date.now(), (S.p.savedAt || 0) + 1);
  cacheProgress();
  if (S.preview || !S.user) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(syncNow, 1200);
}
export function cacheProgress() {
  try { localStorage.setItem(KEY(), JSON.stringify(S.p)); } catch { /* storage full or blocked */ }
}
export async function syncNow() {
  if (S.preview || !S.user) return false;
  clearTimeout(syncTimer);
  const user = S.user;
  const p = { ...S.p, mentorLog: (S.p.mentorLog || []).slice(-20) };
  const body = JSON.stringify({ progress: p });
  try {
    const response = await fetch('/api/me/progress', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-user': user.token },
      body,
      keepalive: new Blob([body]).size <= 64 * 1024,
    });
    if (response.ok && S.user === user) {
      const { character, office } = await response.json();
      if (S.user !== user) return false;
      acceptCharacter(character);
      acceptOffice(office, { useSavedBalance: p.savedAt === S.p.savedAt });
      return true;
    }
  } catch { /* keep the local copy for the next sync */ }
  return false;
}
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function resetProgress() {
  const officeSpent = S.p.officeSpent || 0;
  S.p = blank();
  S.p.res = { ...settings().resources.start };
  S.p.officeSpent = officeSpent;
  save();
}

// ---------- localisation of content fields ----------
export function L(v) {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  return v[S.lang] || v.en || Object.values(v)[0] || '';
}
export function missingLang(v) { return v && typeof v === 'object' && S.lang !== 'en' && !v[S.lang]; }

// ---------- journey structure ----------
export const J = () => S.data.journey;
export const settings = () => S.data.settings;
export function topics() { return J().topics || []; }
export function visible(m) { return S.preview || m.status !== 'draft'; }
export function missionsOf(topicId) { return (J().missions || []).filter(m => m.topic === topicId && visible(m)); }
export function allMissions() { return topics().flatMap(tp => missionsOf(tp.id)); }
export function mission(id) { return (J().missions || []).find(m => m.id === id); }
export function topic(id) { return topics().find(t => t.id === id); }
export function topicIndex(id) { return topics().findIndex(t => t.id === id); }
export function sim(id) { return S.data.simulations[id]; }
export function simOf(t) { const s = t.simulation && sim(t.simulation); return s && (S.preview || s.status !== 'draft') ? s : null; }
export function lesson(slug) { return S.data.lessons[slug]; }
export function resource(id) { return (S.data.resources || []).find(r => r.id === id); }
export function xpFor(m) { return m.xp || settings().xp[m.type] || 25; }
export function minutesOf(m) {
  if (m.minutes) return m.minutes;
  const l = m.source && lesson(m.source);
  return l ? Math.max(1, Math.round(l.durationSec / 60)) : 3;
}

export const done = id => !!S.p.completed[id];
export const simPassed = id => !!S.p.sims[id]?.passed;
export function mandatory(topicId) { return missionsOf(topicId).filter(m => !m.optional); }
export function mandatoryDone(t) { return mandatory(t.id).every(m => done(m.id)); }

// ---------- depths ----------
export function depths() {
  const list = J().depths && J().depths.length ? J().depths : [{ depth: 1, cap: 100, multiplier: 1, title: { en: 'Journey' } }];
  return [...list].sort((a, b) => a.depth - b.depth);
}
export function depthInfo(d) { return depths().find(x => x.depth === d) || depths()[depths().length - 1]; }
export const depthOf = t => t?.depth || 1;
export function topicsAt(d) { return topics().filter(t => depthOf(t) === d); }
export function depthUnlocked(d) {
  const first = depths()[0].depth;
  if (d <= first || (S.p.depthOverride || 0) >= d) return true;
  const prev = depths().filter(x => x.depth < d).pop();
  if (!prev || !depthUnlocked(prev.depth)) return false;
  const gates = topicsAt(prev.depth).map(simOf).filter(Boolean);
  if (gates.length) return gates.some(s => simPassed(s.id));
  const ms = topicsAt(prev.depth).flatMap(tp => mandatory(tp.id));
  return ms.length === 0 || ms.filter(m => done(m.id)).length >= Math.ceil(ms.length * 0.6);
}
export function maxDepth() { let m = depths()[0].depth; for (const d of depths()) if (depthUnlocked(d.depth)) m = d.depth; return m; }
export function gateSims(d) { return topicsAt(d).map(simOf).filter(Boolean); }
export function topicUnlocked(t) { return depthUnlocked(depthOf(t)); }
export function topicCleared(t) { const s = simOf(t); return mandatoryDone(t) && (!s || simPassed(s.id)); }

// ---------- resources ----------
export function res() { return S.p.res; }
export function cap() { return depthInfo(maxDepth()).cap ?? 100; }
export function resColor(r) { return settings().resources?.colors?.[r] || '#78FAAE'; }
/** Resource points a mission gives (base × depth multiplier). */
export function gainsFor(m) {
  const mult = depthInfo(depthOf(topic(m.topic))).multiplier || 1;
  const out = {};
  for (const r of RES) { const v = Math.round((m.gives?.[r] || 0) * mult); if (v) out[r] = v; }
  return out;
}
function applyGains(gains, limit = cap()) {
  const out = {};
  for (const [r, g] of Object.entries(gains)) {
    const before = S.p.res[r];
    const ceiling = Math.max(limit, before);
    const base = Math.max(0, Math.min(ceiling, before + g));
    const bonus = officeGain(r, base - before, ceiling - base);
    const after = base + bonus;
    S.p.res[r] = after;
    out[r] = { gain: g + bonus, applied: after - before, capped: after - before < g, after };
  }
  return out;
}

// ---------- missions ----------
export function prereqs(m) { return Array.isArray(m.prereqs) ? m.prereqs.map(mission).filter(Boolean) : []; }

export function missionState(m) {
  if (done(m.id)) return 'completed';
  const t = topic(m.topic);
  if (!t || !topicUnlocked(t)) return 'locked';
  if (!prereqs(m).every(p => done(p.id))) return 'locked';
  const nxt = nextStep();
  if (nxt && nxt.kind === 'mission' && nxt.m.id === m.id) return 'current';
  return 'available';
}

// ---------- simulations ----------
/**
 * Simulations are always open. Resource levels in `requires` are only recommendations (soft).
 * After a failed attempt the simulation locks until the learner has regained the resources
 * they had before the failure (hard) - by taking new lessons or retaking completed ones.
 */
export function simRequirements(s) {
  const rec = S.p.sims[s.id];
  if (rec?.recover && !rec.passed) {
    return RES.map(r => ({ kind: 'res', r, need: rec.recover[r], have: S.p.res[r], ok: S.p.res[r] >= rec.recover[r], hard: true }));
  }
  return RES.filter(r => s.requires?.[r]).map(r => ({ kind: 'res', r, need: s.requires[r], have: S.p.res[r], ok: S.p.res[r] >= s.requires[r], soft: true }));
}
export function simReady(s) { return simRequirements(s).every(x => !x.hard || x.ok); }
export const recovering = s => !!(S.p.sims[s.id]?.recover && !S.p.sims[s.id]?.passed);
export function simState(t) {
  const s = simOf(t);
  if (!s) return null;
  if (simPassed(s.id)) return 'completed';
  if (!topicUnlocked(t) || !simReady(s)) return 'locked';  // depth closed, or recovering after a failure
  const nxt = nextStep();
  return nxt && nxt.kind === 'sim' && nxt.s.id === s.id ? 'current' : 'available';
}

export function canRetake(m) { return done(m.id) && (S.p.retakes?.[m.id] !== today()) && topicUnlocked(topic(m.topic)); }
export function retakeGains(m) {
  const f = settings().resources?.retakeFactor ?? 0.5; const out = {};
  for (const [r, v] of Object.entries(gainsFor(m))) out[r] = Math.max(1, Math.round(v * f));
  return out;
}
/** Best available missions to raise one resource (new ones first; retakes if allowed). */
export function boosters(r, n = 3, { retakes = false } = {}) {
  const fresh = allMissions().filter(m => !done(m.id) && topicUnlocked(topic(m.topic)) && prereqs(m).every(p => done(p.id)) && (m.gives?.[r] || 0) > 0)
    .sort((a, b) => (gainsFor(b)[r] || 0) - (gainsFor(a)[r] || 0));
  const again = retakes ? allMissions().filter(m => canRetake(m) && (m.gives?.[r] || 0) > 0).sort((a, b) => (retakeGains(b)[r] || 0) - (retakeGains(a)[r] || 0)) : [];
  return [...fresh, ...again].slice(0, n);
}

/** The next goal: the first unpassed simulation in an unlocked depth. */
export function targetSim() {
  for (const t of topics()) { const s = simOf(t); if (s && topicUnlocked(t) && !simPassed(s.id)) return { s, t }; }
  return null;
}

/** The one thing the learner should do next, aimed at the next simulation's weakest requirement. */
let _next = null, _nextKey = '';
export function nextStep() {
  const key = JSON.stringify([Object.keys(S.p.completed).length, S.p.res, Object.entries(S.p.sims).map(([k, v]) => [k, !!v.passed, !!v.recover]), S.p.retakes || {}, S.p.depthOverride || 0]);
  if (key === _nextKey) return _next;
  _nextKey = key; _next = computeNext(); return _next;
}
function computeNext() {
  const open = m => !done(m.id) && topicUnlocked(topic(m.topic)) && prereqs(m).every(p => done(p.id));
  const tgt = targetSim();
  if (tgt) {
    const reqs = simRequirements(tgt.s);
    const deficits = reqs.filter(x => !x.ok).sort((a, b) => (b.need - b.have) - (a.need - a.have));
    if (recovering(tgt.s)) {
      for (const d of deficits) {
        const m = boosters(d.r, 1, { retakes: true })[0];
        if (m) return { kind: 'mission', m, t: topic(m.topic), reason: { kind: 'recover', r: d.r }, retake: done(m.id) };
      }
      if (!deficits.length) return { kind: 'sim', s: tgt.s, t: tgt.t };
    } else {
      // first attempt is always open; suggest a lesson first while below the recommended level
      for (const d of deficits) {
        const m = boosters(d.r, 1)[0];
        if (m) return { kind: 'mission', m, t: topic(m.topic), reason: { kind: 'res', r: d.r } };
      }
      return { kind: 'sim', s: tgt.s, t: tgt.t };
    }
  }
  const m = allMissions().filter(open).sort((a, b) => (a.optional ? 1 : 0) - (b.optional ? 1 : 0))[0];
  return m ? { kind: 'mission', m, t: topic(m.topic) } : null;
}

/** Plain-language reasons why something is locked: [{key, vars}] for t(). */
export function lockReasons(target) {
  const reasons = [];
  const t = target.topic && typeof target.topic === 'string' ? topic(target.topic) : target.t;
  const d = depthOf(t);
  if (!depthUnlocked(d)) {
    const prev = depths().filter(x => x.depth < d).pop();
    const gates = prev ? gateSims(prev.depth) : [];
    reasons.push(gates.length
      ? { key: 'lockDepthSim', vars: { depth: d, title: L(depthInfo(d).title), sim: gates.map(s => L(s.title)).join(' / ') } }
      : { key: 'lockDepth', vars: { depth: d, title: L(depthInfo(d).title) } });
  }
  if (typeof target.topic === 'string') {
    for (const p of prereqs(target)) if (!done(p.id)) reasons.push({ key: 'lockMission', vars: { title: L(p.title) } });
  } else {
    const s = simOf(t);
    for (const x of s ? simRequirements(s) : []) {
      if (x.ok || !x.hard) continue;
      reasons.push({ key: 'needRecover', vars: { r: x.r, need: x.need, have: x.have } });
    }
  }
  return reasons;
}

export function journeyStats() {
  let total = 0, got = 0, minutes = 0, missions = 0;
  for (const t of topics()) {
    for (const m of mandatory(t.id)) { total++; if (done(m.id)) got++; }
    if (simOf(t)) { total++; if (simPassed(t.simulation)) got++; }
    for (const m of missionsOf(t.id)) if (done(m.id)) { missions++; minutes += minutesOf(m); }
  }
  for (const s of Object.values(S.p.sims)) if (s.passed) minutes += s.minutes || 8;
  return { pct: total ? Math.round(100 * got / total) : 0, got, total, minutes, missions };
}
export function topicProgress(t) {
  const all = missionsOf(t.id);
  const s = simOf(t);
  const total = all.length + (s ? 1 : 0);
  const got = all.filter(m => done(m.id)).length + (s && simPassed(s.id) ? 1 : 0);
  return { got, total, pct: total ? Math.round(100 * got / total) : 0, mastered: total > 0 && got === total };
}

// ---------- levels ----------
export function xpForLevel(n) { const { a, b } = settings().levels; return Math.round(a * (n - 1) ** 2 + b * (n - 1)); }
export function levelOf(xp = S.p.xp) {
  const max = settings().levels.max || 20;
  let n = 1;
  while (n < max && xp >= xpForLevel(n + 1)) n++;
  return n;
}
export function levelProgress(xp = S.p.xp) {
  const n = levelOf(xp); const max = settings().levels.max || 20;
  if (n >= max) return { n, pct: 100, into: 0, need: 0 };
  const a = xpForLevel(n), b = xpForLevel(n + 1);
  return { n, pct: Math.round(100 * (xp - a) / (b - a)), into: xp - a, need: b - xp };
}
export function rankOf(level = levelOf()) {
  let r = settings().levels.ranks[0];
  for (const x of settings().levels.ranks) if (level >= x.level) r = x;
  return L(r.title);
}
export function nextRank(level = levelOf()) { return settings().levels.ranks.find(x => x.level > level); }

// ---------- personalisation ----------
export function recommended(m) {
  if (!m.optional || !m.tags) return false;
  const pr = S.p.profile;
  return m.tags.some(tag => {
    const [k, v] = tag.split(':');
    if (k === 'format') return pr.format === v;
    if (k === 'exp') return (v === 'first-time' && pr.experience === 'first') || (v === 'experienced' && pr.experience === 'experienced');
    if (k === 'priority') return (pr.priorities || []).includes(v) || pr.skills?.[v] === 'beginner';
    return false;
  });
}
export function focusTopic(t) { return (S.p.profile.priorities || []).includes(t.id) || S.p.profile.skills?.[t.id] === 'beginner'; }

// ---------- activity + achievements ----------
function weekKey(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return `${t.getUTCFullYear()}-W${Math.ceil(((t - y) / 864e5 + 1) / 7)}`;
}
export function touchActivity() {
  const today = new Date().toISOString().slice(0, 10);
  if (!S.p.activeDays.includes(today)) S.p.activeDays.push(today);
}
export function weekActivity() {
  const now = new Date(); const monday = new Date(now); monday.setHours(0, 0, 0, 0);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const out = [0, 0, 0, 0, 0, 0, 0];
  for (const [id, c] of Object.entries(S.p.completed)) {
    const d = new Date(c.at); if (d < monday) continue;
    const m = mission(id); out[(d.getDay() + 6) % 7] += m ? minutesOf(m) : 3;
  }
  for (const s of Object.values(S.p.sims)) {
    if (!s.at) continue; const d = new Date(s.at); if (d < monday) continue;
    out[(d.getDay() + 6) % 7] += s.minutes || 8;
  }
  return out;
}

export function metric(name) {
  if (name.startsWith('type:')) {
    const type = name.slice(5);
    return Object.keys(S.p.completed).filter(id => mission(id)?.type === type).length;
  }
  if (name.startsWith('res:')) return S.p.res[name.slice(4)] || 0;
  switch (name) {
    case 'missions': return Object.keys(S.p.completed).length;
    case 'perfectQuizzes': return Object.values(S.p.completed).filter(c => c.score === 1).length;
    case 'simsPassed': return Object.values(S.p.sims).filter(s => s.passed).length;
    case 'topicsMastered': return topics().filter(t => topicProgress(t).mastered).length;
    case 'journeyPct': return journeyStats().pct;
    case 'mentorQuestions': return S.p.mentorQuestions;
    case 'activeWeeks': return new Set(S.p.activeDays.map(d => weekKey(new Date(d)))).size;
    case 'level': return levelOf();
    case 'depth': return maxDepth();
    case 'streak': return S.p.streak?.best || 0;
    case 'quick': return Object.values(S.p.completed).filter(c => c.quick).length;
    case 'encounters': return S.p.encounterCount || 0;
    case 'tasksDone': return S.p.tasksDone || 0;
    default: return 0;
  }
}
export function checkAchievements() {
  const fresh = [];
  for (const a of settings().achievements) {
    if (a.id === 'weekly-rhythm' && !S.p.settings.streaks) continue;
    if (!S.p.achievements[a.id] && metric(a.metric) >= a.gte) {
      S.p.achievements[a.id] = Date.now();
      fresh.push(a);
    }
  }
  return fresh;
}

export function track(type, extra = {}) {
  fetch('/api/events', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ type, anon: S.p.anon, journey: J().id, ...extra }),
  }).catch(() => {});
}

/** Small rewards from the common space, pop quizzes and tasks. res values may be negative. */
export function grantReward({ xp = 0, res: r = {} } = {}, { kind = 'event', learning = false } = {}) {
  const before = snapshot();
  const delta = {};
  for (const [k, v] of Object.entries(r)) {
    if (!v || !RES.includes(k)) continue;
    if (v > 0) Object.assign(delta, applyGains({ [k]: v }));
    else { const b = S.p.res[k]; const after = Math.max(0, b + v); S.p.res[k] = after; delta[k] = { gain: v, applied: after - b, capped: false, after }; }
  }
  return award(xp, before, delta, { kind, learning });
}
export function notify(text) { S.p.notifications.unshift({ text, at: Date.now(), read: false }); S.p.notifications = S.p.notifications.slice(0, 30); }

/** Award XP and work out everything that changed. Returns a reward summary for the UI. */
function bumpStreak() {
  const st = S.p.streak || (S.p.streak = { count: 0, last: null, best: 0 });
  const d = today(); if (st.last === d) return null;
  const y = new Date(); y.setDate(y.getDate() - 1);
  st.count = st.last === today(y) ? st.count + 1 : 1;
  st.last = d; st.best = Math.max(st.best || 0, st.count);
  const cfg = settings().streaks || {};
  const ms = (cfg.milestones || []).find(x => x.days === st.count);
  return { count: st.count, daily: cfg.dailyBonusXp || 0, milestone: ms || null };
}
/** Streak shown today: 0 if the last active day is older than yesterday. */
export function streakNow() {
  const st = S.p.streak || {}; if (!st.last) return 0;
  const y = new Date(); y.setDate(y.getDate() - 1);
  return st.last === today() || st.last === today(y) ? st.count : 0;
}
function award(xp, before, resDelta = {}, extra = {}) {
  const levelBefore = levelOf();
  let streak = null;
  if (extra.learning !== false && (xp > 0 || extra.learning === true)) {
    streak = bumpStreak();
    if (streak) {
      xp += streak.daily;
      if (streak.milestone) {
        xp += streak.milestone.xp || 0;
        const d = applyGains(streak.milestone.res || {});
        for (const [r, v] of Object.entries(d)) resDelta[r] = resDelta[r] ? { ...resDelta[r], applied: resDelta[r].applied + v.applied, after: v.after } : v;
        notify({ en: `${streak.count}-day streak! +${streak.milestone.xp} XP`, cs: `Série ${streak.count} dní! +${streak.milestone.xp} XP` });
      }
    }
  }
  S.p.xp += xp;
  if (xp) { S.p.xpLog = [...(S.p.xpLog || []), { at: Date.now(), xp, kind: extra.kind || 'mission' }].slice(-400); }
  touchActivity();
  const levelAfter = levelOf();
  const newlyUnlocked = topics().filter(t => !before.topics.has(t.id) && topicUnlocked(t));
  const newDepth = maxDepth() > before.depth ? depthInfo(maxDepth()) : null;
  const achievements = checkAchievements();
  achievements.forEach(a => notify({ en: `Achievement unlocked: ${a.title.en}`, cs: `Odznak získán: ${a.title.cs || a.title.en}` }));
  if (newDepth) notify({ en: `Depth ${newDepth.depth} unlocked: ${newDepth.title.en}`, cs: `Hloubka ${newDepth.depth} odemčena: ${newDepth.title.cs || newDepth.title.en}` });
  save();
  _nextKey = '';
  return { xp, levelBefore, levelAfter, achievements, newlyUnlocked, newDepth, res: resDelta, next: nextStep(), streak, ...extra };
}
const snapshot = () => ({ topics: new Set(topics().filter(topicUnlocked).map(t => t.id)), depth: maxDepth() });

export function completeMission(m, extra = {}) {
  const already = done(m.id);
  const before = snapshot();
  let xp = 0, delta = {};
  let quick = false;
  if (!already) {
    xp = xpFor(m);
    if (m.type === 'quiz' && extra.score === 1) xp += settings().xp.quizPerfectBonus || 0;
    const sp = settings().speed || {};
    const est = minutesOf(m) * 60, el = extra.elapsedSec;
    if (el != null && !(sp.excludeTypes || []).includes(m.type) && el <= est && el >= est * (sp.minFraction ?? 0.25)) {
      quick = Math.round(xp * (sp.bonusPct ?? 0.2)); xp += quick; extra = { ...extra, quick: true };
    }
    delta = applyGains(gainsFor(m));
    S.p.completed[m.id] = { at: Date.now(), xp, res: Object.fromEntries(Object.entries(delta).map(([r, d]) => [r, d.applied])), ...extra };
    track('mission_complete', { mission: m.id, topic: m.topic, xp, score: extra.score, minutes: minutesOf(m) });
  } else if (extra.retake && canRetake(m)) {
    delta = applyGains(retakeGains(m));
    (S.p.retakes ||= {})[m.id] = today();
    const { retake, elapsedSec, ...rest } = extra; void retake; void elapsedSec;
    Object.assign(S.p.completed[m.id], rest);
    track('mission_retake', { mission: m.id, topic: m.topic });
    return award(0, before, delta, { retake: true, learning: true });
  } else {
    Object.assign(S.p.completed[m.id], extra);
  }
  return award(xp, before, delta, { quickBonus: quick });
}

/** result: { passed, start: {res}, meters: {res}, ... } from the simulation. */
export function completeSim(s, result) {
  const before = snapshot();
  const rec = S.p.sims[s.id] || { attempts: 0, passed: false };
  rec.attempts++;
  rec.at = Date.now();
  rec.minutes = s.minutes;
  rec.last = result;
  let xp = 0, delta = {}, penalty = false;
  const firstPass = result.passed && !rec.passed;
  if (result.passed) {
    if (firstPass) { xp = settings().xp.simulation || 200; rec.passed = true; }
    delete rec.recover;
    S.p.sims[s.id] = rec; // depth may unlock now -> higher cap applies to the outcome
    const limit = depthInfo(maxDepth()).cap ?? 100;
    for (const r of RES) {
      const b = S.p.res[r];
      const spent = r === 'budget' ? Math.max(0, (S.p.officeSpent || 0) - (result.officeSpent ?? S.p.officeSpent ?? 0)) : 0;
      const target = result.meters[r] - spent;
      const ceiling = Math.max(limit, b);
      const base = Math.max(0, Math.min(ceiling, target));
      const gain = result.meters[r] - result.start[r];
      const bonus = officeGain(r, Math.min(gain, base - b), ceiling - base);
      const after = base + bonus;
      S.p.res[r] = after;
      delta[r] = { gain: gain + bonus, applied: after - b, capped: base < target, after };
    }
  } else {
    if (rec.attempts === 1) xp = 20; // effort XP for a first try
    penalty = true;
    const pen = settings().resources?.simFailPenalty ?? 0.1;
    rec.recover = { ...S.p.res };  // regain these levels to retry
    for (const r of RES) {
      const b = S.p.res[r];
      const after = Math.max(0, Math.min(b - 1, Math.round(b * (1 - pen))));
      S.p.res[r] = after; delta[r] = { gain: after - b, applied: after - b, capped: false, after };
    }
  }
  S.p.sims[s.id] = rec;
  delete S.p.simRun[s.id];
  track('simulation_complete', { sim: s.id, topic: s.topic, passed: result.passed, xp });
  return award(xp, before, delta, { penalty });
}

/** Level / depth assignments made by an admin. Applied once each. */
export function applyGrants(grants = []) {
  let changed = false;
  S.p.appliedGrants ||= {};
  for (const g of grants) {
    if (S.p.appliedGrants[g.id]) continue;
    S.p.appliedGrants[g.id] = Date.now();
    if (g.level) S.p.xp = xpForLevel(g.level);
    if (g.depth) S.p.depthOverride = g.depth;
    notify({ en: `HR set your level${g.level ? ` to ${g.level}` : ''}${g.depth ? ` and opened depth ${g.depth}` : ''}.`, cs: `HR ti nastavilo úroveň${g.level ? ` ${g.level}` : ''}${g.depth ? ` a otevřelo hloubku ${g.depth}` : ''}.` });
    changed = true;
  }
  if (changed) { _nextKey = ''; checkAchievements(); save(); }
  return changed;
}
