import { C } from './theme.js';
import { acceptCharacter } from './character.js';
import { acceptOffice, officeGain } from './office.js';

// Learner progress + journey rules. Progress is cached per browser and synced to the server.
//
// Journey model
// - Topics sit at a depth and unlock by learner level. Completing all missions in a topic earns 100 XP.
// - Reputation, Budget and Productivity carry across the journey. Each learner level adds 50 to each cap.
// - Simulations start with the learner's resources. Passing keeps the result within the caps.
//   Failing costs a share of each resource, which the learner must earn back before retrying.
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
export const RES_ICON = { reputation: 'heart', budget: 'wallet', productivity: 'chart' };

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
export function sim(id) { return S.data.simulations[id]; }
export function simOf(t) { const s = t.simulation && sim(t.simulation); return s && (S.preview || s.status !== 'draft') ? s : null; }
/** A lesson in the current language: the Czech version (title, slides, narration) when the
 *  Slack files include it, otherwise the English one. `lang` says which one you got. */
export function lesson(slug) {
  const les = S.data.lessons?.[slug];
  if (!les) return les;
  if (S.lang === 'cs' && les.cs && S.p?.settings?.lessonAudio !== 'en') return { ...les, ...les.cs, lang: 'cs', en: les };
  return { ...les, lang: les.lang || 'en' };
}
export function resource(id) { return (S.data.resources || []).find(r => r.id === id); }
export const XP_PER_LEVEL = 100;
export const CAP_PER_LEVEL = 50;
/** Each full module's lessons sum cleanly to 100 XP (= 1 full level). */
export function xpFor(m) {
  if (!m) return 0;
  const ms = missionsOf(m.topic);
  const n = ms.length;
  if (!n) return m.xp || settings().xp[m.type] || 25;
  const idx = Math.max(0, ms.findIndex(x => x.id === m.id));
  return Math.floor(XP_PER_LEVEL / n) + (idx < (XP_PER_LEVEL % n) ? 1 : 0);
}
export function minutesOf(m) {
  if (m.minutes) return m.minutes;
  const l = m.source && lesson(m.source);
  return l ? Math.max(1, Math.round(l.durationSec / 60)) : 3;
}

export const done = id => !!S.p.completed[id];
export const simPassed = id => !!S.p.sims[id]?.passed;
export function mandatory(topicId) { return missionsOf(topicId).filter(m => !m.optional); }
export function mandatoryDone(t) { return mandatory(t.id).every(m => done(m.id)); }

// ---------- depths & module levels ----------
export function depths() {
  const list = J().depths && J().depths.length ? J().depths : [{ depth: 1, cap: 100, multiplier: 1, title: { en: 'Journey' } }];
  return [...list].sort((a, b) => a.depth - b.depth);
}
export function depthInfo(d) { return depths().find(x => x.depth === d) || depths()[depths().length - 1]; }
export const depthOf = t => t?.depth || 1;
export function topicsAt(d) { return topics().filter(t => depthOf(t) === d); }
/** Modules unlock one per level: Module 1 = Level 1, Module 2 = Level 2, etc. */
export function requiredLevel(t) {
  if (!t) return 1;
  if (typeof t.requiredLevel === 'number') return t.requiredLevel;
  const idx = topics().findIndex(x => x.id === t.id);
  return idx >= 0 ? idx + 1 : 1;
}
export function topicUnlocked(t) {
  if (!t) return false;
  return levelOf() >= requiredLevel(t) || (S.p.depthOverride || 0) >= depthOf(t);
}
export function depthUnlocked(d) {
  const first = depths()[0].depth;
  if (d <= first || (S.p.depthOverride || 0) >= d) return true;
  return topicsAt(d).some(topicUnlocked);
}
export function maxDepth() { let m = depths()[0].depth; for (const d of depths()) if (depthUnlocked(d.depth)) m = d.depth; return m; }
// ---------- fast track: a top grade in a chapter's simulation opens the next chapter early ----------
export function fastTrackGrades() { return settings().fastTrack?.grades || ['S', 'A']; }
/** The chapter this simulation can open early (null if it is already open or there is none). */
export function fastTrackTarget(s) {
  if (!s || settings().fastTrack?.enabled === false) return null;
  const tp = topics().find(x => x.simulation === s.id) || topic(s.topic);
  const next = depths().find(x => x.depth === depthOf(tp) + 1);
  return next && !depthUnlocked(next.depth) ? next : null;
}
/** Lessons of chapters the player fast-tracked past: still open, but suggested after the new chapter. */
function skippedChapter(m) {
  const ft = Object.keys(S.p.fastTrack || {}).map(Number); if (!ft.length) return false;
  return depthOf(topic(m.topic)) < Math.max(...ft);
}
export function gateSims(d) { return topicsAt(d).map(simOf).filter(Boolean); }

// ---------- resources ----------
export function res() { return S.p.res; }
/** Resource cap scales strictly with full levels: +50 cap per level. */
export function cap(lvl = levelOf()) { return Math.max(1, lvl) * CAP_PER_LEVEL; }
/** Tertiary brand colours (information graphics) – adapted to the light / dark theme. */
/** Text-safe variant of the resource colour (contrast on the current background). */
export function resText(r) { return C[{ reputation: 'repText', budget: 'budText', productivity: 'proText' }[r]] || 'inherit'; }
export function resColor(r) { return C[{ reputation: 'rep', budget: 'bud', productivity: 'pro' }[r]] || settings().resources?.colors?.[r] || '#31694B'; }
/** Combined multiplier: grows with module level and progress within the module. */
export function gainMultiplier(m) {
  const tp = topic(m.topic);
  const reqLvl = requiredLevel(tp);
  const ms = missionsOf(m.topic);
  const mIdx = Math.max(0, ms.findIndex(x => x.id === m.id));
  return 1 + (reqLvl - 1) * 0.45 + mIdx * 0.1;
}
/** Resource points a mission gives (base × progressive depth/module multiplier). */
export function gainsFor(m) {
  const mult = gainMultiplier(m);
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
    out[r] = { gain: g + bonus, applied: after - before, capped: base - before < g, before, after };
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
 * The first attempt is always open: the resource levels in `requires` are a recommendation (soft).
 * Every further attempt needs enough resources (hard):
 * - after a failure: what the learner had before failing, and at least the recommended levels;
 * - replaying a passed simulation: the recommended levels.
 * Resources come back by taking new lessons or retaking completed ones.
 */
export function simRequirements(s) {
  const rec = S.p.sims[s.id];
  const want = r => s.requires?.[r] || 0;
  if (rec?.recover && !rec.passed) {
    return RES.map(r => { const need = Math.max(rec.recover[r] || 0, want(r)); return { kind: 'res', r, need, have: S.p.res[r], ok: S.p.res[r] >= need, hard: true }; })
      .filter(x => x.need > 0);
  }
  const hard = !!rec?.attempts;
  return RES.filter(r => want(r)).map(r => ({ kind: 'res', r, need: want(r), have: S.p.res[r], ok: S.p.res[r] >= want(r), hard, soft: !hard }));
}
/** Can the learner start this simulation right now? (depth open and, for a retry, enough resources) */
export function canPlaySim(s) { return !!s && topicUnlocked(topic(s.topic)) && simReady(s); }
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

/** Completed lessons can always be retaken for half the first-completion resources (0 XP). */
export function canRetake(m) { return done(m.id) && topicUnlocked(topic(m.topic)); }
export function retakeGains(m) {
  const f = settings().resources?.retakeFactor ?? 0.5; const out = {};
  for (const [r, v] of Object.entries(gainsFor(m))) out[r] = Math.max(1, Math.round(v * f));
  return out;
}
/** Best available missions to raise one resource (new ones first; retakes if allowed). */
export function boosters(r, n = 3, { retakes = false } = {}) {
  const fresh = allMissions().filter(m => !done(m.id) && topicUnlocked(topic(m.topic)) && prereqs(m).every(p => done(p.id)) && (m.gives?.[r] || 0) > 0)
    // short lessons first: gain per minute (a 30-min real-life task should not be the very next step after a 4-min article)
    .sort((a, b) => (gainsFor(b)[r] || 0) / minutesOf(b) ** 0.75 - (gainsFor(a)[r] || 0) / minutesOf(a) ** 0.75);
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
  const m = allMissions().filter(open).sort((a, b) => (skippedChapter(a) - skippedChapter(b)) || ((a.optional ? 1 : 0) - (b.optional ? 1 : 0)))[0];
  return m ? { kind: 'mission', m, t: topic(m.topic) } : null;
}

/** Plain-language reasons why something is locked: [{key, vars}] for t(). */
export function lockReasons(target) {
  const reasons = [];
  const t = target.topic && typeof target.topic === 'string' ? topic(target.topic) : target.t;
  if (t && !topicUnlocked(t)) {
    reasons.push({ key: 'lockLevel', vars: { level: requiredLevel(t), title: L(t.title) } });
    const gate = gateSims(depthOf(t) - 1).find(x => !(S.p.sims[x.id]?.bestGrade && fastTrackGrades().includes(S.p.sims[x.id].bestGrade)));
    if (gate && !depthUnlocked(depthOf(t))) reasons.push({ key: 'lockFastTrack', vars: { sim: L(gate.title), n: depthOf(t) } });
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

// ---------- levels (100 XP = 1 full module = 1 level) ----------
export function xpForLevel(n) { return Math.max(0, (n - 1) * XP_PER_LEVEL); }
export function levelOf(xp = S.p?.xp || 0) {
  const max = Math.max(settings().levels?.max || 20, topics().length + 1);
  return Math.min(max, Math.floor(Math.max(0, xp) / XP_PER_LEVEL) + 1);
}
export function levelProgress(xp = S.p?.xp || 0) {
  const n = levelOf(xp); const max = Math.max(settings().levels?.max || 20, topics().length + 1);
  if (n >= max) return { n, pct: 100, into: XP_PER_LEVEL, need: 0, span: XP_PER_LEVEL };
  const a = xpForLevel(n), b = xpForLevel(n + 1);
  return { n, pct: Math.round(100 * (xp - a) / (b - a)), into: xp - a, need: b - xp, span: b - a };
}
export function rankOf(level = levelOf()) {
  let r = settings().levels.ranks[0];
  for (const x of settings().levels.ranks) if (level >= x.level) r = x;
  return L(r.title);
}
export function nextRank(level = levelOf()) { return settings().levels.ranks.find(x => x.level > level); }

// ---------- personalisation ----------
/** Modules linked to the competencies the self-assessment marked as potentials for development. */
export function potentialTopics() {
  const sa = S.data.selfAssessment, mine = S.p.selfAssessment?.scores;
  if (!sa || !mine) return [];
  return [...new Set(sa.competencies.filter(c => mine[c.id] != null && mine[c.id] < sa.potentialBelow).flatMap(c => c.topics || []))];
}
export function recommended(m) {
  if (!m.optional) return false;
  if (potentialTopics().includes(m.topic) && !done(m.id)) return true;
  if (!m.tags) return false;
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
    case 'bonds': return Math.max(0, ...Object.values(S.p.bonds || {}));
    case 'dailyDone': return Object.keys(S.p.dailyDone || {}).length;
    case 'simGradeS': return Object.values(S.p.sims).filter(x => x.bestGrade === 'S').length;
    default: return 0;
  }
}
export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
export const rarityOf = a => RARITIES.includes(a?.rarity) ? a.rarity : 'common';
/** Earned achievements, rarest first. */
export function earnedAchievements() {
  return settings().achievements.filter(a => S.p.achievements[a.id])
    .sort((a, b) => RARITIES.indexOf(rarityOf(b)) - RARITIES.indexOf(rarityOf(a)) || S.p.achievements[b.id] - S.p.achievements[a.id]);
}
/** The title the player chose to show under their name (an earned achievement), or null. */
export function playerTitle() {
  const id = S.p.profile?.title; if (!id || !S.p.achievements[id]) return null;
  return settings().achievements.find(a => a.id === id) || null;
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
  // every unlock gets its own pop-up bubble (ui.js listens), never mixed into lesson summaries
  fresh.forEach(a => notify({ en: `Achievement unlocked: ${a.title.en}`, cs: `Odznak získán: ${a.title.cs || a.title.en}` }, 'achievement', { rarity: rarityOf(a), icon: a.icon }));
  if (fresh.length && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('lq:achievements', { detail: fresh }));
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
    else { const b = S.p.res[k]; const after = Math.max(0, b + v); S.p.res[k] = after; delta[k] = { gain: v, applied: after - b, capped: false, before: b, after }; }
  }
  return award(xp, before, delta, { kind, learning });
}
/** kind: achievement | level | depth | streak | task | missed | hr | info – each has its own colour in the bell. */
export function notify(text, kind = 'info', extra = {}) { S.p.notifications.unshift({ text, kind, ...extra, at: Date.now(), read: false }); S.p.notifications = S.p.notifications.slice(0, 30); }

/** Award XP and work out everything that changed. Returns a reward summary for the UI. */
/** True when every day strictly between `last` and `now` is a weekend day (weekends never break a streak). */
function onlyWeekendsBetween(last, now = new Date()) {
  if (!last) return false;
  const d = new Date(last + 'T12:00:00'); const end = new Date(today(now) + 'T12:00:00');
  d.setDate(d.getDate() + 1);
  for (; d < end; d.setDate(d.getDate() + 1)) { const wd = d.getDay(); if (wd !== 0 && wd !== 6) return false; }
  return true;
}
function bumpStreak() {
  const st = S.p.streak || (S.p.streak = { count: 0, last: null, best: 0 });
  const d = today(); if (st.last === d) return null;
  st.count = onlyWeekendsBetween(st.last) ? st.count + 1 : 1;
  st.last = d; st.best = Math.max(st.best || 0, st.count);
  const cfg = settings().streaks || {};
  const ms = (cfg.milestones || []).find(x => x.days === st.count);
  return { count: st.count, daily: cfg.dailyBonusXp || 0, milestone: ms || null };
}
/** Streak shown today: kept while you learned on the last working day (weekends are free days). */
export function streakNow() {
  const st = S.p.streak || {}; if (!st.last) return 0;
  return st.last === today() || onlyWeekendsBetween(st.last) ? st.count : 0;
}
/** Is today a weekend (a free day for the streak)? */
export const weekendToday = () => [0, 6].includes(new Date().getDay());

// ---------- moments: big wins colleagues notice in the office ----------
export function pushMoment(kind, data = {}) {
  const list = (S.p.moments ||= []);
  list.push({ kind, ...data, at: Date.now() });
  S.p.moments = list.slice(-6);
}
/** The most meaningful unseen moment (newest of the best kind; older ones are dropped after two days). */
const MOMENT_RANK = ['chapter', 'sim', 'bond', 'level'];
export function pendingMoment() {
  const fresh = (S.p.moments || []).filter(m => !m.seen && Date.now() - m.at < 2 * 864e5);
  return fresh.sort((a, b) => MOMENT_RANK.indexOf(a.kind) - MOMENT_RANK.indexOf(b.kind) || b.at - a.at)[0] || null;
}
/** One visit covers everything that happened so far. */
export function seeMoment() { for (const m of S.p.moments || []) m.seen = true; save(); }

function award(xp, before, resDelta = {}, extra = {}) {
  const levelBefore = before.level ?? levelOf();
  let streak = null;
  if (extra.learning !== false && (xp > 0 || extra.learning === true)) {
    streak = bumpStreak();
    if (streak?.milestone) {
      const d = applyGains(streak.milestone.res || {});
      for (const [r, v] of Object.entries(d)) resDelta[r] = resDelta[r] ? { ...resDelta[r], applied: resDelta[r].applied + v.applied, after: v.after } : v;
      notify({ en: `${streak.count}-day streak milestone! Bonus resources earned.`, cs: `Milník série ${streak.count} dní! Získal/a jsi bonusové zdroje.` }, 'streak');
    }
  }
  S.p.xp += xp;
  if (xp) { S.p.xpLog = [...(S.p.xpLog || []), { at: Date.now(), xp, kind: extra.kind || 'mission' }].slice(-400); }
  touchActivity();
  const levelAfter = levelOf();
  const newlyUnlocked = topics().filter(t => !before.topics.has(t.id) && topicUnlocked(t));
  const newDepth = maxDepth() > before.depth ? depthInfo(maxDepth()) : null;
  if (newDepth) {
    notify(extra.fastTrack
      ? { en: `Fast track! Chapter ${newDepth.depth} is open: ${newDepth.title?.en || ''}`, cs: `Zrychlený postup! Kapitola ${newDepth.depth} je otevřená: ${newDepth.title?.cs || newDepth.title?.en || ''}` }
      : { en: `Chapter ${newDepth.depth} begins: ${newDepth.title?.en || ''}`, cs: `Začíná kapitola ${newDepth.depth}: ${newDepth.title?.cs || newDepth.title?.en || ''}` }, 'depth');
    pushMoment('chapter', { n: newDepth.depth });
    if (typeof document !== 'undefined') { const prev = depthInfo(newDepth.depth - 1); setTimeout(() => document.dispatchEvent(new CustomEvent('lq:chapter', { detail: { prev, next: newDepth, fastTrack: !!extra.fastTrack } })), 0); }
  }
  const achievements = checkAchievements();
  if (levelAfter > levelBefore) pushMoment('level', { n: levelAfter });
  if (levelAfter > levelBefore) notify({ en: `Level ${levelAfter} reached! Resource cap raised to ${cap(levelAfter)}.`, cs: `Úroveň ${levelAfter} dosažena! Limit zdrojů zvýšen na ${cap(levelAfter)}.` }, 'level');
  const capAfter = cap();
  const capGrew = capAfter > before.cap ? { before: before.cap, after: capAfter } : null;
  save();
  _nextKey = '';
  const hasChange = RES.some(r => S.p.res[r] !== before.res[r]) || !!capGrew || S.p.xp !== before.xp;
  if (hasChange && typeof document !== 'undefined') {
    const ev = { before: before.res, after: { ...S.p.res }, delta: resDelta, capBefore: before.cap, capAfter, xpBefore: before.xp, xpAfter: S.p.xp, levelBefore, levelAfter };
    S.lastResEvent = { ...ev, at: Date.now() };
    document.dispatchEvent(new CustomEvent('lq:res-change', { detail: ev }));
  }
  return { xp, levelBefore, levelAfter, achievements, newlyUnlocked, newDepth, capGrew, res: resDelta, next: nextStep(), streak, ...extra };
}
const snapshot = () => ({ topics: new Set(topics().filter(topicUnlocked).map(t => t.id)), depth: maxDepth(), cap: cap(), res: { ...S.p.res }, xp: S.p.xp, level: levelOf() });

// ---------- daily quests ----------
/** Today's three quests: always "finish a lesson", plus two that rotate by date. */
export function dailyQuests() {
  const cfg = settings().dailyQuests; if (!cfg) return [];
  const pool = cfg.pool || [];
  const first = pool.find(q => q.id === 'lesson') || pool[0];
  const rest = pool.filter(q => q !== first && q.kind !== first.kind);
  const seed = [...today()].reduce((a, c) => a + c.charCodeAt(0), 0);
  const picks = [first, rest[seed % rest.length], rest[(seed + 1) % rest.length]].filter(Boolean);
  const day = S.p.daily?.day === today() ? S.p.daily : { counts: {} };
  return picks.map(q => ({ ...q, have: Math.min(q.target, day.counts?.[q.kind] || 0), done: (day.counts?.[q.kind] || 0) >= q.target }));
}
export function bumpDaily(kind, n = 1) {
  if (!S.p) return;
  if (S.p.daily?.day !== today()) S.p.daily = { day: today(), counts: {}, rewarded: false };
  S.p.daily.counts[kind] = (S.p.daily.counts[kind] || 0) + n;
  const qs = dailyQuests();
  if (!S.p.daily.rewarded && qs.length && qs.every(q => q.done)) {
    S.p.daily.rewarded = true;
    (S.p.dailyDone ||= {})[today()] = true;
    // reward after the current action has finished its own reward
    setTimeout(() => {
      const cfg = settings().dailyQuests?.reward || {};
      const r = grantReward({ xp: cfg.xp || 0, res: cfg.res || {} }, { kind: 'daily' });
      notify({ en: 'All daily quests done! Bonus XP and resources.', cs: 'Všechny denní úkoly splněny! Bonusové XP a zdroje.' }, 'streak');
      checkAchievements(); save();
      if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('lq:daily', { detail: r }));
    }, 900);
  }
}

export function completeMission(m, extra = {}) {
  bumpDaily('lesson'); if (m.type === 'quiz') bumpDaily('quiz', 3);
  const already = done(m.id);
  const before = snapshot();
  let xp = 0, delta = {};
  if (!already) {
    xp = xpFor(m);
    const nextCap = cap(levelOf(S.p.xp + xp));
    S.p.completed[m.id] = { at: Date.now(), xp, res: {}, ...extra };
    delta = applyGains(gainsFor(m), nextCap);
    S.p.completed[m.id].res = Object.fromEntries(Object.entries(delta).map(([r, d]) => [r, d.applied]));
    track('mission_complete', { mission: m.id, topic: m.topic, xp, score: extra.score, minutes: extra.elapsedSec ? Math.round(extra.elapsedSec / 6) / 10 : minutesOf(m) });
  } else {
    // Repeat completion: 0 XP, half of first-completion resources every time
    delta = applyGains(retakeGains(m));
    const { retake, elapsedSec, ...rest } = extra; void retake; void elapsedSec;
    Object.assign(S.p.completed[m.id], rest);
    track('mission_retake', { mission: m.id, topic: m.topic });
    return award(0, before, delta, { retake: true, learning: true });
  }
  return award(xp, before, delta, {});
}

/** result: { passed, start: {res}, meters: {res}, ... } from the simulation. */
/** Simulation XP: the full amount for S, a share for A and B (config: xp.simulation, xp.simGrade). */
export function simXpFor(grade) {
  const x = settings().xp || {};
  const share = (x.simGrade || { S: 1, A: 0.8, B: 0.6 })[grade || 'B'] ?? 0;
  return Math.round((x.simulation || 200) * share);
}
/** XP still to pay for a simulation: the best grade's XP minus what was already paid (replays pay only improvements). */
function simXpDue(rec) { return rec?.passed ? Math.max(0, simXpFor(rec.bestGrade || 'B') - (rec.xpEarned || 0)) : 0; }
/** One-time fix for progress saved before simulations paid XP: pay passed simulations their XP. */
export function backfillSimXp() {
  if (!S.p || S.p.simXpBackfilled) return 0;
  let total = 0;
  for (const rec of Object.values(S.p.sims || {})) {
    const due = simXpDue(rec); if (!due) continue;
    rec.xpEarned = (rec.xpEarned || 0) + due; total += due;
  }
  S.p.simXpBackfilled = true;
  if (total) {
    S.p.xp += total;
    S.p.xpLog = [...(S.p.xpLog || []), { at: Date.now(), xp: total, kind: 'simulation' }].slice(-400);
    notify({ en: `Simulation XP added: +${total} XP for the simulations you passed.`, cs: `Připsány XP za simulace: +${total} XP za splněné simulace.` }, 'level');
    checkAchievements();
  }
  save();
  return total;
}
export function completeSim(s, result) {
  const before = snapshot();
  const rec = S.p.sims[s.id] || { attempts: 0, passed: false };
  rec.attempts++;
  rec.at = Date.now();
  rec.minutes = s.minutes;
  rec.last = result;
  if (result.grade) { rec.lastGrade = result.grade; const order = 'SABC'; if (!rec.bestGrade || order.indexOf(result.grade) < order.indexOf(rec.bestGrade)) rec.bestGrade = result.grade; }
  let xp = 0, delta = {}, penalty = false;
  let fastTrack = 0;
  if (result.passed) {
    rec.passed = true;
    delete rec.recover;
    const ft = result.grade && fastTrackGrades().includes(result.grade) ? fastTrackTarget(s) : null;
    if (ft) { S.p.depthOverride = Math.max(S.p.depthOverride || 0, ft.depth); (S.p.fastTrack ||= {})[ft.depth] = result.grade; fastTrack = ft.depth; }
    { const c = Object.values(s.characters || {})[0]; pushMoment('sim', { title: s.title, grade: result.grade || '', who: c ? { ...c } : null }); }
    S.p.sims[s.id] = rec;
    xp = simXpDue(rec);                    // first pass: the grade's XP; a better grade later: the difference
    rec.xpEarned = (rec.xpEarned || 0) + xp;
    const limit = cap();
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
      delta[r] = { gain: gain + bonus, applied: after - b, capped: base < target, before: b, after };
    }
  } else {
    penalty = true;
    const pen = settings().resources?.simFailPenalty ?? 0.1;
    rec.recover = { ...S.p.res };  // regain these levels to retry
    for (const r of RES) {
      const b = S.p.res[r];
      const after = Math.max(0, Math.min(b - 1, Math.round(b * (1 - pen))));
      S.p.res[r] = after; delta[r] = { gain: after - b, applied: after - b, capped: false, before: b, after };
    }
  }
  S.p.sims[s.id] = rec;
  delete S.p.simRun[s.id];
  bumpDaily('sim');
  track('simulation_complete', { sim: s.id, topic: s.topic, passed: result.passed, xp });
  return award(xp, before, delta, { penalty, fastTrack, sim: true });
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
    notify({ en: `HR set your level${g.level ? ` to ${g.level}` : ''}${g.depth ? ` and opened depth ${g.depth}` : ''}.`, cs: `HR ti nastavilo úroveň${g.level ? ` ${g.level}` : ''}${g.depth ? ` a otevřelo hloubku ${g.depth}` : ''}.` }, 'hr');
    changed = true;
  }
  if (changed) { _nextKey = ''; checkAchievements(); save(); }
  return changed;
}
