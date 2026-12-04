import { S, L, settings } from '../state.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { $, $$, esc, modal, facets } from '../ui.js';
import { characterState, saveCharacter, watchCharacter, refreshCharacter } from '../character.js';
import { characterFigure, characterPortrait } from '../character-art.js';

const LOOK = ['skin', 'hair', 'hairColor'];
const GEAR = ['clothing', 'headwear', 'eyewear', 'accessory'];
const LABEL = {
  skin: 'characterSkin', hair: 'characterHair', hairColor: 'characterHairColor',
  clothing: 'characterClothing', headwear: 'characterHeadwear', eyewear: 'characterEyewear', accessory: 'characterAccessory',
};
const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
const CROP = {
  hair: '-20 -76 40 34', clothing: '-26 -48 52 50', headwear: '-20 -78 40 30',
  eyewear: '-16 -66 32 22', accessory: '-28 -50 56 54',
};
const FILTERS = [
  ['all', 'characterFilterAll'], ['owned', 'characterUnlocked'], ['locked', 'characterLocked'],
];

const catalog = () => S.data.cosmetics;
const rarity = item => RARITIES.includes(item?.rarity) ? item.rarity : 'common';
const rarityLabel = item => t('characterRarity_' + rarity(item));
const gearName = id => L(catalog().items.find(item => item.id === id)?.title) || t('characterNone');
const shownLook = (appearance, item) => item ? { ...appearance, [item.slot]: item.id } : appearance;

function gearArt(appearance, slot) {
  const look = { ...appearance, headwear: null, eyewear: null, accessory: null, [slot]: appearance[slot] };
  return `<svg viewBox="${CROP[slot]}" aria-hidden="true" focusable="false">${characterFigure(catalog(), look)}</svg>`;
}

function stage(appearance, item = null, label = 'characterPreview') {
  return `<figure class="char-stage tier-${rarity(item)}">
    ${characterPortrait(catalog(), appearance, 'char-figure')}
    <figcaption class="char-stage-caption">
      ${icon(item ? 'eye' : 'user', 'sm')}
      <span>${esc(item ? t('characterPreviewing', { item: L(item.title) }) : t(label))}</span>
    </figcaption>
  </figure>`;
}

function optionsMarkup(slots, appearance) {
  return slots.map(slot => {
    const isGear = GEAR.includes(slot);
    const choices = isGear ? catalog().items.filter(item => item.slot === slot && !item.requirement) : catalog().options[slot];
    const optional = isGear && slot !== 'clothing';
    const swatches = slot === 'skin' || slot === 'hairColor';
    const entries = optional ? [{ id: null, title: t('characterNone') }, ...choices] : choices;
    return `<fieldset class="char-field">
      <legend>${t(LABEL[slot])}</legend>
      <div class="char-options ${swatches ? 'char-swatches' : ''}">
        ${entries.map(entry => {
          const label = L(entry.title);
          const active = appearance[slot] === entry.id;
          const look = { ...catalog().defaults, ...appearance, [slot]: entry.id };
          let visual;
          if (swatches) {
            const color = /^#[\da-f]{6}$/i.test(entry.color) ? entry.color : '#b5d3c6';
            visual = `<span class="char-swatch" style="--swatch:${color}">${icon('check', 'sm')}</span><span class="sr-only">${esc(label)}</span>`;
          } else {
            visual = `<span class="char-option-art">${entry.id ? gearArt(look, slot) : icon('minus', 'sm')}</span><span>${esc(label)}</span>`;
          }
          return `<button type="button" class="char-option" data-choice="${esc(entry.id ?? '')}" data-slot="${slot}" data-focus="${slot}-${esc(entry.id ?? '')}"
            aria-pressed="${active}" title="${esc(label)}">${visual}</button>`;
        }).join('')}
        ${swatches ? `<span class="char-swatch-value" data-choice-label="${slot}">${esc(L(entries.find(entry => entry.id === appearance[slot])?.title))}</span>` : ''}
      </div>
    </fieldset>`;
  }).join('');
}

function chooseOption(scope, button, appearance) {
  const { slot, choice } = button.dataset;
  const next = { ...appearance, [slot]: choice || null };
  for (const option of $$('[data-choice]', scope)) {
    const { slot: key, choice: id } = option.dataset;
    if (key === slot) option.setAttribute('aria-pressed', String(option === button));
    const art = $('.char-option-art', option);
    if (art && id) art.innerHTML = gearArt({ ...next, [key]: id }, key);
  }
  const label = $(`[data-choice-label="${slot}"]`, scope);
  if (label) label.textContent = button.title;
  return next;
}

export function renderCreator(app, { onBack, onDone }) {
  let draft = { ...catalog().defaults, ...characterState().appearance };
  const starters = catalog().items.filter(item => !item.requirement);
  for (const slot of GEAR) {
    if (draft[slot] && !starters.some(item => item.id === draft[slot])) draft[slot] = catalog().defaults[slot];
  }
  app.innerHTML = `<div class="char-creator character-page">
    <form class="char-creator-shell" data-character-form>
      <header class="char-creator-head">${facets('banner')}
        <h1 tabindex="-1">${t('characterCreate')}</h1>
        <p class="muted">${t('characterCreateHint')}</p>
      </header>
      <div class="char-creator-grid">
        <div class="char-stage-wrap">${stage(draft)}</div>
        <div class="char-creator-controls">
          <h2>${t('characterAppearance')}</h2>
          ${optionsMarkup(LOOK, draft)}
          <h2>${t('characterStarter')}</h2>
          ${optionsMarkup(GEAR, draft)}
        </div>
      </div>
      <footer class="char-creator-foot">
        ${onBack ? `<button class="btn ghost" type="button" data-character-back>${icon('chevLeft', 'sm')} ${t('back')}</button>` : ''}
        <p class="char-message red" role="alert"></p>
        <button class="btn primary" type="submit">${t('startJourney')} ${icon('arrowRight', 'sm')}</button>
      </footer>
    </form>
  </div>`;
  const form = $('[data-character-form]', app);
  const submit = $('button[type="submit"]', form);
  const back = $('[data-character-back]', form);
  if (back) back.onclick = onBack;
  const preview = $('.char-stage-wrap', form);
  form.onclick = event => {
    const option = event.target.closest('[data-choice]');
    if (!option || submit.disabled) return;
    draft = chooseOption(form, option, draft);
    preview.innerHTML = stage(draft);
  };
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    if (back) back.disabled = true;
    form.setAttribute('aria-busy', 'true');
    submit.textContent = t('characterSaving');
    $('.char-message', form).textContent = '';
    try {
      await saveCharacter({ appearance: draft });
      if (form.isConnected) onDone();
    } catch {
      if (!form.isConnected) return;
      $('.char-message', form).textContent = t('characterSaveError');
      submit.disabled = false;
      if (back) back.disabled = false;
      form.removeAttribute('aria-busy');
      submit.innerHTML = `${t('startJourney')} ${icon('arrowRight', 'sm')}`;
      submit.focus({ preventScroll: true });
    }
  };
  $('h1', form).focus();
}

function progressBar(current, target, label) {
  return `<meter class="char-progress" min="0" max="${Math.max(1, target)}" value="${Math.min(current, target)}"
    aria-label="${esc(label)}"></meter>`;
}

function unlockMarkup(item, state) {
  const { type, target, ids } = item.requirement;
  const current = state.requirements[item.id]?.current ?? 0;
  const need = state.requirements[item.id]?.target ?? target ?? ids?.length ?? 0;
  const copy = {
    level: ['characterRequireLevel', 'characterProgressLevel'],
    streak: ['characterRequireStreak', 'characterProgressStreak'],
    simulations: ['characterRequireSims', 'characterProgressSims'],
    achievement: [ids?.length === 1 ? 'characterRequireAchievement' : 'characterRequireAchievements', 'characterProgressAchievements'],
  }[type];
  if (!copy) return '';
  const achievements = ids?.map(id => settings().achievements?.find(achievement => achievement.id === id));
  const progress = t(copy[1], { current: Math.min(current, need), target: need });
  return `<div class="char-unlock">
    <p>${icon('lock', 'sm')} ${t(copy[0], { n: need })}</p>
    ${achievements ? `<ul>${achievements.map((achievement, i) => `<li>${esc(L(achievement?.title) || ids[i])}</li>`).join('')}</ul>` : ''}
    <div class="char-unlock-progress">
      ${progressBar(current, need, t('characterUnlockProgress'))}
      <small>${esc(progress)}</small>
    </div>
  </div>`;
}

function itemTile(item, state, selected) {
  const equipped = state.appearance[item.slot] === item.id;
  const owned = state.unlocked.includes(item.id);
  const isNew = state.newItems.includes(item.id);
  return `<button type="button" class="cosmetic-card tier-${rarity(item)}" data-item="${esc(item.id)}"
      data-focus="gear-${esc(item.id)}" aria-pressed="${selected?.id === item.id}" aria-controls="char-item-detail">
    <span class="cosmetic-tile">
      ${gearArt(shownLook(state.appearance, item), item.slot)}
      ${isNew ? `<span class="cosmetic-new">${t('characterNew')}</span>` : ''}
    </span>
    <span class="cosmetic-name">${esc(L(item.title))}</span>
    <span class="cosmetic-meta"><span class="cosmetic-rarity">${rarityLabel(item)}</span>
      <span class="cosmetic-status ${equipped ? 'on' : ''}">${icon(equipped ? 'check' : owned ? 'hanger' : 'lock', 'sm')}
        ${t(equipped ? 'characterEquipped' : owned ? 'characterUnlocked' : 'characterLocked')}</span></span>
  </button>`;
}

function inspectMarkup(item, state, busy) {
  const equipped = state.appearance[item.slot] === item.id;
  const owned = state.unlocked.includes(item.id);
  return `<section class="cosmetic-inspect tier-${rarity(item)}" data-focus="inspect" tabindex="-1">
    <div class="char-detail-label"><span class="cosmetic-rarity">${rarityLabel(item)}</span><span>${t(LABEL[item.slot])}</span></div>
    <h2>${esc(L(item.title))}</h2>
    <p class="muted small">${esc(L(item.description))}</p>
    ${!owned ? unlockMarkup(item, state) : `<div class="row wrap">
      ${equipped ? `<span class="char-item-worn">${icon('check', 'sm')} ${t('characterEquipped')}</span>` :
        `<button type="button" class="btn primary sm" data-equip data-focus="equip" ${busy ? 'disabled' : ''}>${t('characterEquip')}</button>`}
      ${equipped && item.slot !== 'clothing' ? `<button type="button" class="btn ghost sm" data-remove data-focus="remove" ${busy ? 'disabled' : ''}>${t('characterRemove')}</button>` : ''}
    </div>`}
  </section>`;
}

export function render(el, { q = new URLSearchParams() } = {}) {
  const scroller = el.closest('.monitor-screen') ? (el.closest('#view') || el) : document.scrollingElement;
  const options = catalog().items;
  const initial = options.find(item => item.id === q.get('item'));
  const client = characterState();
  let selected = initial || null;
  let category = initial?.slot || (client.customized ? 'all' : 'look');
  let filter = 'all';
  const edits = {};
  let busy = false;
  let active = true;
  let message = '';
  let failed = false;
  const canSaveLook = () => !characterState().customized || Object.keys(edits).length > 0;

  function draw(focus = el.contains(document.activeElement) ? document.activeElement.dataset.focus : null) {
    const state = characterState();
    const unlocked = new Set(state.unlocked);
    const visible = options.filter(item => (category === 'all' || item.slot === category)
      && (filter === 'all' || unlocked.has(item.id) === (filter === 'owned')));
    const scroll = [scroller.scrollLeft, scroller.scrollTop];
    const tabs = [
      ['all', 'characterAll'], ...GEAR.map(slot => [slot, LABEL[slot]]), ['look', 'characterAppearance'],
    ];
    const draft = { ...state.appearance, ...edits };
    const appearance = shownLook(category === 'look' ? draft : state.appearance, selected);
    el.innerHTML = `<div class="character-page char-wardrobe">
      <header class="char-wardrobe-head">
        <h1>${t('nav_wardrobe')}</h1>
        <div class="char-collection">
          <span>${esc(t('characterCollected', { n: state.unlocked.length, total: options.length }))}</span>
          ${progressBar(state.unlocked.length, options.length, t('characterCollection'))}
        </div>
      </header>
      <div class="char-wardrobe-grid">
        <aside class="char-inspector">
          ${stage(appearance, selected && state.appearance[selected.slot] !== selected.id ? selected : null,
            category === 'look' ? 'characterPreview' : 'characterCurrentLook')}
          <div id="char-item-detail" ${selected ? '' : 'hidden'}>
            ${selected ? `${inspectMarkup(selected, state, busy)}
              <button type="button" class="char-jump" data-back-to-item data-focus="back-to-gear">${icon('chevLeft', 'sm')} ${t('characterBackToGear')}</button>` : ''}
          </div>
          <div class="char-worn">
            <h2>${t('characterWearing')}</h2>
            <dl>${GEAR.map(slot => `<div><dt>${t(LABEL[slot])}</dt><dd>${esc(gearName(state.appearance[slot]))}</dd></div>`).join('')}</dl>
          </div>
          ${category !== 'look' ? `<p class="char-message ${failed ? 'red' : 'mint'}" role="status">${esc(message)}</p>` : ''}
        </aside>
        <div class="char-inventory">
          <div class="char-categories" role="group" aria-label="${t('characterCollection')}">
            ${tabs.map(([id, name]) => `<button type="button" data-category="${id}" data-focus="category-${id}" aria-pressed="${category === id}">
              ${id === 'look' ? icon('edit', 'sm') : ''}${t(name)}</button>`).join('')}
          </div>
          ${category === 'look' ? `<div class="char-edit-look">
            ${optionsMarkup(LOOK, draft)}
            <p class="char-message ${failed ? 'red' : 'mint'}" role="status" data-focus="look-feedback" tabindex="-1">${esc(message)}</p>
            <button type="button" class="btn primary" data-save-look data-focus="save-look" ${busy || !canSaveLook() ? 'disabled' : ''}>${t('characterSave')}</button>
          </div>` : `
            <div class="char-inventory-bar">
              <div class="char-filters" role="group" aria-label="${t('characterFilterGear')}">
                ${FILTERS.map(([id, name]) => `<button type="button" data-filter="${id}" data-focus="filter-${id}" aria-pressed="${filter === id}">${t(name)}</button>`).join('')}
              </div>
              ${selected ? `<button type="button" class="char-jump" data-view-preview data-focus="preview">${icon('eye', 'sm')} ${t('characterViewPreview')}</button>` : ''}
            </div>
            ${visible.length ? `<div class="cosmetic-grid">${visible.map(item => itemTile(item, state, selected)).join('')}</div>`
              : `<p class="char-empty muted" role="status">${t('characterFilterEmpty')}</p>`}`}
        </div>
      </div>
    </div>`;
    if (focus) {
      const target = $$('[data-focus]', el).find(element => element.dataset.focus === focus && !element.disabled)
        || $(`[data-focus="filter-${filter}"]`, el);
      target?.focus({ preventScroll: true });
    }
    if (scroller.scrollLeft !== scroll[0] || scroller.scrollTop !== scroll[1]) scroller.scrollTo(...scroll);
  }

  async function save(payload, action) {
    busy = true;
    failed = false;
    message = t('characterSaving');
    const pending = action === 'save-look' ? 'look-feedback' : 'inspect';
    draw(pending);
    try {
      await saveCharacter(payload);
      if (category === 'look') LOOK.forEach(slot => delete edits[slot]);
      message = t('characterSaved');
    } catch {
      failed = true;
      message = t('characterSaveError');
    } finally {
      busy = false;
      if (active) {
        const focus = el.contains(document.activeElement) ? document.activeElement.dataset.focus : null;
        draw(focus === pending && failed ? action : focus);
      }
    }
  }

  function see(item) {
    if (item && characterState().newItems.includes(item.id)) saveCharacter({ seen: [item.id] }).catch(() => {});
  }

  const click = event => {
    const button = event.target.closest('button');
    if (!button || !el.contains(button) || busy) return;
    const { category: nextCategory, filter: nextFilter, item } = button.dataset;
    message = '';
    if (nextCategory) {
      category = nextCategory;
      selected = null;
      draw(button.dataset.focus);
      return;
    }
    if (nextFilter) {
      filter = nextFilter;
      const unlocked = characterState().unlocked.includes(selected?.id);
      if (filter !== 'all' && unlocked !== (filter === 'owned')) selected = null;
      draw(button.dataset.focus);
      return;
    }
    if (item) {
      selected = options.find(option => option.id === item);
      draw(button.dataset.focus);
      see(selected);
      return;
    }
    if ('viewPreview' in button.dataset || 'backToItem' in button.dataset) {
      const preview = 'viewPreview' in button.dataset;
      const focus = preview ? 'inspect' : `gear-${selected.id}`;
      const target = $$('[data-focus]', el).find(element => element.dataset.focus === focus)
        || $(`[data-focus="filter-${filter}"]`, el);
      target?.focus({ preventScroll: preview });
      if (preview) $('.char-stage', el).scrollIntoView({ block: 'start' });
      return;
    }
    if ('choice' in button.dataset) {
      const state = characterState();
      const { slot } = button.dataset;
      const draft = chooseOption(el, button, { ...state.appearance, ...edits });
      if (draft[slot] === state.appearance[slot]) delete edits[slot];
      else edits[slot] = draft[slot];
      $('.char-stage', el).outerHTML = stage(draft);
      $('.char-edit-look .char-message', el).textContent = '';
      $('[data-save-look]', el).disabled = !canSaveLook();
      return;
    }
    if ('saveLook' in button.dataset) {
      const state = characterState();
      const appearance = state.customized ? edits : { ...state.appearance, ...edits };
      if (Object.keys(appearance).length) return save({ appearance }, 'save-look');
      return;
    }
    if (selected && ('equip' in button.dataset || 'remove' in button.dataset)) {
      const value = 'remove' in button.dataset ? null : selected.id;
      return save({ appearance: { [selected.slot]: value }, seen: [selected.id] }, button.dataset.focus);
    }
  };

  draw();
  if (selected) see(selected);
  el.addEventListener('click', click);
  const unwatch = watchCharacter(() => { if (!busy) draw(); });
  refreshCharacter().catch(() => {});
  return () => {
    active = false;
    unwatch();
    el.removeEventListener('click', click);
  };
}

export function showCosmeticReward(itemIds) {
  const unlocked = new Set(characterState().unlocked);
  const items = catalog().items.filter(item => unlocked.has(item.id) && itemIds.includes(item.id));
  if (!items.length) return null;
  const ids = items.map(item => item.id);
  let picked = items[0];
  let browsing = false;
  let busy = false;
  const heading = t(items.length === 1 ? 'characterReward' : 'characterRewards');
  const reward = modal(`
    <div class="character-page character-reward">
      <header class="char-reward-head">
        ${icon('spark')}
        <h2 id="char-reward-title">${heading}</h2>
        <button class="icon-btn" type="button" data-close aria-label="${t('close')}">${icon('x', 'sm')}</button>
      </header>
      <div class="char-reward-detail"></div>
      <p class="char-reward-message char-message red" role="alert"></p>
      <div class="char-reward-actions modal-foot">
        <a class="btn sm" href="#/wardrobe" data-go-wardrobe data-close>${t('nav_wardrobe')} ${icon('arrowRight', 'sm')}</a>
        <button class="btn primary" type="button" data-reward-equip></button>
      </div>
    </div>`, {
    static: true,
    onClose: () => { if (!browsing) saveCharacter({ seen: ids }).catch(() => {}); },
  });
  $('.modal', reward.el).setAttribute('aria-labelledby', 'char-reward-title');

  function draw() {
    const state = characterState();
    const detail = $('.char-reward-detail', reward.el);
    const equip = $('[data-reward-equip]', reward.el);
    const equipped = state.appearance[picked.slot] === picked.id;
    detail.innerHTML = `${stage(shownLook(state.appearance, picked), picked)}
      <div class="char-reward-text tier-${rarity(picked)}">
        <span class="cosmetic-rarity">${rarityLabel(picked)}</span>
        <h3>${esc(L(picked.title))}</h3>
        <p class="muted small">${esc(L(picked.description))}</p>
      </div>
      ${items.length > 1 ? `<div class="char-reward-list">${items.map(item => `<button type="button"
        class="tier-${rarity(item)}" data-reward-choice="${esc(item.id)}" aria-pressed="${item === picked}">${esc(L(item.title))}</button>`).join('')}</div>` : ''}`;
    $('[data-go-wardrobe]', reward.el).href = `#/wardrobe?item=${encodeURIComponent(picked.id)}`;
    equip.textContent = busy ? t('characterSaving') : equipped ? t('characterEquipped') : t('characterEquip');
    equip.disabled = equipped || busy;
  }

  const wardrobeLink = $('[data-go-wardrobe]', reward.el);
  wardrobeLink.addEventListener('click', () => { browsing = true; });
  reward.el.addEventListener('click', async event => {
    const button = event.target.closest('[data-reward-choice], [data-reward-equip]');
    if (!button || busy) return;
    const { rewardChoice } = button.dataset;
    if (rewardChoice) {
      picked = items.find(item => item.id === rewardChoice);
      $('.char-reward-message', reward.el).textContent = '';
      draw();
      $$('[data-reward-choice]', reward.el).find(option => option.dataset.rewardChoice === rewardChoice)?.focus();
      return;
    }
    busy = true;
    draw();
    try {
      await saveCharacter({ appearance: { [picked.slot]: picked.id }, seen: [picked.id] });
      $('.char-reward-message', reward.el).textContent = '';
    } catch {
      $('.char-reward-message', reward.el).textContent = t('characterSaveError');
    } finally {
      busy = false;
      draw();
      (button.disabled ? wardrobeLink : button).focus();
    }
  });
  draw();
  return reward;
}
