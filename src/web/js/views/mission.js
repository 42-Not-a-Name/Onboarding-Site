import { S, L, mission, topic, missionsOf, missionState, lesson, resource, xpFor, minutesOf, done, completeMission, save, lockReasons, recommended, missingLang, gainsFor, RES, RES_ICON, resText, cap, depthOf, canRetake, retakeGains } from '../state.js';
import { t } from '../i18n.js';
import { icon, TYPE_ICON } from '../icons.js';
import { esc, md, $, $$, rewardOverlay, mentorAvatar, gainChips, resBar, reasonText, shuffled, modal } from '../ui.js';
import { go } from '../app.js';
import { difficulty } from './journey.js';
import { askMentor } from './mentor.js';
import { autoCompleteFor } from '../tasks.js';
import { selfCheckMission } from '../selfcheck.js';

// ---------------------------------------------------------------- narration engine
function splitSentences(text) { return (text.match(/[^.!?]+[.!?]+["”]?|\S[^.!?]*$/g) || [text]).map(s => s.trim()).filter(Boolean); }

function playlist(les) {
  const items = [];
  les.slides.forEach((s, si) => {
    const sents = s.narration.flatMap(splitSentences);
    // the narrator reads "speech" (pronunciation hints applied) where the script has it
    const said = s.speech ? s.speech.flatMap(splitSentences) : null;
    const say = said && said.length === sents.length ? said : sents;
    const span = s.end != null && s.start != null ? s.end - s.start : null;
    const words = sents.reduce((a, x) => a + x.split(/\s+/).length, 0) || 1;
    sents.forEach((x, k) => {
      const w = x.split(/\s+/).length;
      items.push({ slide: si, text: x, say: say[k], dur: span ? span * w / words : w / 2.6 });
    });
    if (!sents.length) items.push({ slide: si, text: '', dur: 4 });
  });
  let acc = 0; items.forEach(it => { it.at = acc; acc += it.dur; });
  return { items, total: acc, lang: les.lang || 'en' };
}

function fmt(sec) { sec = Math.max(0, Math.round(sec)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; }

// Browser text-to-speech. Voices load asynchronously (Chrome returns [] at first), some devices
// have no voice for a language (e.g. Czech), and Chrome can drop an utterance that is spoken right
// after cancel() or garbage-collected before it ends – all handled here.
let voicesReady = null;
function loadVoices() {
  if (!('speechSynthesis' in window)) return Promise.resolve([]);
  const now = speechSynthesis.getVoices();
  if (now.length) return Promise.resolve(now);
  voicesReady ||= new Promise(res => {
    const done = () => res(speechSynthesis.getVoices());
    speechSynthesis.addEventListener?.('voiceschanged', done, { once: true });
    setTimeout(done, 1500);
  });
  return voicesReady;
}
export function pickVoice(voices, lang) {
  const want = lang === 'cs' ? /^cs/i : /^en/i;
  const pool = voices.filter(v => want.test(v.lang));
  if (!pool.length) return null;
  const score = v => (/natural|online|neural/i.test(v.name) ? 4 : 0) + (/google|microsoft|apple|siri/i.test(v.name) ? 2 : 0)
    + (lang === 'en' && /en[-_]GB/i.test(v.lang) ? 1 : 0) + (v.localService ? 0 : 1);
  return pool.sort((a, b) => score(b) - score(a))[0];
}

/** Explains a silent narrator and offers the other language's recording when that helps. */
function ttsNote(root, nar, les) {
  const box = root.querySelector('#ttsnote'); if (!box) return;
  const msg = nar.note();
  const canEn = les.lang === 'cs' && les.en && nar.status === 'nolang';
  const canCs = les.lang === 'en' && S.lang === 'cs' && S.data.lessons?.[les.slug]?.cs && S.p.settings.lessonAudio === 'en';
  const html = msg || canCs ? `${icon('info', 'sm')} <span>${esc(msg || t('ttsUsingEnglish'))}</span>${canEn ? ` <button class="btn sm" data-tts="en">${t('ttsUseEnglish')}</button>` : ''}${canCs ? ` <button class="btn sm" data-tts="cs">${t('ttsUseCzech')}</button>` : ''}${!nar.voiceOn && nar.supported ? ` <button class="btn sm" data-tts="on">${icon('volume', 'sm')} ${t('ttsTurnOn')}</button>` : ''}` : '';
  if (box.dataset.html === html) return;
  box.dataset.html = html; box.innerHTML = html; box.hidden = !html;
  box.querySelectorAll('[data-tts]').forEach(b => {
    b.onclick = () => {
      const k = b.dataset.tts;
      if (k === 'on') { nar.setVoice(true); root.querySelector('[data-p="voice"]').innerHTML = icon('volume'); return; }
      S.p.settings.lessonAudio = k === 'en' ? 'en' : 'auto'; save(); nar.destroy(); go(location.hash);
    };
  });
}

class Narrator {
  constructor(list, onUpdate) {
    this.list = list; this.onUpdate = onUpdate; this.i = 0; this.playing = false; this.rate = 1;
    this.supported = 'speechSynthesis' in window;
    this.voiceOn = S.p.settings.voice !== false && this.supported; this.timer = null; this.maxSeen = 0;
    this.voice = null; this.status = this.supported ? 'loading' : 'unsupported'; this.u = null; this.token = 0;
    loadVoices().then(vs => {
      this.voice = pickVoice(vs, this.list.lang || 'en');
      this.status = !this.supported ? 'unsupported' : !vs.length ? 'novoices' : this.voice ? 'ok' : 'nolang';
      this.onUpdate();
    });
  }
  get cur() { return this.list.items[this.i]; }
  get speaking() { return this.voiceOn && this.status !== 'unsupported' && this.status !== 'novoices'; }
  play() {
    if (this.i >= this.list.items.length) this.i = 0;
    this.playing = true;
    if (this.supported) { try { speechSynthesis.resume(); } catch { /* ignore */ } }
    this.speak(); this.onUpdate();
  }
  stopVoice() {
    this.token++; // ignore late events of the utterance we are dropping
    if (this.u) { this.u.onend = this.u.onerror = null; this.u = null; }
    if (this.supported && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel();
  }
  pause() { this.playing = false; clearTimeout(this.timer); this.stopVoice(); this.onUpdate(); }
  toggle() { this.playing ? this.pause() : this.play(); }
  seek(i) { const was = this.playing; this.pause(); this.i = Math.max(0, Math.min(this.list.items.length - 1, i)); this.onUpdate(); if (was) this.play(); }
  seekTime(sec) { const idx = this.list.items.findIndex(it => it.at + it.dur > sec); this.seek(idx < 0 ? this.list.items.length - 1 : idx); }
  setVoice(on) { this.voiceOn = on; S.p.settings.voice = on; save(); if (this.playing) { this.pause(); this.play(); } else this.onUpdate(); }
  speak() {
    clearTimeout(this.timer);
    const hadSpeech = this.supported && (speechSynthesis.speaking || speechSynthesis.pending);
    this.stopVoice();
    const it = this.cur; if (!it) { this.playing = false; this.onUpdate(); return; }
    this.maxSeen = Math.max(this.maxSeen, this.i);
    const token = this.token;
    const advance = () => {
      if (!this.playing || token !== this.token) return;
      this.i++; this.onUpdate();
      if (this.i >= this.list.items.length) { this.playing = false; this.maxSeen = this.list.items.length; this.onUpdate(); return; }
      this.speak();
    };
    if (!this.speaking || !it.text) { this.timer = setTimeout(advance, it.dur * 1000 / this.rate); return; }
    const u = new SpeechSynthesisUtterance(it.say || it.text);
    u.lang = this.list.lang === 'cs' ? 'cs-CZ' : 'en-GB'; u.rate = this.rate;
    if (this.voice) { u.voice = this.voice; u.lang = this.voice.lang; }
    let ended = false;
    const finish = () => { if (ended || token !== this.token) return; ended = true; clearTimeout(this.timer); advance(); };
    u.onend = finish;
    u.onerror = e => {
      if (ended || token !== this.token) return;
      if (e.error === 'interrupted' || e.error === 'canceled') return; // our own cancel()
      ended = true; clearTimeout(this.timer);
      this.status = e.error === 'not-allowed' ? 'blocked' : 'failed'; this.onUpdate();
      this.timer = setTimeout(advance, it.dur * 1000 / this.rate); // keep the lesson moving with subtitles
    };
    this.u = u; // keep a reference – Chrome may otherwise drop onend
    // Chrome skips an utterance spoken in the same tick as cancel(); wait a moment after a cancel
    setTimeout(() => { if (token === this.token && this.playing) speechSynthesis.speak(u); }, hadSpeech ? 120 : 0);
    // safety net if the browser never fires onend
    this.timer = setTimeout(() => { if (!ended && token === this.token) { ended = true; this.stopVoice(); this.token = token; advance(); } },
      (Math.max(it.dur, (it.say || it.text).split(/\s+/).length / 2.2) * 1.8 + 3) * 1000 / this.rate);
  }
  /** Why the voice is silent, if it is ('' when everything works). */
  note() {
    if (!this.voiceOn) return t('ttsOff');
    return { unsupported: t('ttsUnsupported'), novoices: t('ttsNoVoices'), nolang: this.list.lang === 'cs' ? t('ttsNoCzech') : t('ttsNoEnglish'),
      blocked: t('ttsBlocked'), failed: t('ttsFailed') }[this.status] || '';
  }
  progress() { const it = this.cur; return it ? it.at / this.list.total : 1; }
  finished() { return this.maxSeen >= this.list.items.length - 1; }
  destroy() { this.pause(); }
}

// ---------------------------------------------------------------- summary sheet (learning module)
// The "Shrnutí" decks from Slack are one infographic; each slide highlights a part of it.
// Step 0 shows the whole sheet, the next steps dim everything except the highlighted part.
function summarySheet(les, { id = 'ss', step = 0 } = {}) {
  const sm = les.summary;
  return `<div class="ss" id="${id}" data-step="${step}">
    <div class="ss-stage" style="aspect-ratio:${sm.ratio}"><img src="/${sm.image}" alt="${esc(t('summarySheet'))}: ${esc(les.title)}" loading="lazy"><div class="ss-focus" hidden></div></div>
    <div class="ss-steps" role="tablist">${sm.steps.map((st, i) => `<button role="tab" data-ss="${i}" class="${i === step ? 'on' : ''}">${i === 0 ? t('overview') : `0${i}`}</button>`).join('')}
      <button class="icon-btn ss-zoom" data-ss-zoom aria-label="${t('enlarge')}">${icon('expand', 'sm')}</button></div>
    ${sm.lang && sm.lang !== S.lang ? `<p class="tiny muted" style="margin:6px 0 0">${icon('globe', 'sm')} ${t('summaryInCzech')}</p>` : ''}</div>`;
}
function showStep(box, les, i) {
  const st = les.summary.steps[i]; const f = box.querySelector('.ss-focus');
  box.dataset.step = i;
  box.querySelectorAll('[data-ss]').forEach(b => b.classList.toggle('on', +b.dataset.ss === i));
  if (!st) { f.hidden = true; return; }
  f.hidden = false; Object.assign(f.style, { left: st.x * 100 + '%', top: st.y * 100 + '%', width: st.w * 100 + '%', height: st.h * 100 + '%' });
}
function bindSummary(root, onStep) {
  root.querySelectorAll('.ss').forEach(box => {
    const slug = box.closest('[data-lesson]')?.dataset.lesson;
    const les = (slug && lesson(slug)) || box._les; if (!les?.summary) return;
    box.querySelectorAll('[data-ss]').forEach(b => { b.onclick = () => { showStep(box, les, +b.dataset.ss); onStep?.(+b.dataset.ss); }; });
    box.querySelector('[data-ss-zoom]').onclick = () => { const m = modal(`<div class="modal-body"><img src="/${les.summary.image}" alt="" style="width:100%;border-radius:12px"></div><div class="modal-foot"><button class="btn" data-close>${t('close')}</button></div>`, { wide: true }); void m; };
    showStep(box, les, +box.dataset.step || 0);
  });
}
function learningModule(les, ctx) {
  // step 0 = overview with the lesson intro; step k = part k of the sheet with the matching part of the commentary
  const n = les.summary.steps.length;
  ctx.seen = new Set([0]); ctx.total = n;
  const text = i => { const s = les.slides[Math.min(i, les.slides.length - 1)]; return s ? `<h3 style="margin:0 0 6px">${esc(s.title)}</h3>${s.narration.map(p => `<p>${esc(p)}</p>`).join('')}` : ''; };
  const html = `<div class="module" data-lesson="${esc(les.slug)}">${summarySheet(les, { id: 'ss-main' })}<div class="card flat module-text" id="mtext" style="margin-top:14px">${text(0)}</div>
    <div class="row" style="justify-content:space-between;margin-top:10px"><button class="btn ghost sm" data-mstep="-1">${icon('chevLeft', 'sm')} ${t('previous')}</button><span class="small muted" id="mcount">1 / ${n}</span><button class="btn sm" data-mstep="1">${t('next')} ${icon('chevRight', 'sm')}</button></div></div>`;
  return { html, bind(root) {
    const box = root.querySelector('#ss-main');
    const go = i => { i = Math.max(0, Math.min(n - 1, i)); showStep(box, les, i); ctx.seen.add(i); root.querySelector('#mtext').innerHTML = text(i); root.querySelector('#mcount').textContent = `${i + 1} / ${n}`; ctx.update(); };
    box.querySelectorAll('[data-ss]').forEach(b => { b.onclick = () => go(+b.dataset.ss); });
    root.querySelectorAll('[data-mstep]').forEach(b => { b.onclick = () => go((+box.dataset.step || 0) + +b.dataset.mstep); });
  }, ready: () => ctx.seen.size >= ctx.total, progress: () => ctx.seen.size / ctx.total };
}

// ---------------------------------------------------------------- content variants
// Slide content as it was on the deck: bullet lists, or – for decks built from small
// ALL-CAPS headed boxes ("DEFINE THE SITUATION" + questions) – a grid of those boxes.
const isCaps = b => !b.bullet && b.text.length < 48 && b.text === b.text.toUpperCase() && /\p{Lu}/u.test(b.text);
const li = text => `<li>${md(text.length > 160 ? text.slice(0, 157) + '…' : text).replace(/^<p>|<\/p>$/g, '')}</li>`;
function slideBody(s) {
  const blocks = s.blocks.filter(b => b.text.trim() && b.text.trim().toLowerCase() !== (s.title || '').trim().toLowerCase());
  if (blocks.filter(isCaps).length >= 2) {
    const groups = [];
    for (const b of blocks) { if (isCaps(b)) groups.push({ h: b.text, items: [] }); else if (groups.length) groups.at(-1).items.push(b.text); }
    return `<div class="s-body s-groups">${groups.slice(0, 6).map(g => `<div class="s-group"><b>${esc(g.h)}</b><ul>${g.items.slice(0, 5).map(li).join('')}</ul></div>`).join('')}</div>`;
  }
  const items = blocks.filter(b => !isHeading(b));
  return `<div class="s-body"><ul>${(items.length ? items : blocks).slice(0, 10).map(b => li(b.text)).join('')}</ul></div>`;
}
/** Shrinks the slide text until it fits the 16:9 stage (decks vary a lot in how much text they hold). */
function fitSlide(slide) {
  const body = slide?.querySelector('.s-body'); if (!body) return;
  let k = 1; slide.style.setProperty('--fit', k);
  const room = () => slide.clientHeight - body.offsetTop - slide.clientHeight * 0.05;
  for (let n = 0; n < 8 && body.scrollHeight > room() && k > 0.55; n++) { k -= 0.06; slide.style.setProperty('--fit', k.toFixed(2)); }
}
function isHeading(b) { return !b.bullet && b.text.length < 48 && !/[.:]$/.test(b.text) && b.text.split(' ').length <= 6; }
function keyPoints(slide) {
  const out = []; let open = false;
  for (const b of slide.blocks) {
    if (isHeading(b)) { if (open) { out.push('</ul>'); open = false; } out.push(`<h4>${esc(b.text)}</h4>`); continue; }
    if (!open) { out.push('<ul>'); open = true; }
    out.push(`<li>${md(b.text).replace(/^<p>|<\/p>$/g, '')}</li>`);
  }
  if (open) out.push('</ul>');
  return out.join('');
}

function needIngest() { return `<div class="lock-box">${icon('info', 'sm')} ${t('needIngest')}</div>`; }

function articleFromLesson(les, ctx) {
  const slides = les.slides.filter((s, i) => i > 0 || s.narration.length);
  ctx.total = slides.length; ctx.seen = new Set([0]);
  const html = slides.map((s, i) => `<div class="acc ${i === 0 ? 'open seen' : ''}" data-i="${i}">
      <button aria-expanded="${i === 0}"><span class="num">${i + 1}</span>${esc(s.title)}${icon('chevDown', 'chev')}</button>
      <div class="acc-body">${s.narration.map(p => `<p>${esc(p)}</p>`).join('')}${s.blocks.length ? `<div class="keypoints"><div class="upper">${t('keyPoints')}</div>${keyPoints(s)}</div>` : ''}</div></div>`).join('');
  return accordion(html, ctx);
}

function accordion(html, ctx) {
  return { html, bind(root) {
    $$('.acc', root).forEach(a => {
      a.querySelector('button').onclick = () => {
        const open = !a.classList.contains('open');
        a.classList.toggle('open', open); a.querySelector('button').setAttribute('aria-expanded', open);
        if (open) { a.classList.add('seen'); ctx.seen.add(+a.dataset.i); ctx.update(); }
      };
    });
  }, ready: () => ctx.seen.size >= ctx.total, progress: () => ctx.seen.size / ctx.total };
}

function articleAuthored(m, ctx) {
  const body = L(m.body);
  const parts = body.split(/\n(?=## )/);
  ctx.total = parts.length; ctx.seen = new Set([0]);
  const html = parts.map((p, i) => {
    const title = (p.match(/^## (.+)/) || [, t('introduction')])[1];
    return `<div class="acc ${i === 0 ? 'open seen' : ''}" data-i="${i}"><button aria-expanded="${i === 0}"><span class="num">${i + 1}</span>${esc(title)}${icon('chevDown', 'chev')}</button>
      <div class="acc-body md">${md(p.replace(/^## .+\n?/, ''))}</div></div>`;
  }).join('');
  return accordion(html, ctx);
}

function videoPlayer(les, ctx) {
  const pl = playlist(les);
  const html = `<div class="player" id="player">
    <div class="stage" id="stage" aria-live="off"></div>
    <div class="controls">
      <button class="icon-btn play" data-p="toggle" aria-label="${t('play')}">${icon('play')}</button>
      <button class="icon-btn" data-p="prev" aria-label="${t('prevSlide')}">${icon('back')}</button>
      <button class="icon-btn" data-p="next" aria-label="${t('nextSlide')}">${icon('fwd')}</button>
      <div class="scrub" id="scrub" role="slider" aria-label="${t('seek')}" tabindex="0" aria-valuemin="0" aria-valuemax="100">${les.slides.slice(1).map(s => `<b style="left:${(100 * (pl.items.find(it => it.slide === les.slides.indexOf(s))?.at || 0) / pl.total).toFixed(1)}%"></b>`).join('')}<i></i></div>
      <span class="time" id="time"></span>
      <button class="icon-btn" data-p="cc" aria-label="${t('captions')}" aria-pressed="${S.p.settings.captions}">${icon('cc')}</button>
      <button class="icon-btn" data-p="voice" aria-label="${t('voice')}" aria-pressed="${S.p.settings.voice}">${icon(S.p.settings.voice ? 'volume' : 'mute')}</button>
      <button class="icon-btn" data-p="rate" aria-label="${t('speed')}"><span class="tiny" style="font-weight:800">1×</span></button>
    </div></div>
    <p class="tiny muted" style="margin-top:8px">${icon('info', 'sm')} ${t('ttsNote')}</p>
    <div class="tts-note" id="ttsnote" hidden></div>
    <details style="margin-top:10px"><summary class="small" style="cursor:pointer;color:var(--mint)">${t('fullTranscript')}</summary><div class="transcript small" style="margin-top:8px">${les.slides.map(s => `<h4>${esc(s.title)}</h4><p>${s.narration.map(esc).join(' ')}</p>`).join('')}</div></details>`;
  let nar;
  return { html, bind(root) {
    const stage = $('#stage', root), time = $('#time', root), scrub = $('#scrub', root);
    let shownSlide = -1;
    const drawSlide = si => {
      const s = les.slides[si];
      const cover = si === 0;
      stage.innerHTML = `<div class="slide ${cover ? 'cover' : ''}"><div class="s-kicker">${esc(cover ? t('lesson') : `${si} / ${les.slides.length - 1}`)}</div><div class="s-title">${esc(cover ? les.title : s.title)}</div>
        ${cover ? `<div class="muted" style="font-size:clamp(12px,2cqw,17px)">${esc(les.targetGroup || '')}</div>` : slideBody(s)}
        <svg class="s-art" viewBox="0 0 200 200"><rect x="26" y="26" width="148" height="148" rx="16" fill="none" stroke="#78FAAE" stroke-opacity=".35" stroke-width="2"/><rect x="56" y="56" width="88" height="88" rx="10" fill="none" stroke="#78FAAE" stroke-opacity=".22" stroke-width="2"/></svg></div>
        <div class="captions" id="cap"></div>`;
      shownSlide = si;
      fitSlide(stage.querySelector('.slide'));
    };
    const update = () => {
      const it = nar.cur || nar.list.items[nar.list.items.length - 1];
      if (it.slide !== shownSlide) drawSlide(it.slide);
      const cap = $('#cap', stage);
      if (cap) cap.innerHTML = S.p.settings.captions && it.text && nar.playing ? `<span>${esc(it.text)}</span>` : '';
      const pct = nar.i >= nar.list.items.length ? 100 : 100 * nar.progress();
      scrub.querySelector('i').style.width = pct + '%'; scrub.setAttribute('aria-valuenow', Math.round(pct));
      time.textContent = `${fmt((nar.cur || { at: nar.list.total }).at)} / ${fmt(pl.total)}`;
      root.querySelector('[data-p="toggle"]').innerHTML = icon(nar.playing ? 'pause' : 'play');
      root.querySelector('[data-p="toggle"]').setAttribute('aria-label', nar.playing ? t('pause') : t('play'));
      ttsNote(root, nar, les);
      ctx.update();
    };
    nar = new Narrator(pl, update); ctx.nar = nar;
    drawSlide(0); update();
    root.querySelector('[data-p="toggle"]').onclick = () => nar.toggle();
    root.querySelector('[data-p="prev"]').onclick = () => { const s = Math.max(0, (nar.cur?.slide ?? 0) - 1); nar.seek(pl.items.findIndex(it => it.slide === s)); };
    root.querySelector('[data-p="next"]').onclick = () => { const s = (nar.cur?.slide ?? 0) + 1; const idx = pl.items.findIndex(it => it.slide === s); if (idx >= 0) nar.seek(idx); };
    root.querySelector('[data-p="cc"]').onclick = e => { S.p.settings.captions = !S.p.settings.captions; save(); e.currentTarget.setAttribute('aria-pressed', S.p.settings.captions); update(); };
    root.querySelector('[data-p="voice"]').onclick = e => { nar.setVoice(!nar.voiceOn); e.currentTarget.innerHTML = icon(nar.voiceOn ? 'volume' : 'mute'); };
    root.querySelector('[data-p="rate"]').onclick = e => { nar.rate = nar.rate >= 1.5 ? 0.75 : nar.rate + 0.25; e.currentTarget.innerHTML = `<span class="tiny" style="font-weight:800">${nar.rate}×</span>`; if (nar.playing) { nar.pause(); nar.play(); } };
    scrub.onclick = e => { const r = scrub.getBoundingClientRect(); nar.seekTime(pl.total * (e.clientX - r.left) / r.width); };
    scrub.onkeydown = e => { if (e.key === 'ArrowRight') nar.seek(nar.i + 1); if (e.key === 'ArrowLeft') nar.seek(nar.i - 1); };
  }, ready: () => nar?.finished(), progress: () => nar ? Math.min(1, (nar.maxSeen + 1) / nar.list.items.length) : 0, destroy: () => nar?.destroy() };
}

function audioPlayer(les, ctx, tp) {
  const pl = playlist(les);
  let k = 0;
  const transcript = les.slides.map((s, si) => `<h4>${esc(s.title)}</h4><p>${pl.items.map((it, i) => it.slide === si && it.text ? `<span class="sent" data-i="${i}">${esc(it.text)}</span> ` : '').join('')}</p>`).join('');
  void k;
  const html = `<div class="card flat podcast" id="pod">
      <div class="cover-art"><div style="text-align:center"><div class="wave">${Array.from({ length: 9 }, (_, i) => `<i style="animation-delay:${(i * 97) % 600}ms"></i>`).join('')}</div><div class="upper" style="margin-top:14px;color:${tp.accent}">LeadQuest ${t('podcast')}</div></div></div>
      <div><div class="upper">${t('nowPlaying')}</div><h2 style="margin:4px 0 2px">${esc(les.title)}</h2><p class="small muted">${esc(les.targetGroup)} · ${fmt(pl.total)}</p>
        <div class="row" style="margin:14px 0 10px"><button class="btn primary" data-p="toggle">${icon('play')} ${t('play')}</button>
        <button class="icon-btn" data-p="back15" aria-label="${t('prevSentence')}">${icon('back')}</button><button class="icon-btn" data-p="fwd15" aria-label="${t('nextSentence')}">${icon('fwd')}</button>
        <button class="icon-btn" data-p="voice" aria-label="${t('voice')}">${icon(S.p.settings.voice ? 'volume' : 'mute')}</button>
        <button class="icon-btn" data-p="rate" aria-label="${t('speed')}"><span class="tiny" style="font-weight:800">1×</span></button></div>
        <div class="row"><div class="scrub" id="scrub" style="flex:1"><i></i></div><span class="time" id="time"></span></div>
        <p class="tiny muted" style="margin:8px 0 0">${icon('info', 'sm')} ${t('ttsNote')}</p><div class="tts-note" id="ttsnote" hidden></div></div></div>
    <div class="card" style="margin-top:16px"><div class="card-head"><h3>${t('transcript')}</h3><label class="row small muted" style="gap:6px"><input type="checkbox" id="readall"> ${t('readTranscriptInstead')}</label></div><div class="transcript" id="tr">${transcript}</div></div>`;
  let nar;
  return { html, bind(root) {
    const pod = $('#pod', root), time = $('#time', root), scrub = $('#scrub', root), tr = $('#tr', root);
    const update = () => {
      pod.classList.toggle('playing', nar.playing);
      root.querySelector('[data-p="toggle"]').innerHTML = `${icon(nar.playing ? 'pause' : 'play')} ${nar.playing ? t('pause') : t('play')}`;
      const pct = nar.i >= nar.list.items.length ? 100 : 100 * nar.progress();
      scrub.querySelector('i').style.width = pct + '%';
      time.textContent = `${fmt((nar.cur || { at: pl.total }).at)} / ${fmt(pl.total)}`;
      $$('.sent', tr).forEach(s => s.classList.toggle('on', +s.dataset.i === nar.i && nar.playing));
      const on = $('.sent.on', tr); if (on) { const r = on.offsetTop - tr.offsetTop - 60; if (Math.abs(tr.scrollTop - r) > 80) tr.scrollTo({ top: r, behavior: 'smooth' }); }
      ttsNote(root, nar, les);
      ctx.update();
    };
    nar = new Narrator(pl, update); ctx.nar = nar; update();
    root.querySelector('[data-p="toggle"]').onclick = () => nar.toggle();
    root.querySelector('[data-p="back15"]').onclick = () => nar.seek(nar.i - 1);
    root.querySelector('[data-p="fwd15"]').onclick = () => nar.seek(nar.i + 1);
    root.querySelector('[data-p="voice"]').onclick = e => { nar.setVoice(!nar.voiceOn); e.currentTarget.innerHTML = icon(nar.voiceOn ? 'volume' : 'mute'); };
    root.querySelector('[data-p="rate"]').onclick = e => { nar.rate = nar.rate >= 1.5 ? 0.75 : nar.rate + 0.25; e.currentTarget.innerHTML = `<span class="tiny" style="font-weight:800">${nar.rate}×</span>`; if (nar.playing) { nar.pause(); nar.play(); } };
    scrub.onclick = e => { const r = scrub.getBoundingClientRect(); nar.seekTime(pl.total * (e.clientX - r.left) / r.width); };
    tr.onclick = e => { const s = e.target.closest('.sent'); if (s) { nar.seek(+s.dataset.i); if (!nar.playing) nar.play(); } };
    $('#readall', root).onchange = e => { ctx.readAll = e.target.checked; ctx.update(); };
  }, ready: () => ctx.readAll || nar?.finished(), progress: () => ctx.readAll ? 1 : nar ? Math.min(1, (nar.maxSeen + 1) / nar.list.items.length) : 0, destroy: () => nar?.destroy() };
}

function quiz(m, ctx) {
  const qs = m.quiz.questions; let i = 0, picked = null, checked = false, correct = 0; const answers = []; const orders = [];
  const box = document.createElement('div');
  const draw = () => {
    if (i >= qs.length) {
      const score = correct / qs.length; const pass = score >= (m.quiz.passScore || 0.67);
      ctx.score = score; ctx.passed = pass;
      box.innerHTML = `<div class="card flat" style="text-align:center;padding:30px">
        <div class="upper ${pass ? 'mint' : 'gold'}">${pass ? t('quizPassed') : t('quizNotYet')}</div>
        <div style="font-size:54px;font-weight:800;letter-spacing:-.03em">${correct}/${qs.length}</div>
        <p class="muted">${pass ? (score === 1 ? t('quizPerfect') : t('quizGood')) : t('quizRetry', { n: Math.ceil((m.quiz.passScore || .67) * qs.length) })}</p>
        ${pass ? '' : `<button class="btn" data-q="retry">${icon('refresh')} ${t('retry')}</button>`}</div>`;
      const r = box.querySelector('[data-q="retry"]'); if (r) r.onclick = () => { i = 0; correct = 0; picked = null; checked = false; answers.length = 0; orders.length = 0; draw(); };
      ctx.update(); return;
    }
    const q = qs[i];
    box.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:10px"><span class="upper">${t('question')} ${i + 1} / ${qs.length}</span><span class="small muted">${correct} ${t('correct')}</span></div>
      <div class="progress" style="height:5px;margin-bottom:18px"><i style="width:${100 * i / qs.length}%"></i></div>
      <h2 style="font-size:19px;margin-bottom:16px">${esc(L(q.q))}</h2>
      <div role="radiogroup">${(orders[i] ||= shuffled(q.options.map((_, k) => k))).map((k, n) => {
        const o = q.options[k];
        let cls = picked === k ? 'sel' : '';
        if (checked) cls = k === q.answer ? 'right' : (picked === k ? 'wrong' : '');
        return `<button class="q-opt ${cls}" data-k="${k}" role="radio" aria-checked="${picked === k}" ${checked ? 'disabled' : ''}><span class="key">${checked && k === q.answer ? '✓' : checked && picked === k ? '✕' : String.fromCharCode(65 + n)}</span>${esc(L(o))}</button>`;
      }).join('')}</div>
      ${checked ? `<div class="explain" aria-live="polite"><b class="${picked === q.answer ? 'mint' : 'red'}">${picked === q.answer ? t('rightAnswer') : t('notQuite')}</b> ${esc(L(q.explain))}</div>` : ''}
      <div class="row" style="justify-content:flex-end;margin-top:14px">${checked ? `<button class="btn primary" data-q="next">${i === qs.length - 1 ? t('seeResult') : t('nextQuestion')} ${icon('arrowRight')}</button>` : `<button class="btn primary" data-q="check" ${picked == null ? 'disabled' : ''}>${t('checkAnswer')}</button>`}</div>`;
    box.querySelectorAll('.q-opt').forEach(b => { b.onclick = () => { picked = +b.dataset.k; draw(); }; });
    const c = box.querySelector('[data-q="check"]'); if (c) c.onclick = () => { checked = true; if (picked === q.answer) correct++; answers.push(picked); draw(); };
    const n = box.querySelector('[data-q="next"]'); if (n) n.onclick = () => { i++; picked = null; checked = false; draw(); };
    ctx.update();
  };
  return { html: '<div id="quiz"></div>', bind(root) { $('#quiz', root).append(box); draw(); }, ready: () => ctx.passed, progress: () => i / qs.length, extra: () => ({ score: ctx.score }) };
}

function reflection(m, ctx) {
  const prev = S.p.completed[m.id]?.reflection || [];
  const min = m.reflection.minWords || 20;
  const html = `<p class="muted small">${icon('lock', 'sm')} ${t('privateNote')}</p>${m.reflection.prompts.map((p, i) => `<div class="field" style="margin-bottom:16px"><label for="r${i}" style="font-size:15px;color:var(--text)">${esc(L(p))}</label><textarea id="r${i}" class="textarea" data-r="${i}">${esc(prev[i] || '')}</textarea></div>`).join('')}
    <div class="small muted" id="wc"></div>`;
  const words = root => $$('[data-r]', root).map(x => x.value.trim().split(/\s+/).filter(Boolean).length).reduce((a, b) => a + b, 0);
  let rootEl;
  return { html, bind(root) {
    rootEl = root;
    const upd = () => { const w = words(root); $('#wc', root).innerHTML = `${w} / ${min} ${t('wordsMin')}`; ctx.update(); };
    $$('[data-r]', root).forEach(x => { x.oninput = upd; }); upd();
  }, ready: () => rootEl && words(rootEl) >= min, progress: () => rootEl ? Math.min(1, words(rootEl) / min) : 0,
  extra: () => ({ reflection: $$('[data-r]', rootEl).map(x => x.value) }) };
}

function resourcesHtml(ids) {
  return (ids || []).map(resource).filter(Boolean).map(r => `<div class="row" style="align-items:flex-start;padding:10px 0;border-bottom:1px solid var(--line)"><div class="type-ico" style="width:32px;height:32px">${icon({ policy: 'file', contact: 'user', tool: 'cpu', guide: 'book' }[r.kind] || 'file', 'sm')}</div><div><b class="small">${esc(L(r.title))}</b><div class="tiny muted">${esc(L(r.desc))}</div><div class="tiny mint" style="margin-top:2px">${esc(L(r.where))}</div></div></div>`).join('');
}

function realMission(m, ctx) {
  const prev = S.p.completed[m.id] || {};
  const checks = prev.checklist || [];
  const html = `<div class="card flat" style="margin-bottom:16px"><div class="upper">${t('objective')}</div><p style="margin:6px 0 0;font-size:16px">${esc(L(m.description))}</p></div>
    <h3>${t('howTo')}</h3><ol style="padding-left:1.2em;margin:0 0 18px">${m.real.steps.map(s => `<li style="margin-bottom:8px">${esc(L(s))}</li>`).join('')}</ol>
    <h3>${t('checklist')}</h3><div class="stack" style="margin-bottom:18px">${m.real.checklist.map((c, i) => `<label class="check ${checks[i] ? 'done' : ''}"><input type="checkbox" data-c="${i}" ${checks[i] ? 'checked' : ''}><span>${esc(L(c))}</span></label>`).join('')}</div>
    <div class="field"><label for="rl">${t('whatLearned')}</label><textarea id="rl" class="textarea" placeholder="${t('whatLearnedPh')}">${esc(prev.note || '')}</textarea></div>
    <div class="field" style="margin-top:12px;max-width:240px"><label for="rd">${t('completedOn')}</label><input type="date" id="rd" class="input" value="${prev.date || new Date().toISOString().slice(0, 10)}"></div>`;
  let rootEl;
  const state = () => $$('[data-c]', rootEl).map(x => x.checked);
  return { html, bind(root) {
    rootEl = root;
    $$('[data-c]', root).forEach(x => { x.onchange = () => { x.closest('.check').classList.toggle('done', x.checked); ctx.update(); }; });
  }, ready: () => rootEl && state().every(Boolean), progress: () => rootEl ? state().filter(Boolean).length / state().length : 0,
  extra: () => ({ checklist: state(), note: $('#rl', rootEl).value, date: $('#rd', rootEl).value }) };
}

function discovery(m, ctx) {
  const d = m.discovery; let picked = null, solved = done(m.id), hint = false;
  const order = shuffled(d.options.map((_, k) => k));
  const box = document.createElement('div');
  const draw = () => {
    box.innerHTML = `<div class="card flat" style="margin-bottom:16px"><div class="upper">${t('discoveryTask')}</div><p style="margin:6px 0 0;font-size:16px">${esc(L(m.description))}</p></div>
      <h3>${esc(L(d.question))}</h3>
      ${order.map((k, n) => `<button class="q-opt ${solved && k === d.answer ? 'right' : picked === k && !solved ? 'wrong' : ''}" data-k="${k}" ${solved ? 'disabled' : ''}><span class="key">${String.fromCharCode(65 + n)}</span>${esc(L(d.options[k]))}</button>`).join('')}
      ${picked != null && !solved ? `<div class="explain"><b class="red">${t('notQuite')}</b> ${t('tryAgain')}</div>` : ''}
      ${!solved ? `<button class="btn ghost sm" data-h style="margin-top:8px">${icon('info', 'sm')} ${hint ? esc(L(d.hint)) : t('showHint')}</button>` : ''}
      ${solved ? `<div class="explain"><b class="mint">${t('found')}</b> ${esc(L(d.explain))}</div>${d.resource ? `<div style="margin-top:12px">${resourcesHtml([d.resource])}</div>` : ''}` : ''}`;
    box.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => { picked = +b.dataset.k; if (picked === d.answer) solved = true; draw(); }; });
    const h = box.querySelector('[data-h]'); if (h) h.onclick = () => { hint = true; draw(); };
    ctx.update();
  };
  return { html: '<div id="disc"></div>', bind(root) { $('#disc', root).append(box); draw(); }, ready: () => solved, progress: () => solved ? 1 : 0 };
}

function aiActivity(m, ctx) {
  const html = `<div class="card flat"><div class="row" style="align-items:flex-start">${mentorAvatar()}<div style="flex:1"><div class="upper">${t('aiActivity')}</div><p class="small" style="margin:6px 0 12px">${esc(L(m.description))}</p>
      <div class="field"><label for="aiq">${t('yourMessage')}</label><textarea id="aiq" class="textarea">${esc(L(m.ai.prompt))}</textarea></div>
      <button class="btn primary sm" id="aisend" style="margin-top:10px">${icon('send', 'sm')} ${t('send')}</button></div></div></div>
    <div id="aiout" class="stack" style="margin-top:14px"></div>`;
  return { html, bind(root) {
    $('#aisend', root).onclick = async () => {
      const q = $('#aiq', root).value.trim(); if (!q) return;
      const out = $('#aiout', root);
      out.innerHTML = `<div class="msg"><div>${mentorAvatar(36)}</div><div class="bubble"><span class="typing"><i></i><i></i><i></i></span></div></div>`;
      const res = await askMentor([{ role: 'user', content: q }]);
      out.innerHTML = `<div class="msg"><div>${mentorAvatar(36)}</div><div class="bubble">${md(res.reply)}${res.note ? `<div class="tiny muted" style="margin-top:6px">${esc(res.note)}</div>` : ''}</div></div>
        <a class="small" href="#/mentor">${t('continueInMentor')} →</a>`;
      ctx.asked = true; ctx.update();
    };
  }, ready: () => ctx.asked || done(m.id), progress: () => ctx.asked ? 1 : 0 };
}

// ---------------------------------------------------------------- page
export function render(el, { parts }) {
  const m = mission(parts[0]);
  if (!m) { el.innerHTML = `<div class="empty">${t('notFound')}</div>`; return; }
  const tp = topic(m.topic);
  const st = missionState(m);
  if (st === 'locked') {
    const reasons = lockReasons(m);
    el.innerHTML = `<div class="card" style="max-width:640px;margin:40px auto;text-align:center"><div class="type-ico" style="margin:0 auto 12px;width:56px;height:56px;background:var(--bg-2);color:var(--text-2)">${icon('lock', 'lg')}</div>
      <h2>${esc(L(m.title))}</h2><p class="muted">${t('lockedBecause')}</p><ul style="text-align:left;display:inline-block">${reasons.map(r => `<li>${reasonText(r)}</li>`).join('')}</ul>
      <div class="row" style="justify-content:center;margin-top:16px"><a class="btn primary" href="#/journey?node=${m.id}">${t('backToJourney')}</a></div></div>`;
    return;
  }
  const list = missionsOf(m.topic);
  const idx = list.indexOf(m);
  const les = m.source ? lesson(m.source) : null;
  const ctx = { update: () => {} };
  let v;
  switch (m.type) {
    case 'article': v = les ? articleFromLesson(les, ctx) : m.body ? articleAuthored(m, ctx) : null; break;
    case 'video': v = les ? videoPlayer(les, ctx) : null; break;
    case 'audio': v = les ? audioPlayer(les, ctx, tp) : null; break;
    case 'quiz': v = quiz(m, ctx); break;
    case 'reflection': v = reflection(m, ctx); break;
    case 'real': v = realMission(m, ctx); break;
    case 'discovery': v = discovery(m, ctx); break;
    case 'ai': v = aiActivity(m, ctx); break;
    case 'selfcheck': v = selfCheckMission(m, ctx); break;
    case 'module': v = les?.summary ? learningModule(les, ctx) : les ? articleFromLesson(les, ctx) : null; break;
  }
  if (!v) v = { html: needIngest(), bind() {}, ready: () => true, progress: () => 1 };

  const prev = list.slice(0, idx).reverse().find(x => missionState(x) !== 'locked');
  const next = list.slice(idx + 1).find(x => missionState(x) !== 'locked');
  const already = done(m.id);
  const retake = already && canRetake(m);
  const started = Date.now();

  el.innerHTML = `
    <a href="#/journey?node=${m.id}" class="small row" style="gap:6px;margin-bottom:14px;width:max-content">${icon('chevLeft', 'sm')} ${t('backToJourney')}</a>
    <div class="mission">
      <div>
        <div class="mission-head"><div class="type-ico">${icon(TYPE_ICON[m.type], 'lg')}</div>
          <div style="flex:1;min-width:0"><div class="upper" style="color:var(--mint)">${esc(L(tp.title))} · ${t('mission')} ${idx + 1}/${list.length}</div>
            <h1 style="margin:4px 0 6px">${esc(L(m.title))}${missingLang(m.title) ? '<span class="lang-flag">EN</span>' : ''}</h1>
            <p class="muted" style="margin:0">${esc(L(m.description))}</p>
            <div class="row wrap" style="gap:8px;margin-top:12px"><span class="chip mint">${icon(TYPE_ICON[m.type], 'sm')} ${t('type_' + m.type)}</span><span class="chip">${icon('layers', 'sm')} ${difficulty(m.topic)}</span><span class="chip">${icon('clock', 'sm')} ${minutesOf(m)} min</span>${already ? '' : `<span class="chip gold xp-tag">${icon('bolt', 'sm')} +${xpFor(m)} XP</span>`}${m.optional ? `<span class="chip">${t('sideMission')}</span>` : ''}${recommended(m) ? `<span class="chip gold">${icon('star', 'sm')} ${t('recommendedForYou')}</span>` : ''}${already ? `<span class="chip status-flag mint">${icon('check', 'sm')} ${t('state_completed')}</span>` : `<span class="chip status-flag gold">${icon('spark', 'sm')} ${t('state_' + st)}</span>`}${retake ? `<span class="chip status-flag">${icon('refresh', 'sm')} ${t('retakeChip')}</span>` : ''}</div>
            <div class="res-gain-box" style="margin-top:10px"><span class="upper">${already ? t('retakeGain') : t('resourceRewards')}:</span>${already ? RES.filter(r => retakeGains(m)[r]).map(r => `<span class="res-chip ${r} lg">${icon(RES_ICON[r])}<b class="res-num">+${retakeGains(m)[r]}</b><span class="res-lbl">${t('m_' + r)}</span></span>`).join('') : gainChips(m, { lg: true })}</div>
          </div></div>
        <div class="row small muted" style="justify-content:space-between"><span>${t('missionProgress')}</span><span id="pct">0%</span></div>
        <div class="progress" style="margin:6px 0 20px"><i id="pbar" style="width:0"></i></div>
        ${m.source && les && les.lang !== S.lang ? `<p class="tiny muted">${icon('globe', 'sm')} ${t(les.lang === 'cs' ? 'contentInCzech' : 'contentInEnglish')}</p>` : ''}
        <section id="content" aria-label="${t('lessonContent')}">${v.html}</section>
        ${les?.summary && m.type !== 'module' ? `<details class="card summary-card" style="margin-top:16px" data-lesson="${esc(les.slug)}"><summary><b>${icon('layers', 'sm')} ${t('summarySheet')}</b><span class="tiny muted"> · ${t('summarySheetSub')}</span></summary><div style="margin-top:12px">${summarySheet(les, { id: 'ss-extra' })}</div></details>` : ''}
        <div class="mission-foot">
          <div class="row">${prev ? `<a class="btn ghost sm" href="#/mission/${prev.id}">${icon('chevLeft', 'sm')} ${t('previous')}</a>` : ''}${next ? `<a class="btn ghost sm" href="#/mission/${next.id}">${t('next')} ${icon('chevRight', 'sm')}</a>` : ''}</div>
          <div class="row"><span class="small muted" id="hint"></span><button class="btn primary lg" id="complete">${icon(retake ? 'refresh' : 'check')} ${retake ? t('retakeFor') : already ? t('saveUpdate') : t('completeMission')}</button></div>
        </div>
      </div>
      <aside class="side-card stack">
        <div class="card"><h3>${t('learningObjectives')}</h3>${(m.objectives || []).map(o => `<div class="obj">${icon('target', 'sm')}<span>${esc(L(o))}</span></div>`).join('')}</div>
        <div class="card" style="border-color:var(--emerald);border-top-width:3px"><div class="row" style="justify-content:space-between"><h3 style="margin:0">${retake ? t('retakeGain') : already ? t('youGained') : t('resourceRewards')}</h3><b class="gold xp-tag">${retake ? '' : `+${xpFor(m)} XP`}</b></div>
          ${RES.map(r => { const g = retake ? (retakeGains(m)[r] || 0) : already ? (S.p.completed[m.id].res?.[r] || 0) : (gainsFor(m)[r] || 0); return `<div style="margin-top:12px"><div class="row small" style="justify-content:space-between"><span style="color:${resText(r)};font-weight:700">${icon(RES_ICON[r], 'sm')} ${t('m_' + r)}</span><span><b>${S.p.res[r]}</b>${g ? ` <span class="res-chip ${r}" style="padding:1px 7px;margin-left:4px">+${g}</span>` : ''}</span></div><div style="margin-top:6px">${resBar(r, S.p.res[r])}</div></div>`; }).join('')}
          <p class="tiny muted" style="margin:12px 0 0">${t('depthGainNote', { d: depthOf(tp), cap: cap() })}</p></div>
        ${m.real?.resources || m.source ? `<div class="card"><h3>${t('resources')}</h3>${resourcesHtml(m.real?.resources)}${les ? `<div class="tiny muted" style="margin-top:8px">${icon('file', 'sm')} ${t('sourceFiles')}: ${esc(Object.values(les.files).join(', '))}</div>` : ''}</div>` : ''}
        <div class="card flat"><div class="row small">${icon('user', 'sm')}<span>${t('needHelp')} <a href="#/library?kind=contact">${t('contacts')}</a> · <a href="#/mentor">${t('nav_mentor')}</a></span></div></div>
      </aside>
    </div>`;

  bindSummary(el);
  const content = $('#content', el), btn = $('#complete', el), pbar = $('#pbar', el), pct = $('#pct', el), hint = $('#hint', el);
  ctx.update = () => {
    const p = already && !retake ? 1 : Math.max(0, Math.min(1, v.progress()));
    pbar.style.width = Math.round(p * 100) + '%'; pct.textContent = Math.round(p * 100) + '%';
    const ok = (already && !retake) || v.ready();
    btn.disabled = !ok;
    hint.textContent = ok ? '' : t('hint_' + m.type);
  };
  v.bind(content); ctx.update();

  btn.onclick = () => {
    if (btn.disabled) return;
    v.destroy?.();
    const r = completeMission(m, { ...(v.extra?.() || {}), elapsedSec: Math.round((Date.now() - started) / 1000), retake: already });
    autoCompleteFor(m.id);
    const nxt = r.next;
    rewardOverlay(r, {
      title: r.retake ? t('refresherDone') : undefined,
      subtitle: L(m.title),
      feedback: { mission: m.id, topic: m.topic },
      continueLabel: nxt ? (nxt.kind === 'sim' ? t('toSimulation') : t('nextMission')) : t('backToDashboard'),
      onContinue: () => go(nxt ? (nxt.kind === 'sim' ? `#/sim/${nxt.s.id}` : `#/mission/${nxt.m.id}`) : '#/'),
      onMap: () => go(r.newDepth ? `#/journey?unlocked=${r.newDepth.depth}` : `#/journey?node=${nxt?.kind === 'mission' ? nxt.m.id : nxt?.kind === 'sim' ? 'sim:' + nxt.s.id : m.id}`),
    });
  };
  return () => v.destroy?.();
}
