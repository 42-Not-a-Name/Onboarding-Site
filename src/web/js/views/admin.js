import { S } from '../state.js';
import { t } from '../i18n.js';
import { icon, TYPE_ICON } from '../icons.js';
import { esc, $, $$, modal, toast, brandMark, brandLockup } from '../ui.js';

const TYPES = ['article', 'video', 'audio', 'module', 'quiz', 'reflection', 'real', 'discovery', 'ai', 'selfcheck'];
const ICONS = ['compass', 'users', 'chat', 'heart', 'clipboard', 'target', 'coins', 'sprout', 'cpu', 'shield', 'flag', 'star'];
const A = { token: sessionStorage.getItem('lq.admin'), state: null, tab: 'overview', jid: 'new-leader', work: null, dirty: false, simId: null, simText: '' };
const slug = v => String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
const uniqueId = (base, taken) => { let id = base || 'item', n = 2; while (taken.has(id)) id = `${base}-${n++}`; return id; };
const TYPE_HELP = { article: 'typeHelp_article', video: 'typeHelp_video', audio: 'typeHelp_audio', quiz: 'typeHelp_quiz', reflection: 'typeHelp_reflection', real: 'typeHelp_real', discovery: 'typeHelp_discovery', ai: 'typeHelp_ai', module: 'typeHelp_module', selfcheck: 'typeHelp_selfcheck' };
const tr = (v, l = 'en') => (v && typeof v === 'object' ? v[l] || '' : v || '');

async function api(path, opts = {}) {
  const r = await fetch(path, { ...opts, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + A.token, ...(opts.headers || {}) } });
  if (r.status === 401) { A.token = null; sessionStorage.removeItem('lq.admin'); throw new Error('auth'); }
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export function render(app) {
  if (!A.token) return login(app);
  load(app);
}

function login(app) {
  app.innerHTML = `<div class="content"><div class="card login"><div class="row" style="margin-bottom:16px">${brandMark(44)}<div><h2 style="margin:0">${t('adminLogin')}</h2><div class="small muted">${t('adminLoginSub')}</div></div></div>
    <form id="lf" class="stack"><div class="field"><label for="u">${t('username')}</label><input id="u" class="input" autocomplete="username" value="admin"></div>
    <div class="field"><label for="p">${t('password')}</label><input id="p" type="password" class="input" autocomplete="current-password"></div>
    <div id="err" class="small red" role="alert"></div><button class="btn primary">${t('signIn')}</button></form>
    <p class="tiny muted" style="margin-top:14px">${t('adminHint')}</p><a class="small" href="#/">← ${t('backToApp')}</a></div></div>`;
  $('#p', app).focus();
  $('#lf', app).onsubmit = async e => {
    e.preventDefault();
    const r = await fetch('/api/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ user: $('#u', app).value, password: $('#p', app).value }) });
    const d = await r.json();
    if (!r.ok) { $('#err', app).textContent = d.error; return; }
    A.token = d.token; sessionStorage.setItem('lq.admin', d.token); load(app);
  };
}

async function load(app, keepWork = false) {
  try { A.state = await api('/api/admin/state'); } catch { return login(app); }
  if (!keepWork || !A.work) pickJourney(A.jid);
  draw(app);
}
function pickJourney(id) {
  const layer = A.state.journeys[id] || Object.values(A.state.journeys)[0];
  A.jid = layer ? (layer.draft || layer.published).id : id;
  A.work = structuredClone(layer.draft || layer.published);
  A.dirty = false;
}

function shell(app, inner) {
  const tabs = [['overview', 'home'], ['content', 'layers'], ['users', 'users'], ['journeys', 'route'], ['sims', 'controller'], ['xp', 'sliders'], ['analytics', 'chart']];
  app.innerHTML = `<div class="admin-shell" style="min-height:100vh">
    <header class="topbar"><div class="row">${brandLockup()}<span class="chip gold">${t('admin')}</span></div><div class="spacer"></div>
      <span class="chip ${A.state.llm ? 'mint' : ''}">${icon('bolt', 'sm')} ${A.state.llm ? t('llmOn') : t('llmOff')}</span>
      <a class="btn sm" href="#/">${icon('home', 'sm')} ${t('backToApp')}</a><button class="btn ghost sm" data-act="logout">${icon('logout', 'sm')}</button></header>
    <div class="content admin-content"><div class="tabs" role="tablist">${tabs.map(([k, ic]) => `<button data-tab="${k}" class="${A.tab === k ? 'on' : ''}" role="tab">${icon(ic, 'sm')} ${t('adm_' + k)}</button>`).join('')}</div><div id="adm">${inner}</div></div></div>`;
  $$('[data-tab]', app).forEach(b => { b.onclick = () => { if (A.dirty && A.tab === 'content' && !confirm(t('unsavedLeave'))) return; A.tab = b.dataset.tab; draw(app); }; });
  $('[data-act="logout"]', app).onclick = () => { sessionStorage.removeItem('lq.admin'); A.token = null; login(app); };
}

function draw(app) {
  const views = { overview, users, content, journeys, sims, xp, analytics };
  views[A.tab](app);
}

// ---------------------------------------------------------------- overview
async function overview(app) {
  shell(app, `<div class="empty">${t('loading')}</div>`);
  let us = { users: [] }; try { us = await api('/api/admin/users'); } catch { /* offline */ }
  const j = A.work; const layer = A.state.journeys[A.jid];
  const drafts = Object.values(A.state.journeys).filter(v => v.draft).length + Object.values(A.state.simulations).filter(v => v.draft).length;
  const miss = missingCs(j);
  const noSource = j.missions.filter(m => ['article', 'video', 'audio'].includes(m.type) && !m.source && !m.body).length;
  const empty = j.topics.filter(tp => !j.missions.some(m => m.topic === tp.id)).length;
  const dg = A.state.digest || {};
  const kpi = (n, label, ic) => `<div class="card adm-kpi"><span class="adm-kpi-ico">${icon(ic)}</span><div><b>${n}</b><span class="small muted">${label}</span></div></div>`;
  const action = (act, ic, label, sub) => `<button class="demo-btn" data-qa="${act}">${icon(ic)}<span><b>${label}</b><span class="tiny muted">${sub}</span></span></button>`;
  const health = (ok, text, act, btn) => `<div class="adm-health ${ok ? 'ok' : 'warn'}">${icon(ok ? 'check' : 'info', 'sm')}<span class="small" style="flex:1">${text}</span>${!ok && act ? `<button class="btn sm" data-qa="${act}">${btn}</button>` : ''}</div>`;
  $('#adm', app).innerHTML = `
    <div class="row wrap" style="justify-content:space-between;margin-bottom:16px"><div><h2 style="margin:0">${t('admWelcome')}</h2><p class="small muted" style="margin:4px 0 0">${t('admWelcomeSub')}</p></div>
      <button class="btn primary" data-qa="add">${icon('plus', 'sm')} ${t('addNew')}</button></div>
    <div class="adm-kpis">${kpi(us.users.length, t('kpiLearners'), 'users')}${kpi(j.topics.length, t('modulesLower'), 'layers')}${kpi(j.missions.length, t('missionsLower'), 'book')}${kpi(Object.keys(A.state.simulations).length, t('adm_sims'), 'controller')}${kpi(dg.questions ?? '—', t('questionBank'), 'target')}</div>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,380px),1fr));margin-top:16px;align-items:start">
      <div class="card"><h3>${t('quickActions')}</h3><div class="demo-grid">
        ${action('module', 'layers', t('addModule'), t('addModuleSub'))}
        ${action('lesson', 'book', t('addLesson'), t('addLessonSub'))}
        ${action('task', 'clipboard', t('assignTask'), t('assignTaskSub'))}
        ${action('digest', 'refresh', t('rebuildDigest'), t('rebuildDigestSub'))}
        ${action('preview', 'eye', t('previewLearner'), t('previewSub'))}
        ${action('xp', 'sliders', t('adm_xp'), t('xpSub'))}</div></div>
      <div class="card"><h3>${t('contentHealth')} <span class="tiny muted" style="font-weight:400">· ${esc(tr(j.title))}</span></h3>
        ${health(!drafts, drafts ? t('healthDrafts', { n: drafts }) : t('healthNoDrafts'), 'content', t('review'))}
        ${health(!miss, miss ? t('healthCs', { n: miss }) : t('allTranslated'), 'content', t('review'))}
        ${health(!noSource, noSource ? t('healthSource', { n: noSource }) : t('healthSourceOk'), 'content', t('review'))}
        ${health(!empty, empty ? t('healthEmpty', { n: empty }) : t('healthEmptyOk'), 'content', t('review'))}
        ${health(!!dg.generatedAt, dg.generatedAt ? t('healthDigest', { date: new Date(dg.generatedAt).toLocaleString(S.lang) }) : t('notDigested'), 'digest', t('rebuildDigest'))}
        ${health(!!A.state.ingestedAt, A.state.ingestedAt ? t('healthIngest', { date: new Date(A.state.ingestedAt).toLocaleString(S.lang) }) : t('notIngested'))}
        <div class="tiny muted" style="margin-top:10px">${layer.published ? `${t('published')} v${layer.published.version || 1}` : t('draft')} · ${A.state.llm ? t('llmOn') : t('llmOff')}</div></div>
    </div>`;
  const qa = {
    add: () => addWizard(app), module: () => addWizard(app, { kind: 'module' }), lesson: () => addWizard(app, { kind: 'lesson' }),
    task: () => { A.tab = 'users'; draw(app); }, xp: () => { A.tab = 'xp'; draw(app); }, content: () => { A.tab = 'content'; draw(app); },
    preview: () => { sessionStorage.setItem('lq.preview', '1'); sessionStorage.setItem('lq.journey', A.jid); location.hash = '#/journey'; location.reload(); },
    digest: async () => { try { const r = await api('/api/admin/digest', { method: 'POST', body: '{}' }); toast(t('digestDone', { n: r.questions })); await load(app, true); } catch (e) { toast(e.message); } },
  };
  $$('[data-qa]', app).forEach(b => { b.onclick = () => qa[b.dataset.qa](); });
}

/** One place to add anything: a module (section of the journey) or a lesson of any type. Only the title is required; the ID is made from it. */
function addWizard(app, { kind = null, topic = null } = {}) {
  const md = modal('<div class="modal-body" id="wz"></div><div class="modal-foot" id="wzf"></div>', { wide: true });
  const body = $('#wz', md.el), foot = $('#wzf', md.el);
  const goContent = () => { if (A.tab !== 'content') A.tab = 'content'; draw(app); };
  const pick = () => {
    body.innerHTML = `<h2>${t('addNew')}</h2><p class="small muted">${t('addNewSub')}</p>
      <div class="upper" style="margin:12px 0 8px">${t('structure')}</div>
      <div class="wz-grid"><button class="wz-card" data-k="module">${icon('layers')}<b>${t('addModule')}</b><span class="tiny muted">${t('addModuleSub')}</span></button></div>
      <div class="upper" style="margin:16px 0 8px">${t('lessonTypes')}</div>
      <div class="wz-grid">${TYPES.map(x => `<button class="wz-card" data-k="lesson:${x}">${icon(TYPE_ICON[x])}<b>${t('type_' + x)}</b><span class="tiny muted">${t(TYPE_HELP[x])}</span></button>`).join('')}</div>`;
    foot.innerHTML = `<button class="btn" data-close>${t('cancel')}</button>`;
    foot.querySelector('[data-close]').onclick = () => md.close();
    $$('[data-k]', body).forEach(b => { b.onclick = () => { const [k, type] = b.dataset.k.split(':'); k === 'module' ? moduleForm() : lessonForm(type || 'article'); }; });
  };
  const moduleForm = () => {
    const accents = [...new Set(A.work.topics.map(x => x.accent).filter(Boolean))].slice(0, 8);
    let accent = accents[A.work.topics.length % Math.max(accents.length, 1)] || '#0E7C53', ic = 'star';
    body.innerHTML = `<h2>${icon('layers')} ${t('addModule')}</h2><form id="wf" class="form-grid">
      <div class="field"><label>${t('title')} · EN *</label><input class="input" name="en" required autofocus placeholder="e.g. Coaching your team"></div>
      <div class="field"><label>${t('title')} · CZ</label><input class="input" name="cs" placeholder="${t('optional')}"></div>
      <div class="field full"><label>${t('description')} · EN</label><input class="input" name="den" placeholder="${t('oneLine')}"></div>
      <div class="field"><label>${t('depth')}</label><select class="select" name="depth">${(A.work.depths || [{ depth: 1, title: { en: '' } }]).map(d => `<option value="${d.depth}">${d.depth} · ${esc(tr(d.title))}</option>`).join('')}</select></div>
      <div class="field"><label>${t('accent')}</label><div class="row wrap" style="gap:6px">${accents.map(c => `<button type="button" class="wz-swatch ${c === accent ? 'on' : ''}" data-ac="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div></div>
      <div class="field full"><label>${t('icon')}</label><div class="row wrap" style="gap:6px">${ICONS.map(i => `<button type="button" class="wz-icon ${i === ic ? 'on' : ''}" data-ic="${i}" aria-label="${i}">${icon(i, 'sm')}</button>`).join('')}</div></div>
      <div class="tiny muted full" id="wid"></div></form>`;
    foot.innerHTML = `<button class="btn" data-back>${icon('chevLeft', 'sm')} ${t('back')}</button><button class="btn primary" data-ok>${t('create')}</button>`;
    const f = $('#wf', body); const idOf = () => uniqueId(slug(f.en.value), new Set(A.work.topics.map(x => x.id)));
    f.en.oninput = () => { $('#wid', body).textContent = f.en.value ? 'ID: ' + idOf() : ''; };
    $$('[data-ac]', body).forEach(b => { b.onclick = () => { accent = b.dataset.ac; $$('[data-ac]', body).forEach(x => x.classList.toggle('on', x === b)); }; });
    $$('[data-ic]', body).forEach(b => { b.onclick = () => { ic = b.dataset.ic; $$('[data-ic]', body).forEach(x => x.classList.toggle('on', x === b)); }; });
    foot.querySelector('[data-back]').onclick = pick;
    foot.querySelector('[data-ok]').onclick = () => {
      if (!f.en.value.trim()) { f.en.focus(); return toast(t('titleRequired')); }
      const tp = { id: idOf(), title: { en: f.en.value.trim(), ...(f.cs.value.trim() ? { cs: f.cs.value.trim() } : {}) }, description: { en: f.den.value.trim() }, accent, icon: ic, depth: +f.depth.value || 1, simulation: null };
      A.work.topics.push(tp); A.dirty = true; md.close(); goContent(); toast(t('moduleAdded'));
    };
  };
  const lessonForm = type => {
    const tps = A.work.topics; const tsel = topic || tps[tps.length - 1]?.id;
    body.innerHTML = `<h2>${icon(TYPE_ICON[type])} ${t('addLesson')} · ${t('type_' + type)}</h2><p class="small muted">${t(TYPE_HELP[type])}</p><form id="wf" class="form-grid">
      <div class="field full"><label>${t('module')}</label><select class="select" name="topic">${tps.map((x, i) => `<option value="${x.id}" ${x.id === tsel ? 'selected' : ''}>${i + 1}. ${esc(tr(x.title))}</option>`).join('')}</select></div>
      <div class="field"><label>${t('title')} · EN *</label><input class="input" name="en" required placeholder="e.g. Giving feedback that lands"></div>
      <div class="field"><label>${t('title')} · CZ</label><input class="input" name="cs" placeholder="${t('optional')}"></div>
      <div class="field full"><label>${t('description')} · EN</label><input class="input" name="den" placeholder="${t('oneLine')}"></div>
      ${['video', 'audio', 'module'].includes(type) ? `<div class="field full"><label>${t('sourceLesson')}</label><select class="select" name="source">${Object.entries(A.state.lessons).filter(([, v]) => type !== 'module' || v.summary).map(([k, v]) => `<option value="${k}">${esc(v.title)}</option>`).join('') || '<option value="">—</option>'}</select><span class="tiny muted">${t('sourceHint')}</span></div>` : ''}
      <div class="field"><label>${t('minutes')}</label><input class="input" type="number" min="1" name="min" value="${{ article: 4, video: 5, audio: 5, quiz: 3, reflection: 5, real: 20, discovery: 3, ai: 5, module: 3, selfcheck: 10 }[type]}"></div>
      <label class="check" style="align-self:end"><input type="checkbox" name="opt"><span>${t('optionalSide')}</span></label></form>
      <p class="tiny muted" style="margin-top:10px">${icon('info', 'sm')} ${t('wizardNext')}</p>`;
    foot.innerHTML = `<button class="btn" data-back>${icon('chevLeft', 'sm')} ${t('back')}</button><button class="btn primary" data-ok>${t('createAndEdit')} ${icon('arrowRight', 'sm')}</button>`;
    const f = $('#wf', body); f.en.focus();
    foot.querySelector('[data-back]').onclick = pick;
    foot.querySelector('[data-ok]').onclick = () => {
      if (!f.en.value.trim()) { f.en.focus(); return toast(t('titleRequired')); }
      const tid = f.topic.value;
      const m = { id: uniqueId(`${tid}-${slug(f.en.value)}`.slice(0, 48), new Set(A.work.missions.map(x => x.id))), topic: tid, type, minutes: +f.min.value || 3,
        title: { en: f.en.value.trim(), ...(f.cs.value.trim() ? { cs: f.cs.value.trim() } : {}) }, description: { en: f.den.value.trim() }, objectives: [], status: 'draft', ...(f.opt.checked ? { optional: true } : {}) };
      if (PAYLOAD_KEY[type]) m[PAYLOAD_KEY[type]] = structuredClone(PAYLOAD_TEMPLATE[type]);
      if (type === 'article') m.body = { en: '## ' + m.title.en + '\n\nWrite the lesson here.' };
      if (f.source?.value) m.source = f.source.value;
      const last = A.work.missions.map(x => x.topic).lastIndexOf(tid); A.work.missions.splice(last + 1, 0, m);
      A.dirty = true; md.close(); goContent(); missionEditor(app, m.id);
    };
  };
  if (kind === 'module') moduleForm(); else pick(); // lessons start with the type picker; the module is pre-selected
}

// ---------------------------------------------------------------- content editor
function missingCs(j) {
  let n = 0;
  const chk = v => { if (v && typeof v === 'object' && 'en' in v && !v.cs) n++; };
  j.topics.forEach(tp => { chk(tp.title); chk(tp.description); });
  j.missions.forEach(m => { chk(m.title); chk(m.description); (m.objectives || []).forEach(chk); });
  return n;
}

function content(app) {
  const j = A.work; const layer = A.state.journeys[A.jid];
  const status = A.dirty ? `<span class="chip gold">${t('unsaved')}</span>` : layer.draft ? `<span class="chip gold">${t('draftSaved')}</span>` : `<span class="chip mint">${t('published')} v${layer.published?.version || 1}</span>`;
  const miss = missingCs(j);
  shell(app, `
    <div class="row wrap" style="justify-content:space-between;margin-bottom:18px">
      <div><div class="row"><select class="select" id="jsel" style="width:auto">${Object.entries(A.state.journeys).map(([k, v]) => `<option value="${k}" ${k === A.jid ? 'selected' : ''}>${esc(tr((v.draft || v.published).title))}</option>`).join('')}</select>${status}</div>
        <div class="small muted" style="margin-top:6px">${j.topics.length} ${t('topicsLower')} · ${j.missions.length} ${t('missionsLower')} · ${miss ? `<span class="gold">${miss} ${t('missingCs')}</span>` : t('allTranslated')}</div></div>
      <div class="row wrap"><button class="btn sm" data-act="depths">${icon('layers', 'sm')} ${t('depthsCaps')}</button><button class="btn sm" data-act="preview">${icon('eye', 'sm')} ${t('previewLearner')}</button>
        ${layer.draft || A.dirty ? `<button class="btn ghost sm" data-act="discard">${t('discard')}</button>` : ''}
        <button class="btn sm" data-act="save" ${A.dirty ? '' : 'disabled'}>${icon('file', 'sm')} ${t('saveDraft')}</button>
        <button class="btn primary sm" data-act="publish" ${layer.draft || A.dirty ? '' : 'disabled'}>${icon('send', 'sm')} ${t('publish')}</button></div></div>
    <div class="row wrap admin-toolbar"><button class="btn primary" data-act="add">${icon('plus', 'sm')} ${t('addNew')}</button>
      <div class="admin-search">${icon('search', 'sm')}<input class="input" id="msearch" placeholder="${t('searchLessons')}" value="${esc(A.q || '')}" aria-label="${t('searchLessons')}"></div>
      <span class="small muted">${icon('info', 'sm')} ${t('dragHint')}</span></div>
    <div id="topics">${j.topics.map((tp, ti) => `
      <div class="admin-topic card flat" data-topic="${tp.id}">
        <div class="admin-topic-head"><span class="swatch" style="background:${tp.accent}"></span><div style="flex:1;min-width:0"><b>${ti + 1}. ${esc(tr(tp.title))}</b>${!tr(tp.title, 'cs') ? '<span class="lang-flag">CZ?</span>' : ''}<div class="tiny muted">${t('depth')} ${tp.depth || 1} · ${t('simulation')}: ${tp.simulation ? esc(tr(A.state.simulations[tp.simulation]?.published?.title || A.state.simulations[tp.simulation]?.draft?.title) || tp.simulation) : '—'}</div></div>
          <button class="icon-btn" data-tup="${ti}" aria-label="${t('moveUp')}" ${ti ? '' : 'disabled'}>${icon('chevDown', 'sm').replace('<svg', '<svg style="transform:rotate(180deg)"')}</button><button class="icon-btn" data-tdown="${ti}" aria-label="${t('moveDown')}" ${ti < j.topics.length - 1 ? '' : 'disabled'}>${icon('chevDown', 'sm')}</button>
          <button class="btn sm" data-tedit="${ti}">${icon('edit', 'sm')} ${t('edit')}</button></div>
        <div class="drop" data-drop="${tp.id}" style="min-height:24px">${j.missions.filter(m => m.topic === tp.id).map(m => `
          <div class="admin-row" draggable="true" data-mid="${m.id}"><span class="grip">${icon('grip', 'sm')}</span><div class="type-ico">${icon(TYPE_ICON[m.type], 'sm')}</div>
            <div style="min-width:0"><b class="small">${esc(tr(m.title))}</b>${!tr(m.title, 'cs') ? '<span class="lang-flag">CZ?</span>' : ''}<div class="tiny muted">${t('type_' + m.type)} · ${['reputation', 'budget', 'productivity'].filter(r => m.gives?.[r]).map(r => `<span style="color:${S.data.settings.resources.colors[r]}">${t('m_' + r)} ${m.gives[r]}</span>`).join(' ') || t('noGains')}${m.source ? ` · ${icon('file', 'sm')} ${esc(m.source)}` : ''}${m.prereqs?.length ? ` · ${t('prereqsShort')}: ${m.prereqs.length}` : ''}</div></div>
            <span class="hide-sm">${m.optional ? `<span class="chip">${t('optional')}</span>` : ''}${m.status === 'draft' ? `<span class="chip gold">${t('draft')}</span>` : ''}</span>
            <span class="small gold hide-sm">${m.xp ? m.xp + ' XP*' : (A.state.settings.xp[m.type] || 0) + ' XP'}</span>
            <div class="row" style="gap:4px"><button class="icon-btn" data-medit="${m.id}" aria-label="${t('edit')}">${icon('edit', 'sm')}</button><button class="icon-btn" data-mdel="${m.id}" aria-label="${t('delete')}">${icon('trash', 'sm')}</button></div></div>`).join('')}</div>
        <button class="btn ghost sm" data-madd="${tp.id}" style="margin-top:6px">${icon('plus', 'sm')} ${t('addMission')}</button></div>`).join('')}</div>
    <button class="btn" data-act="addtopic">${icon('plus', 'sm')} ${t('addTopic')}</button>
    ${A.dirty ? `<div class="save-bar" role="status"><span>${icon('edit', 'sm')} <b>${t('unsavedBar')}</b></span><div class="row"><button class="btn ghost sm" data-act="discard2">${t('discard')}</button><button class="btn sm" data-act="save2">${t('saveDraft')}</button><button class="btn primary sm" data-act="publish2">${icon('send', 'sm')} ${t('publish')}</button></div></div>` : ''}`);

  const mark = () => { A.dirty = true; content(app); };
  $('#jsel', app).onchange = e => { if (A.dirty && !confirm(t('unsavedLeave'))) { e.target.value = A.jid; return; } pickJourney(e.target.value); content(app); };
  $('[data-act="save"]', app).onclick = async () => { await api(`/api/admin/journeys/${A.jid}`, { method: 'POST', body: JSON.stringify(A.work) }); toast(t('draftSavedToast')); await load(app, true); A.dirty = false; content(app); };
  $('[data-act="publish"]', app).onclick = async () => {
    if (A.dirty) await api(`/api/admin/journeys/${A.jid}`, { method: 'POST', body: JSON.stringify(A.work) });
    await api(`/api/admin/journeys/${A.jid}/publish`, { method: 'POST', body: '{}' }); toast(t('publishedToast')); await load(app);
  };
  const disc = $('[data-act="discard"]', app);
  if (disc) disc.onclick = async () => { await api(`/api/admin/journeys/${A.jid}/discard`, { method: 'POST', body: '{}' }); toast(t('discarded')); await load(app); };
  $('[data-act="preview"]', app).onclick = async () => {
    if (A.dirty) await api(`/api/admin/journeys/${A.jid}`, { method: 'POST', body: JSON.stringify(A.work) });
    sessionStorage.setItem('lq.preview', '1'); sessionStorage.setItem('lq.journey', A.jid); location.hash = '#/journey'; location.reload();
  };
  $('[data-act="addtopic"]', app).onclick = () => addWizard(app, { kind: 'module' });
  $('[data-act="add"]', app).onclick = () => addWizard(app);
  const ms = $('#msearch', app);
  const filter = () => { const q = (A.q = ms.value).toLowerCase(); $$('.admin-row', app).forEach(r => { r.hidden = !!q && !r.textContent.toLowerCase().includes(q); }); };
  ms.oninput = filter; filter();
  const s2 = $('[data-act="save2"]', app); if (s2) { s2.onclick = () => $('[data-act="save"]', app).click(); $('[data-act="publish2"]', app).onclick = () => $('[data-act="publish"]', app).click(); $('[data-act="discard2"]', app).onclick = () => { if (confirm(t('discardConfirm'))) { pickJourney(A.jid); content(app); } }; }
  $('[data-act="depths"]', app).onclick = () => depthsEditor(app);
  $$('[data-tedit]', app).forEach(b => { b.onclick = () => topicEditor(app, +b.dataset.tedit); });
  $$('[data-tup]', app).forEach(b => { b.onclick = () => { const i = +b.dataset.tup; [A.work.topics[i - 1], A.work.topics[i]] = [A.work.topics[i], A.work.topics[i - 1]]; mark(); }; });
  $$('[data-tdown]', app).forEach(b => { b.onclick = () => { const i = +b.dataset.tdown; [A.work.topics[i + 1], A.work.topics[i]] = [A.work.topics[i], A.work.topics[i + 1]]; mark(); }; });
  $$('[data-medit]', app).forEach(b => { b.onclick = () => missionEditor(app, b.dataset.medit); });
  $$('[data-madd]', app).forEach(b => { b.onclick = () => addWizard(app, { kind: 'lesson', topic: b.dataset.madd }); });
  $$('[data-mdel]', app).forEach(b => { b.onclick = () => { if (confirm(t('confirmDelete'))) { A.work.missions = A.work.missions.filter(m => m.id !== b.dataset.mdel); mark(); } }; });

  // drag & drop reordering, also across topics
  let dragId = null;
  $$('.admin-row', app).forEach(row => {
    row.ondragstart = e => { dragId = row.dataset.mid; row.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; };
    row.ondragend = () => row.classList.remove('dragging');
    row.ondragover = e => { e.preventDefault(); row.classList.add('over'); };
    row.ondragleave = () => row.classList.remove('over');
    row.ondrop = e => {
      e.preventDefault(); e.stopPropagation(); row.classList.remove('over');
      if (!dragId || dragId === row.dataset.mid) return;
      const ms = A.work.missions; const from = ms.findIndex(m => m.id === dragId); const [item] = ms.splice(from, 1);
      const to = ms.findIndex(m => m.id === row.dataset.mid);
      item.topic = ms[to].topic; ms.splice(to, 0, item); mark();
    };
  });
  $$('[data-drop]', app).forEach(z => {
    z.ondragover = e => e.preventDefault();
    z.ondrop = e => {
      e.preventDefault(); if (!dragId) return;
      const ms = A.work.missions; const from = ms.findIndex(m => m.id === dragId); const [item] = ms.splice(from, 1);
      item.topic = z.dataset.drop;
      const last = ms.map(m => m.topic).lastIndexOf(z.dataset.drop);
      ms.splice(last + 1, 0, item); mark();
    };
  });
}

function bilingual(name, label, v, area = false, rows = 3) {
  const f = l => area ? `<textarea class="textarea" name="${name}.${l}" rows="${rows}">${esc(tr(v, l))}</textarea>` : `<input class="input" name="${name}.${l}" value="${esc(tr(v, l))}">`;
  return `<div class="field"><label>${label} · EN</label>${f('en')}</div><div class="field"><label>${label} · CZ</label>${f('cs')}</div>`;
}
function readForm(form) {
  const out = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    const [k, l] = el.name.split('.');
    const val = el.type === 'checkbox' ? el.checked : el.value;
    if (l) { out[k] ||= {}; if (val !== '') out[k][l] = val; } else out[k] = val;
  }
  return out;
}

function topicEditor(app, idx) {
  const tp = idx == null ? { id: '', title: {}, description: {}, accent: '#0E7C53', icon: 'star', simulation: null } : A.work.topics[idx];
  const m = modal(`<form id="tf"><div class="modal-body"><h2>${idx == null ? t('addTopic') : t('editTopic')}</h2><div class="form-grid">
    <div class="field"><label>ID</label><input class="input" name="id" value="${esc(tp.id)}" ${idx == null ? `pattern="[a-z0-9-]*" placeholder="${t('autoFromTitle')}"` : 'readonly'}></div>
    <div class="field"><label>${t('accent')}</label><input class="input" type="color" name="accent" value="${tp.accent}" style="height:42px;padding:4px"></div>
    ${bilingual('title', t('title'), tp.title)}${bilingual('description', t('description'), tp.description, true, 2)}
    <div class="field"><label>${t('depth')}</label><select class="select" name="depth">${(A.work.depths || [{ depth: 1 }]).map(d => `<option value="${d.depth}" ${d.depth === (tp.depth || 1) ? 'selected' : ''}>${d.depth} · ${esc(tr(d.title))}</option>`).join('')}</select></div>
    <div class="field"><label>${t('icon')}</label><select class="select" name="icon">${ICONS.map(i => `<option ${i === tp.icon ? 'selected' : ''}>${i}</option>`).join('')}</select></div>
    <div class="field"><label>${t('simulation')}</label><select class="select" name="simulation"><option value="">— ${t('noneSim')} —</option>${Object.keys(A.state.simulations).map(k => `<option value="${k}" ${k === tp.simulation ? 'selected' : ''}>${esc(tr((A.state.simulations[k].draft || A.state.simulations[k].published).title))}</option>`).join('')}</select></div>
    </div></div><div class="modal-foot">${idx != null ? `<button type="button" class="btn danger" data-del>${t('delete')}</button>` : ''}<button type="button" class="btn" data-close>${t('cancel')}</button><button class="btn primary">${t('apply')}</button></div></form>`, { wide: true });
  const form = $('#tf', m.el);
  form.onsubmit = e => {
    e.preventDefault(); const d = readForm(form);
    const val = { ...tp, ...d, depth: +d.depth || 1, simulation: d.simulation || null };
    if (!val.title?.en) return toast(t('titleRequired'));
    if (idx == null && !val.id) val.id = uniqueId(slug(val.title.en), new Set(A.work.topics.map(x => x.id)));
    if (idx == null) { if (A.work.topics.some(x => x.id === val.id)) return toast(t('idExists')); A.work.topics.push(val); } else A.work.topics[idx] = val;
    A.dirty = true; m.close(); content(app);
  };
  const del = m.el.querySelector('[data-del]');
  if (del) del.onclick = () => { if (!confirm(t('confirmDeleteTopic'))) return; A.work.missions = A.work.missions.filter(x => x.topic !== tp.id); A.work.topics.splice(idx, 1); A.dirty = true; m.close(); content(app); };
}

const PAYLOAD_KEY = { quiz: 'quiz', reflection: 'reflection', real: 'real', discovery: 'discovery', ai: 'ai' };
const PAYLOAD_TEMPLATE = {
  quiz: { passScore: 0.67, questions: [{ q: { en: 'Question?', cs: '' }, options: [{ en: 'A' }, { en: 'B' }], answer: 0, explain: { en: '' } }] },
  reflection: { minWords: 20, prompts: [{ en: 'Prompt', cs: '' }] },
  real: { steps: [{ en: 'Step 1' }], checklist: [{ en: 'Done' }], resources: [] },
  discovery: { question: { en: '' }, options: [{ en: 'A' }, { en: 'B' }], answer: 0, hint: { en: '' }, explain: { en: '' } },
  ai: { prompt: { en: '' } },
};

function missionEditor(app, id, topicId) {
  const isNew = !id;
  const m0 = isNew ? { id: '', topic: topicId, type: 'article', minutes: 3, title: {}, description: {}, objectives: [], status: 'draft' } : A.work.missions.find(x => x.id === id);
  const lessons = A.state.lessons;
  const sameTopic = A.work.missions.filter(x => x.topic === m0.topic && x.id !== m0.id);
  const body = m => {
    const pk = PAYLOAD_KEY[m.type];
    const usesSource = ['article', 'video', 'audio', 'module'].includes(m.type);
    return `<div class="form-grid">
      <div class="field"><label>ID</label><input class="input" name="id" value="${esc(m.id)}" ${isNew ? `pattern="[a-z0-9-]*" placeholder="${t('autoFromTitle')}"` : 'readonly'}></div>
      <div class="field"><label>${t('type')}</label><select class="select" name="type" id="mtype">${TYPES.map(x => `<option value="${x}" ${x === m.type ? 'selected' : ''}>${t('type_' + x)}</option>`).join('')}</select></div>
      ${bilingual('title', t('title'), m.title)}${bilingual('description', t('description'), m.description, true, 2)}
      <div class="field full"><label>${t('objectivesLabel')} · EN / CZ (${t('onePerLine')})</label><div class="form-grid"><textarea class="textarea" name="obj_en" rows="3">${esc((m.objectives || []).map(o => tr(o)).join('\n'))}</textarea><textarea class="textarea" name="obj_cs" rows="3">${esc((m.objectives || []).map(o => tr(o, 'cs')).join('\n'))}</textarea></div></div>
      <div class="field"><label>${t('minutes')}</label><input class="input" type="number" min="1" name="minutes" value="${m.minutes || ''}"></div>
      <div class="field"><label>${t('xpOverride')}</label><input class="input" type="number" min="0" name="xp" value="${m.xp || ''}" placeholder="${A.state.settings.xp[m.type]} (${t('default')})"></div>
      <div class="field"><label>${t('status')}</label><select class="select" name="status"><option value="published" ${m.status !== 'draft' ? 'selected' : ''}>${t('published')}</option><option value="draft" ${m.status === 'draft' ? 'selected' : ''}>${t('draft')}</option></select></div>
      <div class="field full"><label>${t('resourceGains')}</label><div class="row wrap">${['reputation', 'budget', 'productivity'].map(r => `<label class="row small" style="gap:6px;color:${S.data.settings.resources.colors[r]}">${icon({ reputation: 'heart', budget: 'wallet', productivity: 'trend' }[r], 'sm')} ${t('m_' + r)} <input class="input" type="number" min="0" max="30" name="g_${r}" value="${m.gives?.[r] || 0}" style="width:80px"></label>`).join('')}</div><span class="tiny muted">${t('gainsHint')}</span></div>
      <label class="check" style="align-self:end"><input type="checkbox" name="optional" ${m.optional ? 'checked' : ''}><span>${t('optionalSide')}</span></label>
      ${usesSource ? `<div class="field full"><label>${t('sourceLesson')}</label><select class="select" name="source"><option value="">— ${t('authoredText')} —</option>${Object.entries(lessons).filter(([, v]) => m.type !== 'module' || v.summary).map(([k, v]) => `<option value="${k}" ${k === m.source ? 'selected' : ''}>${esc(v.title)} (${v.slides} slides, ${Math.round(v.durationSec / 60)} min${v.langs ? ', ' + v.langs.join('+') : ''}${v.summary ? ', summary sheet' : ''})</option>`).join('')}</select><span class="tiny muted">${t('sourceHint')}</span></div>` : ''}
      ${m.type === 'article' ? bilingual('body', t('articleBody'), m.body, true, 8) : ''}
      ${pk ? `<div class="field full"><label>${t('payload_' + m.type)} (JSON)</label><textarea class="textarea code" name="payload" id="payload">${esc(JSON.stringify(m[pk] || PAYLOAD_TEMPLATE[m.type], null, 2))}</textarea><div id="pv"></div></div>` : ''}
      <div class="field full"><label>${t('prerequisites')} (${t('prereqDefault')})</label><div class="row wrap" style="gap:6px">${sameTopic.map(x => `<label class="chip" style="cursor:pointer"><input type="checkbox" name="pre_${x.id}" ${(m.prereqs || []).includes(x.id) ? 'checked' : ''}> ${esc(tr(x.title))}</label>`).join('') || '<span class="small muted">—</span>'}</div></div>
      <div class="field full"><label>${t('tagsLabel')}</label><input class="input" name="tags" value="${esc((m.tags || []).join(', '))}" placeholder="format:watch, exp:first-time, priority:hr"></div>
    </div>`;
  };
  const md = modal(`<form id="mf"><div class="modal-body"><h2>${isNew ? t('addMission') : t('editMission')}</h2><div id="mbody">${body(m0)}</div></div>
    <div class="modal-foot"><button type="button" class="btn" data-close>${t('cancel')}</button><button class="btn primary">${t('apply')}</button></div></form>`, { wide: true });
  const form = $('#mf', md.el);
  const bindType = () => {
    const sel = $('#mtype', md.el);
    sel.onchange = () => { const cur = collect(true); cur.type = sel.value; $('#mbody', md.el).innerHTML = body(cur); bindType(); };
    const pl = $('#payload', md.el);
    if (pl) pl.oninput = () => { try { JSON.parse(pl.value); $('#pv', md.el).innerHTML = `<div class="validation ok">${t('validJson')}</div>`; } catch (e) { $('#pv', md.el).innerHTML = `<div class="validation bad">${esc(e.message)}</div>`; } };
  };
  function collect(loose = false) {
    const d = readForm(form);
    const m = { ...m0, id: d.id, type: d.type, title: d.title || {}, description: d.description || {}, minutes: +d.minutes || undefined, status: d.status, optional: !!d.optional || undefined };
    m.xp = d.xp ? +d.xp : undefined;
    const en = (d.obj_en || '').split('\n').map(s => s.trim()); const cs = (d.obj_cs || '').split('\n').map(s => s.trim());
    m.objectives = en.map((e, i) => ({ en: e, ...(cs[i] ? { cs: cs[i] } : {}) })).filter(o => o.en);
    if ('source' in d) m.source = d.source || undefined;
    if (d.body) m.body = d.body; else if (d.type !== 'article') delete m.body;
    const pre = Object.keys(d).filter(k => k.startsWith('pre_') && d[k]).map(k => k.slice(4));
    m.prereqs = pre.length ? pre : undefined;
    m.gives = {}; for (const r of ['reputation', 'budget', 'productivity']) if (+d['g_' + r]) m.gives[r] = +d['g_' + r];
    m.tags = (d.tags || '').split(',').map(s => s.trim()).filter(Boolean); if (!m.tags.length) delete m.tags;
    for (const k of Object.values(PAYLOAD_KEY)) if (k !== PAYLOAD_KEY[m.type]) delete m[k];
    if (PAYLOAD_KEY[m.type] && d.payload != null) {
      try { m[PAYLOAD_KEY[m.type]] = JSON.parse(d.payload); } catch (e) { if (!loose) throw e; }
    }
    return m;
  }
  bindType();
  form.onsubmit = e => {
    e.preventDefault();
    let m; try { m = collect(); } catch (err) { toast(t('fixJson') + ': ' + err.message, 4000); return; }
    if (!m.title.en) return toast(t('titleRequired'));
    if (isNew && !m.id) m.id = uniqueId(`${m.topic}-${slug(m.title.en)}`.slice(0, 48), new Set(A.work.missions.map(x => x.id)));
    if (['article', 'video', 'audio', 'module'].includes(m.type) && !m.source && !(m.type === 'article' && m.body)) return toast(t('needSourceOrBody'));
    if (isNew) { if (A.work.missions.some(x => x.id === m.id)) return toast(t('idExists')); const last = A.work.missions.map(x => x.topic).lastIndexOf(m.topic); A.work.missions.splice(last + 1, 0, m); }
    else A.work.missions[A.work.missions.findIndex(x => x.id === m0.id)] = m;
    A.dirty = true; md.close(); content(app);
  };
}

// ---------------------------------------------------------------- journeys
function journeys(app) {
  shell(app, `<div class="row wrap" style="justify-content:space-between;margin-bottom:16px"><div><h2>${t('adm_journeys')}</h2><p class="small muted" style="margin:0">${t('journeysIntro')}</p></div><button class="btn primary sm" data-act="new">${icon('plus', 'sm')} ${t('newJourney')}</button></div>
    <div class="stack">${Object.entries(A.state.journeys).map(([k, v]) => { const j = v.draft || v.published; return `<div class="card flat row wrap" style="justify-content:space-between">
      <div><b>${esc(tr(j.title))}</b> ${v.published ? `<span class="chip mint">${t('published')} v${v.published.version || 1}</span>` : ''}${v.draft ? `<span class="chip gold">${t('draft')}</span>` : ''}<div class="small muted">${k} · ${j.topics.length} ${t('topicsLower')} · ${j.missions.length} ${t('missionsLower')} · ${t('source')}: ${v.source}</div></div>
      <div class="row"><button class="btn sm" data-edit="${k}">${icon('edit', 'sm')} ${t('edit')}</button><button class="btn sm" data-dup="${k}">${icon('copy', 'sm')} ${t('duplicate')}</button><button class="btn sm" data-prev="${k}">${icon('eye', 'sm')} ${t('preview')}</button></div></div>`; }).join('')}</div>`);
  $$('[data-edit]', app).forEach(b => { b.onclick = () => { pickJourney(b.dataset.edit); A.tab = 'content'; draw(app); }; });
  $$('[data-prev]', app).forEach(b => { b.onclick = () => { sessionStorage.setItem('lq.preview', '1'); sessionStorage.setItem('lq.journey', b.dataset.prev); location.hash = '#/journey'; location.reload(); }; });
  const create = async (from) => {
    const def = from ? tr((A.state.journeys[from].draft || A.state.journeys[from].published).title) + ' (copy)' : '';
    const m = modal(`<form id="jf"><div class="modal-body"><h2>${from ? t('duplicate') : t('newJourney')}</h2><p class="small muted">${t('newJourneyHelp')}</p>
      <div class="field"><label>${t('newJourneyTitle')}</label><input class="input" name="title" required value="${esc(def)}" placeholder="Experienced Leader Journey"></div>
      <div class="tiny muted" id="jid"></div></div><div class="modal-foot"><button type="button" class="btn" data-close>${t('cancel')}</button><button class="btn primary">${t('create')}</button></div></form>`);
    const f = $('#jf', m.el); const showId = () => { $('#jid', m.el).textContent = 'ID: ' + uniqueId(slug(f.title.value), new Set(Object.keys(A.state.journeys))); };
    f.title.oninput = showId; showId();
    const title = await new Promise(res => { f.onsubmit = e => { e.preventDefault(); res(f.title.value.trim()); m.close(); }; });
    if (!title) return;
    const id = uniqueId(slug(title), new Set(Object.keys(A.state.journeys)));
    const base = from ? structuredClone(A.state.journeys[from].draft || A.state.journeys[from].published) : { topics: [{ id: 'start', accent: '#78FAAE', icon: 'compass', simulation: null, title: { en: 'Getting started' }, description: { en: '' } }], missions: [] };
    const j = { ...base, id, title: { en: title }, status: 'draft', version: 0 };
    await api(`/api/admin/journeys/${id}`, { method: 'POST', body: JSON.stringify(j) });
    toast(t('draftSavedToast')); A.jid = id; await load(app); A.tab = 'content'; draw(app);
  };
  $('[data-act="new"]', app).onclick = () => create(null);
  $$('[data-dup]', app).forEach(b => { b.onclick = () => create(b.dataset.dup); });
}

// ---------------------------------------------------------------- simulations
function validateSim(s) {
  const errs = [];
  if (!s.id) errs.push('id missing');
  if (!s.nodes?.[s.start]) errs.push(`start node "${s.start}" not found`);
  for (const [k, n] of Object.entries(s.nodes || {})) {
    if (n.location && !['office', 'meeting', 'team', 'production', 'hr'].includes(n.location)) errs.push(`${k}: unknown location ${n.location}`);
    for (const c of n.choices || []) {
      const nexts = Array.isArray(c.next) ? c.next.map(x => x.goto) : [c.next];
      for (const x of nexts) if (!s.nodes[x]) errs.push(`${k}/${c.id}: next "${x}" not found`);
      for (const e of Object.keys(c.effects || {})) if (!['reputation', 'budget', 'productivity'].includes(e)) errs.push(`${k}/${c.id}: unknown effect ${e}`);
    }
    for (const l of n.lines || []) if (l.speaker !== 'narrator' && l.speaker !== 'you' && !s.characters?.[l.speaker]) errs.push(`${k}: unknown speaker ${l.speaker}`);
    if (!n.end && !(n.choices || []).length) errs.push(`${k}: no choices and not an end node`);
    if (n.timeout && !(n.choices || []).some(c => c.id === n.timeout)) errs.push(`${k}: timeout choice "${n.timeout}" not found`);
    for (const c of n.choices || []) for (const [who, m] of Object.entries(c.mood || {})) if (!s.characters?.[who] || !['happy', 'neutral', 'worried', 'sad', 'angry', 'surprised'].includes(m)) errs.push(`${k}/${c.id}: bad mood ${who}=${m}`);
  }
  return errs;
}
function sims(app) {
  const ids = Object.keys(A.state.simulations);
  A.simId ||= ids[0];
  const layer = A.state.simulations[A.simId];
  const cur = layer.draft || layer.published;
  if (!A.simText || A.simLoaded !== A.simId) { A.simText = JSON.stringify(cur, null, 2); A.simLoaded = A.simId; }
  let parsed = null; let errs = [];
  try { parsed = JSON.parse(A.simText); errs = validateSim(parsed); } catch (e) { errs = [e.message]; }
  const graph = parsed?.nodes ? Object.entries(parsed.nodes).map(([k, n]) => `<div style="padding:8px 0;border-bottom:1px solid var(--line)"><b class="small">${k}</b> <span class="tiny muted">${n.location || ''}${n.end ? ' · END' : ''}</span>${(n.choices || []).map(c => `<div class="tiny" style="padding-left:12px">→ ${esc(tr(c.label)).slice(0, 70)} <span class="muted">⇒ ${Array.isArray(c.next) ? c.next.map(x => (x.if ? x.if + '?' : '') + x.goto).join(' | ') : c.next}</span></div>`).join('')}</div>`).join('') : '';
  shell(app, `<div class="row wrap" style="justify-content:space-between;margin-bottom:14px">
      <div class="row"><select class="select" id="ssel" style="width:auto">${ids.map(k => `<option value="${k}" ${k === A.simId ? 'selected' : ''}>${esc(tr((A.state.simulations[k].draft || A.state.simulations[k].published).title))}</option>`).join('')}</select>${layer.draft ? `<span class="chip gold">${t('draft')}</span>` : `<span class="chip mint">${t('published')}</span>`}</div>
      <div class="row wrap"><button class="btn sm" data-act="preview">${icon('eye', 'sm')} ${t('previewLearner')}</button>${layer.draft ? `<button class="btn ghost sm" data-act="discard">${t('discard')}</button>` : ''}<button class="btn sm" data-act="save" ${errs.length ? 'disabled' : ''}>${t('saveDraft')}</button><button class="btn primary sm" data-act="publish" ${errs.length ? 'disabled' : ''}>${t('publish')}</button></div></div>
    <p class="small muted">${t('simEditorIntro')}</p>
    <div class="grid" style="grid-template-columns:minmax(0,1.6fr) minmax(0,1fr)">
      <div><textarea class="textarea code" id="sj" style="min-height:560px" spellcheck="false">${esc(A.simText)}</textarea><div class="validation ${errs.length ? 'bad' : 'ok'}">${errs.length ? errs.map(esc).join('<br>') : t('scenarioValid')}</div></div>
      <div class="card flat" style="max-height:620px;overflow:auto"><h3>${t('scenarioMap')}</h3>${graph}</div></div>`);
  $('#ssel', app).onchange = e => { A.simId = e.target.value; A.simText = ''; sims(app); };
  let tmo; $('#sj', app).oninput = e => { A.simText = e.target.value; clearTimeout(tmo); tmo = setTimeout(() => { const pos = e.target.selectionStart; sims(app); const ta = $('#sj', app); ta.focus(); ta.setSelectionRange(pos, pos); }, 700); };
  const save = async () => { await api(`/api/admin/simulations/${A.simId}`, { method: 'POST', body: JSON.stringify(parsed) }); };
  $('[data-act="save"]', app).onclick = async () => { await save(); toast(t('draftSavedToast')); await load(app, true); A.simText = ''; sims(app); };
  $('[data-act="publish"]', app).onclick = async () => { await save(); await api(`/api/admin/simulations/${A.simId}/publish`, { method: 'POST', body: '{}' }); toast(t('publishedToast')); await load(app, true); A.simText = ''; sims(app); };
  const d = $('[data-act="discard"]', app); if (d) d.onclick = async () => { await api(`/api/admin/simulations/${A.simId}/discard`, { method: 'POST', body: '{}' }); await load(app, true); A.simText = ''; sims(app); };
  $('[data-act="preview"]', app).onclick = async () => { if (!errs.length) await save(); sessionStorage.setItem('lq.preview', '1'); location.hash = `#/sim/${A.simId}`; location.reload(); };
}

// ---------------------------------------------------------------- XP & levels
function xp(app) {
  const st = structuredClone(A.state.settings);
  const curve = n => Math.round(st.levels.a * (n - 1) ** 2 + st.levels.b * (n - 1));
  shell(app, `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(320px,1fr))">
    <form class="card stack" id="xf"><h3>${t('xpRewards')}</h3>${Object.entries(st.xp).map(([k, v]) => `<div class="row" style="justify-content:space-between"><label for="x_${k}" class="small">${k === 'quizPerfectBonus' ? t('perfectBonus') : t('type_' + k)}</label><input id="x_${k}" class="input" type="number" min="0" name="${k}" value="${v}" style="width:110px"></div>`).join('')}
      <div class="divider"></div><h3>${t('levelCurve')}</h3><p class="tiny muted">${t('levelFormula')}</p>
      <div class="row"><label class="small">a</label><input class="input" type="number" step="0.5" name="la" value="${st.levels.a}" style="width:90px"><label class="small">b</label><input class="input" type="number" name="lb" value="${st.levels.b}" style="width:90px"><label class="small">max</label><input class="input" type="number" name="lmax" value="${st.levels.max}" style="width:80px"></div>
      <button class="btn primary">${t('saveSettings')}</button></form>
    <div class="card"><h3>${t('levelPreview')}</h3><table class="small" style="width:100%;border-collapse:collapse">${[1, 2, 3, 5, 8, 10, 12, 15, 18, 20].filter(n => n <= st.levels.max).map(n => { const r = [...st.levels.ranks].reverse().find(x => n >= x.level); return `<tr style="border-bottom:1px solid var(--line)"><td style="padding:6px 0">${t('level')} ${n}</td><td class="mint">${curve(n)} XP</td><td class="muted">${esc(tr(r?.title))}</td></tr>`; }).join('')}</table>
      <p class="tiny muted" style="margin-top:10px">${t('xpGuidance')}</p></div></div>`);
  $('#xf', app).onsubmit = async e => {
    e.preventDefault(); const d = readForm(e.target);
    for (const k of Object.keys(st.xp)) st.xp[k] = +d[k] || 0;
    st.levels.a = +d.la; st.levels.b = +d.lb; st.levels.max = +d.lmax || 20;
    await api('/api/admin/settings', { method: 'POST', body: JSON.stringify(st) }); toast(t('saved')); await load(app, true); xp(app);
  };
}

// ---------------------------------------------------------------- analytics
async function analytics(app) {
  shell(app, `<div class="empty">${t('loading')}</div>`);
  const d = await api('/api/admin/analytics');
  const k = d.kpis; const maxW = Math.max(...d.weeks.map(w => w.active));
  $('#adm', app).innerHTML = `<p class="small muted">${icon('info', 'sm')} ${t('analyticsNote')}</p>
    <div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));margin-bottom:18px">
      ${[[k.learners, t('kpiLearners')], [k.completionRate + '%', t('kpiCompletion')], [k.avgCompletionDays + ' ' + t('days'), t('kpiAvgTime')], [k.avgWeeklyMinutes + ' min', t('kpiEngagement')], [k.simPassRate + '%', t('kpiSimPass')], [k.satisfaction + ' / 5', t('kpiSatisfaction')]].map(([v, l]) => `<div class="card stat"><div class="kpi"><span>${l}</span><b>${v}</b></div></div>`).join('')}</div>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(380px,1fr))">
      <div class="card"><h3>${t('funnel')}</h3>${d.funnel.map(f => `<div class="bar-h"><span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(tr(f.title, S.lang))}</span><div class="progress"><i style="width:${f.pct}%"></i></div><b>${f.pct}%</b></div>`).join('')}</div>
      <div class="card"><h3>${t('weeklyEngagement')}</h3><svg viewBox="0 0 520 200" style="width:100%">${d.weeks.map((w, i) => { const h = 150 * w.active / maxW; return `<rect x="${12 + i * 39}" y="${170 - h}" width="26" height="${h}" rx="5" fill="${i === d.weeks.length - 1 ? '#0E3A2F' : '#B8DCCB'}"><title>${w.week}: ${w.active}</title></rect>${i === d.weeks.length - 1 ? `<rect x="${12 + i * 39}" y="${170 - h}" width="26" height="5" rx="2" fill="#78FAAE"/>` : ''}<text x="${25 + i * 39}" y="190" text-anchor="middle" font-size="10" font-weight="600" fill="#525D59">${w.week}</text>`; }).join('')}</svg><div class="tiny muted">${t('activeLearnersPerWeek')}</div></div>
      <div class="card"><h3>${t('simCompletion')}</h3>${d.simulations.map(s => `<div class="bar-h"><span>${esc(tr(s.topic, S.lang))}</span><div class="progress gold"><i style="width:${s.passRate}%"></i></div><b>${s.passRate}%</b></div><div class="tiny muted" style="margin:-4px 0 10px">${s.attempts} ${t('attemptsLower')}</div>`).join('')}
        <h3 style="margin-top:18px">${t('formatMix')}</h3><div class="row" style="height:14px;border-radius:9999px;overflow:hidden;gap:0">${d.formats.map((f, i) => `<i title="${f.type} ${f.share}%" style="display:block;height:100%;width:${f.share}%;background:${['#0E3A2F', '#78FAAE', '#0961A1', '#F7B046', '#F15252', '#1ED4DF'][i]}"></i>`).join('')}</div><div class="row wrap tiny muted" style="margin-top:6px;gap:10px">${d.formats.map(f => `<span>${t('type_' + f.type)} ${f.share}%</span>`).join('')}</div></div>
      <div class="card"><h3>${t('anonFeedback')}</h3>${d.feedback.map(f => `<div style="padding:8px 0;border-bottom:1px solid var(--line)"><div class="small">“${esc(f.text)}”</div><div class="tiny gold">${'★'.repeat(f.rating)}${'☆'.repeat(5 - f.rating)}</div></div>`).join('')}</div>
      <div class="card"><h3>${t('saCohort')}</h3>${(() => {
        const sa = d.live.selfAssessment || { count: 0, avg: {} };
        if (!sa.count) return `<p class="small muted">${t('saNone')}</p>`;
        const comps = S.data?.selfAssessment?.competencies || Object.keys(sa.avg).map(id => ({ id, name: { en: id } }));
        const nm = c => (c.name?.[S.lang] || c.name?.en || c.id);
        return `<p class="tiny muted" style="margin-top:-4px">${t('saCohortSub', { n: sa.count })}</p>` + comps.filter(c => sa.avg[c.id] != null).sort((x, y) => sa.avg[x.id] - sa.avg[y.id]).map(c => `<div class="sc-row ${sa.avg[c.id] < 3.1 ? 'potential' : sa.avg[c.id] > 3.9 ? 'strength' : ''}"><span>${esc(nm(c))}</span><div class="sc-bar"><i style="width:${((sa.avg[c.id] - 1) / 4 * 100).toFixed(0)}%"></i></div><b>${sa.avg[c.id].toFixed(1)}</b></div>`).join('');
      })()}</div>
      <div class="card"><h3>${t('liveServer')}</h3><div class="row wrap" style="gap:26px"><div class="kpi"><b>${d.live.learners}</b><span>${t('kpiLearners')}</span></div><div class="kpi"><b>${d.live.missionsCompleted}</b><span>${t('missionsDone')}</span></div><div class="kpi"><b>${d.live.simulationsFinished}</b><span>${t('simsFinished')}</span></div></div>
        <div class="row wrap" style="gap:26px;margin-top:12px"><div class="kpi"><b>${d.live.avgRating ?? '—'}${d.live.avgRating ? '<span class="small muted"> / 5</span>' : ''}</b><span>${t('liveRating')} (${d.live.ratings || 0})</span></div><div class="kpi"><b>${d.live.avgMinutes ?? '—'}</b><span>${t('liveMinutes')}</span></div></div>
        ${d.live.comments?.length ? `<div style="margin-top:12px"><div class="upper">${t('liveComments')}</div>${d.live.comments.map(c => `<div style="padding:6px 0;border-bottom:1px solid var(--line)"><div class="small">“${esc(c.text)}”</div><div class="tiny gold">${'★'.repeat(c.rating)}${'☆'.repeat(5 - c.rating)} <span class="muted">· ${esc(c.mission || '')}</span></div></div>`).join('')}</div>` : ''}
        ${d.live.lowest?.length ? `<div class="small" style="margin-top:12px"><div class="upper">${t('lowestRated')}</div>${d.live.lowest.map(([id, avg, n]) => `<div class="row" style="justify-content:space-between"><span>${esc(id)}</span><b>${avg} ★ <span class="tiny muted">(${n})</span></b></div>`).join('')}</div>` : ''}
        ${d.live.topMissions.length ? `<div class="small" style="margin-top:12px">${d.live.topMissions.map(([id, n]) => `<div class="row" style="justify-content:space-between"><span>${esc(id)}</span><b>${n}</b></div>`).join('')}</div>` : `<p class="small muted" style="margin-top:10px">${t('noLiveYet')}</p>`}</div>
    </div>`;
}

function depthsEditor(app) {
  const ds = structuredClone(A.work.depths || [{ depth: 1, cap: 100, multiplier: 1, title: { en: 'Journey' } }]);
  const row = (d, i) => `<div class="form-grid" style="grid-template-columns:60px 1fr 1fr 90px 90px;align-items:end;margin-bottom:8px" data-i="${i}">
    <div class="field"><label>${t('depth')}</label><input class="input" value="${d.depth}" readonly></div>
    <div class="field"><label>${t('title')} · EN</label><input class="input" name="en_${i}" value="${esc(tr(d.title))}"></div>
    <div class="field"><label>${t('title')} · CZ</label><input class="input" name="cs_${i}" value="${esc(tr(d.title, 'cs'))}"></div>
    <div class="field"><label>${t('capShort')} %</label><input class="input" type="number" min="1" max="100" name="cap_${i}" value="${d.cap}"></div>
    <div class="field"><label>×</label><input class="input" type="number" step="0.1" min="0.1" name="mul_${i}" value="${d.multiplier}"></div></div>`;
  const m = modal(`<form id="df"><div class="modal-body"><h2>${t('depthsCaps')}</h2><p class="small muted">${t('depthsIntro')}</p><div id="drows">${ds.map(row).join('')}</div>
    <button type="button" class="btn ghost sm" data-add>${icon('plus', 'sm')} ${t('addDepth')}</button></div>
    <div class="modal-foot"><button type="button" class="btn" data-close>${t('cancel')}</button><button class="btn primary">${t('apply')}</button></div></form>`, { wide: true });
  m.el.querySelector('[data-add]').onclick = () => { ds.push({ depth: ds.length + 1, cap: 100, multiplier: ds.length + 1, title: { en: 'New depth' } }); m.el.querySelector('#drows').innerHTML = ds.map(row).join(''); };
  m.el.querySelector('#df').onsubmit = e => {
    e.preventDefault(); const d = readForm(e.target);
    A.work.depths = ds.map((x, i) => ({ depth: x.depth, cap: +d['cap_' + i] || 100, multiplier: +d['mul_' + i] || 1, title: { en: d['en_' + i] || x.title.en, ...(d['cs_' + i] ? { cs: d['cs_' + i] } : {}) } }));
    A.dirty = true; m.close(); content(app);
  };
}

// ---------------------------------------------------------------- users & tasks
async function users(app) {
  shell(app, `<div class="empty">${t('loading')}</div>`);
  let d;
  try { d = await api('/api/admin/users'); } catch { return; }
  const j = A.work || {};
  const R = ['reputation', 'budget', 'productivity'];
  const RC = S.data.settings.resources.colors;
  const inTwoDays = new Date(Date.now() + 2 * 864e5); inTwoDays.setMinutes(0, 0, 0);
  const local = dt => new Date(dt.getTime() - dt.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
  const ago = ts => { if (!ts) return '—'; const m = Math.round((Date.now() / 1000 - ts) / 60); return m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d`; };
  $('#adm', app).innerHTML = `<p class="small muted">${t('usersIntro')}</p>
    <div class="grid" style="grid-template-columns:minmax(0,1.3fr) minmax(320px,1fr);align-items:start">
      <div class="stack">
        <div class="card"><h3>${t('kpiLearners')} (${d.users.length})</h3>
          ${d.users.length ? `<div style="overflow-x:auto"><table class="small" style="width:100%;border-collapse:collapse"><thead><tr class="muted" style="text-align:left"><th style="padding:6px">${t('colUser')}</th><th>${t('level')}</th><th>XP</th><th>🔥</th><th>${t('colRes')}</th><th>${t('openTasksLower')}</th><th>${t('lastSeen')}</th><th></th></tr></thead><tbody>
          ${d.users.map(u => `<tr style="border-top:1px solid var(--line)"><td style="padding:8px 6px"><b>${esc(u.name)}</b><div class="tiny muted">@${esc(u.id)}</div></td><td>${u.level}</td><td>${u.xp}</td><td>${u.streak}</td>
            <td>${R.map(r => `<span style="color:${RC[r]};font-weight:700">${u.res?.[r] ?? '—'}</span>`).join(' / ')}</td><td>${u.openTasks}</td><td class="muted">${ago(u.lastSeen)}</td><td><button class="btn sm" data-grant="${esc(u.id)}">${icon('crown', 'sm')} ${t('setLevel')}</button></td></tr>`).join('')}</tbody></table></div>` : `<p class="muted small">${t('noUsers')}</p>`}</div>
        <div class="card"><h3>${t('allTasks')}</h3>
          ${d.tasks.length ? d.tasks.map(x => `<div class="row" style="padding:10px 0;border-top:1px solid var(--line);align-items:flex-start">
            <span class="chip ${x.state === 'done' ? 'mint' : x.state === 'missed' ? 'red' : 'gold'}" style="flex:none">${t('state_' + x.state)}</span>
            <div style="flex:1;min-width:0"><b class="small">${esc(x.title)}</b><div class="tiny muted">${esc(x.userName)} · ${t('deadline')}: ${new Date(x.deadline).toLocaleString(S.lang)}${x.mission ? ` · ${icon('book', 'sm')} ${esc(x.mission)}` : ''}</div>${x.note ? `<div class="tiny" style="margin-top:4px">“${esc(x.note)}”</div>` : ''}</div>
            <button class="icon-btn" data-del="${x.id}" aria-label="${t('deleteTask')}">${icon('trash', 'sm')}</button></div>`).join('') : `<p class="small muted">—</p>`}</div>
      </div>
      <form class="card stack" id="tf"><h3>${t('assignTask')}</h3>
        <div class="field"><label>${t('selectUsers')}</label><div class="stack" style="gap:6px;max-height:180px;overflow:auto">${d.users.length ? d.users.map(u => `<label class="check" style="padding:8px 10px"><input type="checkbox" name="u_${u.id}"><span>${esc(u.name)} <span class="tiny muted">@${esc(u.id)}</span></span></label>`).join('') : `<span class="small muted">${t('noUsers')}</span>`}</div></div>
        <div class="field"><label for="tt">${t('taskTitle')}</label><input id="tt" class="input" name="title" required placeholder="e.g. Meet your HR Business Partner this week"></div>
        <div class="field"><label for="td">${t('taskDesc')}</label><textarea id="td" class="textarea" name="description" rows="3"></textarea></div>
        <div class="field"><label for="tdl">${t('taskDeadline')}</label><input id="tdl" class="input" type="datetime-local" name="deadline" required value="${local(inTwoDays)}"></div>
        <div class="field"><label>${t('linkMission')}</label><select class="select" name="mission"><option value="">— ${t('noneLinked')} —</option>${(j.missions || []).map(m => `<option value="${m.id}">${esc(tr(m.title))}</option>`).join('')}</select></div>
        <div class="field"><label>${t('taskReward')}</label><div class="row wrap"><label class="row small" style="gap:6px">XP <input class="input" type="number" min="0" name="r_xp" value="50" style="width:80px"></label>${R.map(r => `<label class="row small" style="gap:6px;color:${RC[r]}">${t('m_' + r)} <input class="input" type="number" min="0" max="20" name="r_${r}" value="${r === 'reputation' ? 3 : 0}" style="width:70px"></label>`).join('')}</div></div>
        <div class="field"><label>${t('taskPenalty')}</label><div class="row wrap">${R.map(r => `<label class="row small" style="gap:6px;color:${RC[r]}">${t('m_' + r)} <input class="input" type="number" min="0" max="20" name="p_${r}" value="${r === 'reputation' ? 3 : 0}" style="width:70px"></label>`).join('')}</div></div>
        <div id="terr" class="small red" role="alert"></div>
        <button class="btn primary" ${d.users.length ? '' : 'disabled'}>${icon('send', 'sm')} ${t('assign')}</button></form>
    </div>`;
  $('#tf', app).onsubmit = async e => {
    e.preventDefault();
    const f = readForm(e.target);
    const body = {
      userIds: Object.keys(f).filter(k => k.startsWith('u_') && f[k]).map(k => k.slice(2)),
      title: f.title, description: f.description, mission: f.mission || null,
      deadline: new Date(f.deadline).toISOString(),
      reward: { xp: +f.r_xp || 0, ...Object.fromEntries(R.map(r => [r, +f['r_' + r] || 0]).filter(([, v]) => v)) },
      penalty: Object.fromEntries(R.map(r => [r, +f['p_' + r] || 0]).filter(([, v]) => v)),
    };
    try { await api('/api/admin/tasks', { method: 'POST', body: JSON.stringify(body) }); toast(t('taskAssigned')); users(app); }
    catch (err) { $('#terr', app).textContent = err.message; }
  };
  $$('[data-grant]', app).forEach(b => { b.onclick = () => levelModal(app, d.users.find(u => u.id === b.dataset.grant)); });
  $$('[data-del]', app).forEach(b => { b.onclick = async () => { if (!confirm(t('confirmDelete'))) return; await api(`/api/admin/tasks/${b.dataset.del}/delete`, { method: 'POST', body: '{}' }); users(app); }; });
}

function levelModal(app, u) {
  const st = A.state.settings; const lv = st.levels;
  const xpAt = n => Math.round(lv.a * (n - 1) ** 2 + lv.b * (n - 1));
  const rankAt = n => tr([...lv.ranks].reverse().find(r => n >= r.level)?.title, S.lang);
  const ds = (A.work?.depths || []);
  const m = modal(`<form id="gf"><div class="modal-body"><h2>${t('setLevel')}: ${esc(u.name)}</h2><p class="small muted">${t('setLevelIntro', { level: u.level, xp: u.xp })}</p>
      <div class="field"><label for="gl">${t('level')}</label><select id="gl" class="select" name="level"><option value="">— ${t('keepLevel')} —</option>${Array.from({ length: lv.max }, (_, i) => i + 1).map(n => `<option value="${n}" ${n === u.level ? 'selected' : ''}>${n} · ${esc(rankAt(n))} (${xpAt(n)} XP)</option>`).join('')}</select></div>
      <div class="field" style="margin-top:12px"><label for="gd">${t('openDepth')}</label><select id="gd" class="select" name="depth"><option value="">— ${t('keepDepth')} —</option>${ds.map(d => `<option value="${d.depth}" ${d.depth === u.depthOverride ? 'selected' : ''}>${t('depth')} ${d.depth} · ${esc(tr(d.title, S.lang))} (${t('capShort')} ${d.cap}%)</option>`).join('')}</select><span class="tiny muted">${t('openDepthHint')}</span></div>
    </div><div class="modal-foot"><button type="button" class="btn" data-close>${t('cancel')}</button><button class="btn primary">${icon('check', 'sm')} ${t('apply')}</button></div></form>`);
  m.el.querySelector('#gf').onsubmit = async e => {
    e.preventDefault(); const f = readForm(e.target);
    if (!f.level && !f.depth) return m.close();
    try { await api(`/api/admin/users/${encodeURIComponent(u.id)}/grant`, { method: 'POST', body: JSON.stringify({ level: +f.level || null, depth: +f.depth || null }) }); toast(t('levelSet')); m.close(); users(app); }
    catch (err) { toast(err.message); }
  };
}
