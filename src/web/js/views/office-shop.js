import { S, L, RES_ICON } from '../state.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { $, $$, esc } from '../ui.js';
import { officeBonuses, officeState, refreshOffice, changeOffice, watchOffice } from '../office.js';
import { companyAreaSvg, companyItemSvg } from '../company-art.js';
import { officeItemSvg } from '../office-art.js';
import { officeSvg } from './world.js';

const STATISTICS = ['productivity', 'reputation'];
const CATEGORY_ICONS = {
  desk: 'layers', chair: 'user', computer: 'cpu', monitor: 'eye',
  lighting: 'spark', plants: 'sprout', shelves: 'library', decor: 'star',
  floor: 'layers', walls: 'building', sofa: 'users',
};
const AREA_ICONS = {
  workstations: 'officeTools', technology: 'cpu', facilities: 'heart',
  meetings: 'users', reception: 'star', environment: 'sprout',
};
const ERROR_TEXT = {
  insufficient_budget: 'workshopInsufficientError',
  not_owned: 'workshopNotOwnedError',
  furniture_locked: 'officeFurnitureLockedError',
  demo_budget: 'workshopDemoBudget',
  invalid_item: 'workshopItemError',
  sync_failed: 'workshopSyncError',
  network: 'workshopSaveConnectionError',
};

const multiplier = (increment = 0) => '×' + (1 + increment / 1000).toFixed(3);
const amount = number => Number(number).toLocaleString(S.lang, { maximumFractionDigits: 3 });
const cost = number => t('workshopBudgetAmount', { n: amount(number) });
const slotName = slot => t('workshopSlot_' + slot);
const iconForSlot = slot => icon(CATEGORY_ICONS[slot] || 'building', 'sm');
const itemTitle = (item, personal) => L(personal ? item.personalTitle || item.title : item.title);
const itemDescription = (item, personal) => L(personal ? item.personalDescription || item.description : item.description);
const unlockLevel = item => item.personalLevel ?? 1;

function itemCard(item, installed, owned, selected, personal, balance) {
  const equipped = installed[item.slot] === item.id;
  const locked = personal && !owned;
  const shortfall = personal || owned ? 0 : Math.max(0, item.price - balance);
  const status = locked ? t('officeFurnitureLevel', { n: unlockLevel(item) })
    : shortfall ? t('workshopShortBudget', { n: amount(shortfall) })
    : t(equipped ? (personal ? 'workshopPersonalEquipped' : 'workshopEquipped')
      : personal ? 'officeFurnitureUnlocked' : owned ? 'workshopOwned' : 'workshopAvailable');
  return `<button type="button" class="workshop-item" data-office-item="${esc(item.id)}"
      ${locked ? 'data-office-locked' : ''} data-office-focus="item-${esc(item.id)}" aria-pressed="${selected.id === item.id}">
    <span class="workshop-item-art">${personal ? officeItemSvg(item) : companyItemSvg(item)}</span>
    <span class="workshop-item-copy">
      <strong>${esc(itemTitle(item, personal))}</strong>
      ${personal ? '' : `<span class="workshop-price">${esc(cost(item.price))}</span>`}
      <span class="workshop-item-status${equipped ? ' is-equipped' : ''}${shortfall ? ' is-short' : ''}">
        ${icon(locked ? 'lock' : equipped ? 'check' : shortfall ? 'wallet' : owned ? 'clipboard' : 'plus', 'sm')}
        ${esc(status)}
      </span>
      ${personal ? '' : `<span class="workshop-card-stats">${STATISTICS.map(stat => `<span>${icon(RES_ICON[stat], 'sm')} <span class="sr-only">${t('m_' + stat)}</span>${multiplier(item.bonuses?.[stat])}</span>`).join('')}</span>`}
    </span>
  </button>`;
}

function gainsMarkup(active, candidate, comparing) {
  const rows = STATISTICS.map(stat => {
    const change = (candidate[stat] || 0) - (active[stat] || 0);
    return `<div class="workshop-gain" data-stat="${stat}">
      <span class="workshop-gain-name">${icon(RES_ICON[stat], 'sm')} ${t('workshopGain_' + stat)}</span>
      <span class="workshop-gain-values">
        <strong><span class="sr-only">${t('workshopCurrent')}</span> ${multiplier(active[stat])}</strong>
        ${comparing ? `${icon('arrowRight', 'sm')}<strong class="${change > 0 ? 'mint' : change < 0 ? 'red' : ''}"><span class="sr-only">${t('workshopIfEquipped')}</span> ${multiplier(candidate[stat])}</strong>` : ''}
      </span>
    </div>`;
  }).join('');
  return `<section class="workshop-gains" aria-label="${t('workshopGainHeading')}">${rows}</section>`;
}

function comparisonMarkup(selected, equipped) {
  if (!equipped || selected.id === equipped.id) return '';
  return `<table class="workshop-comparison" aria-label="${t('workshopItemEffects')}">
    <thead><tr>
      <td></td>
      <th scope="col"><span>${t('workshopCurrent')}</span>${esc(L(equipped.title))}</th>
      <th scope="col"><span>${t('workshopIfEquipped')}</span>${esc(L(selected.title))}</th>
    </tr></thead>
    <tbody>${STATISTICS.map(stat => `<tr>
      <th scope="row"><span>${icon(RES_ICON[stat], 'sm')} ${t('m_' + stat)}</span></th>
      <td class="workshop-current-value">${multiplier(equipped.bonuses?.[stat])}</td>
      <td><strong>${multiplier(selected.bonuses?.[stat])}</strong></td>
    </tr>`).join('')}</tbody>
  </table>`;
}

function purchaseMarkup(item, state, installed, owned, busy, personal) {
  if (installed[item.slot] === item.id) {
    return `<span class="workshop-equipped-status">${icon('check', 'sm')} ${t(personal ? 'workshopPersonalEquipped' : 'workshopEquipped')}</span>`;
  }
  if (personal) {
    if (!owned) return `<p class="workshop-furniture-lock">${icon('lock', 'sm')} ${esc(t('officeFurnitureUnlockAt', { n: unlockLevel(item) }))}</p>`;
    return `<div class="workshop-purchase">
      <button class="btn primary" type="button" data-office-action="personal_equip" data-office-focus="action"
          ${busy ? 'aria-disabled="true"' : ''} ${S.preview ? 'disabled' : ''}>
        ${icon('check', 'sm')} ${t(busy ? 'workshopSaving' : 'workshopPlace')}
      </button>
      ${S.preview ? `<p class="muted small">${t('workshopPreviewOnly')}</p>` : ''}
    </div>`;
  }
  const shortfall = Math.max(0, item.price - state.balance);
  const disabledReason = S.preview ? 'workshopPreviewOnly' : !owned && S.p.demoMode ? 'workshopDemoBudget' : '';
  const hint = disabledReason ? t(disabledReason)
    : owned ? t('workshopFreeSwitch')
      : shortfall > 0 ? t('workshopNeedBudget', { n: amount(shortfall) })
        : t('workshopBudgetAfter', { n: amount(state.balance - item.price) });
  const label = busy ? t('workshopSaving')
    : owned ? t('workshopEquip') : t('workshopBuy', { n: amount(item.price) });
  return `<div class="workshop-purchase">
    <div id="workshop-purchase-hint" class="muted small">
      <p>${esc(hint)}</p>
      ${owned ? '' : `<p class="workshop-budget-tradeoff">${t('workshopBudgetTradeoff')}</p>`}
    </div>
    <button class="btn primary" type="button" data-office-action="${owned ? 'equip' : 'buy'}"
        data-office-focus="action" aria-describedby="workshop-purchase-hint"
        ${busy ? 'aria-disabled="true"' : ''} ${disabledReason || (!owned && shortfall > 0) ? 'disabled' : ''}>
      ${icon(owned ? 'check' : 'wallet', 'sm')} ${esc(label)}
    </button>
  </div>`;
}

export function render(el, { name, q = new URLSearchParams() } = {}) {
  const scroller = el.closest('.monitor-screen') ? (el.closest('#view') || el) : document.scrollingElement;
  const personal = name === 'office-furniture' || name === 'office-appearance';
  const catalog = S.data.office;
  const slots = Object.keys(catalog.defaults);
  const items = new Map(catalog.items.map(item => [item.id, item]));
  const installedByMode = state => personal ? state.personalEquipped || state.equipped : state.equipped;
  const currentItem = slot => items.get(installedByMode(officeState())[slot]) || items.get(catalog.defaults[slot]);
  const linkedItem = items.get(q.get('item'));
  let area = catalog.areas.find(area => area.slots.includes(linkedItem?.slot))
    || catalog.areas.find(area => area.id === q.get('area')) || catalog.areas[0];
  let slot = linkedItem?.slot || (personal ? slots[0] : area.slots[0]);
  let selected = linkedItem || currentItem(slot);
  let showEquipped = false;
  let busy = false;
  let feedback = '';
  let failed = false;
  let active = true;

  const activeFocus = () => el.contains(document.activeElement) ? document.activeElement.dataset.officeFocus : null;

  function draw(focus = activeFocus()) {
    const scroll = $$('.workshop-categories', el).map(nav => nav.scrollLeft);
    const pageScroll = [scroller.scrollLeft, scroller.scrollTop];
    const state = officeState();
    const installed = installedByMode(state);
    const equipped = items.get(installed[slot]);
    const comparing = selected.id !== equipped?.id;
    const proposal = { ...installed, [slot]: selected.id };
    const equippedRoom = !comparing || showEquipped;
    const room = equippedRoom ? installed : proposal;
    const stageLabel = equippedRoom ? t(personal ? 'workshopCurrentAppearance' : 'workshopCurrentArea', { area: L(area.title) })
      : t('workshopPreviewing', { item: itemTitle(selected, personal) });
    const currentSlots = personal ? slots : area.slots;
    const owned = new Set(personal ? state.personalOwned ?? Object.values(catalog.defaults) : state.owned);
    const currentLevel = state.personalLevel ?? 1;
    const nextLevel = personal
      ? Math.min(...catalog.items.filter(item => !owned.has(item.id)).map(unlockLevel))
      : null;
    const slotItems = catalog.items.filter(item => item.slot === slot)
      .sort((a, b) => personal ? unlockLevel(a) - unlockLevel(b) : a.price - b.price);
    el.innerHTML = `<section class="office-workshop${personal ? ' workshop-personal' : ''}" aria-labelledby="office-workshop-heading">
      <header class="workshop-header">
        <div>
          <a class="workshop-back" data-office-focus="back" href="${personal ? '#/office' : '#/company?area=' + encodeURIComponent(area.id)}">${icon('chevLeft', 'sm')} ${t(personal ? 'workshopBack' : 'workshopBackCompany')}</a>
          <h1 id="office-workshop-heading">${t(personal ? 'nav_officeAppearance' : 'nav_companyUpgrades')}</h1>
          ${personal ? `<p class="workshop-description muted">${t('workshopPersonalHint')}</p>` : ''}
        </div>
        ${personal ? `<div class="workshop-furniture-level">
          ${icon('star', 'sm')}
          <div>
            <strong data-office-level>${esc(t('officeFurnitureLevel', { n: currentLevel }))}</strong>
            <span>${esc(nextLevel === Infinity ? t('officeFurnitureComplete') : t('officeFurnitureNext', { n: nextLevel }))}</span>
          </div>
        </div>` : `<div class="workshop-balance">
          ${icon('wallet')}
          <div><span>${t('workshopBalance')}</span><strong data-office-balance>${amount(state.balance)}</strong></div>
        </div>`}
      </header>
      ${personal ? '' : `<nav class="workshop-categories workshop-areas" aria-label="${t('workshopAreas')}">
        ${catalog.areas.map(option => `<button type="button" data-office-area="${esc(option.id)}" data-office-focus="area-${esc(option.id)}"
          aria-label="${esc(L(option.title))}" aria-pressed="${area.id === option.id}">${icon(AREA_ICONS[option.id] || 'building', 'sm')} ${t('companyArea_' + option.id)}</button>`).join('')}
      </nav>
      <p class="workshop-area-description muted">${esc(L(area.description))}</p>`}
      ${currentSlots.length > 1 ? `<nav class="workshop-categories workshop-slots" aria-label="${t('workshopCategories')}">
        ${currentSlots.map(id => `<button type="button" data-office-category="${esc(id)}" data-office-focus="category-${esc(id)}"
          aria-pressed="${id === slot}">${iconForSlot(id)} ${esc(slotName(id))}</button>`).join('')}
      </nav>` : ''}
      <div class="workshop-layout">
        <div class="workshop-stage-panel" id="workshop-room-preview" data-office-focus="stage" tabindex="-1">
          <figure class="workshop-stage">
            <div class="workshop-room">${personal ? officeSvg(room, { preview: true }) : companyAreaSvg(catalog, room, area.id)}</div>
            <figcaption class="workshop-stage-caption">
              <span>${icon(equippedRoom ? 'building' : 'eye', 'sm')} ${esc(stageLabel)}</span>
              ${comparing ? `<div class="workshop-view-options" role="group" aria-label="${t('workshopRoomView')}">
                <button type="button" data-office-view="current" data-office-focus="view-current" aria-pressed="${equippedRoom}">${t('workshopCurrent')}</button>
                <button type="button" data-office-view="preview" data-office-focus="view-preview" aria-pressed="${!equippedRoom}">${t('workshopPreview')}</button>
              </div>` : ''}
            </figcaption>
          </figure>
          ${personal ? '' : gainsMarkup(state.bonuses, officeBonuses(proposal), comparing)}
        </div>
        <div class="workshop-inventory">
          <div class="workshop-item-list" role="group" aria-label="${esc(slotName(slot))}">
            ${slotItems.map(item => itemCard(item, installed, owned.has(item.id), selected, personal, state.balance)).join('')}
          </div>
          <section class="workshop-detail" aria-labelledby="workshop-item-title" aria-busy="${busy}">
            <div class="workshop-detail-heading">
              <div><span class="upper">${esc(currentSlots.length === 1 ? L(area.title) : slotName(slot))}</span><h2 id="workshop-item-title">${esc(itemTitle(selected, personal))}</h2></div>
              ${personal ? '' : `<strong class="workshop-detail-price">${esc(cost(selected.price))}</strong>`}
            </div>
            <p class="workshop-description muted">${esc(itemDescription(selected, personal))}</p>
            ${personal ? '' : comparisonMarkup(selected, equipped)}
            ${purchaseMarkup(selected, state, installed, owned.has(selected.id), busy, personal)}
            ${comparing ? `<button type="button" class="workshop-jump" data-office-preview data-office-focus="preview-link">
              ${icon('eye', 'sm')} ${t('workshopViewRoom')}
            </button>` : ''}
            <p class="workshop-feedback ${failed ? 'red' : 'mint'}" role="status" tabindex="-1" data-office-focus="feedback">${esc(feedback)}</p>
          </section>
        </div>
      </div>
    </section>`;
    $$('.workshop-categories', el).forEach((nav, i) => { nav.scrollLeft = scroll[i] || 0; });
    if (focus) {
      const target = $$('[data-office-focus]', el).find(node => node.dataset.officeFocus === focus && !node.disabled)
        || (focus === 'action' ? $('[data-office-focus="feedback"]', el) : null);
      target?.focus({ preventScroll: true });
    }
    if (scroller.scrollLeft !== pageScroll[0] || scroller.scrollTop !== pageScroll[1]) scroller.scrollTo(...pageScroll);
  }

  async function apply(action) {
    const item = selected;
    const title = itemTitle(item, personal);
    const installedCopy = personal ? 'workshopAppearanceSaved' : 'workshopSwitched';
    busy = true;
    failed = false;
    feedback = '';
    draw('action');
    try {
      const state = await changeOffice(action, item.id);
      showEquipped = false;
      if (installedByMode(state)[item.slot] === item.id) {
        feedback = t(action === 'buy' ? 'workshopBought' : installedCopy, { item: title });
      } else if (action === 'buy' && state.owned.includes(item.id)) {
        feedback = t('workshopAlreadyOwned', { item: title });
      } else {
        failed = true;
        feedback = t('workshopSaveError');
      }
    } catch (error) {
      // The write may have reached the server before the connection dropped.
      const confirmed = error.code === 'network' && active ? await refreshOffice().catch(() => null) : null;
      if (confirmed && installedByMode(confirmed)[item.slot] === item.id) {
        feedback = t(installedCopy, { item: title });
      } else if (confirmed && action === 'buy' && confirmed.owned.includes(item.id)) {
        feedback = t('workshopAlreadyOwned', { item: title });
      } else {
        failed = true;
        feedback = t(ERROR_TEXT[error.code] || 'workshopSaveError');
      }
      if (!failed) showEquipped = false;
    } finally {
      busy = false;
      if (active) {
        const focus = activeFocus();
        draw(focus === 'action' && !failed ? 'feedback' : focus);
      }
    }
  }

  function onClick(event) {
    const button = event.target.closest('button');
    if (!button || busy || !el.contains(button)) return;
    if (button.dataset.officeArea) {
      area = catalog.areas.find(option => option.id === button.dataset.officeArea);
      slot = area.slots[0];
      selected = currentItem(slot);
    } else if (button.dataset.officeCategory) {
      slot = button.dataset.officeCategory;
      selected = currentItem(slot);
    } else if (button.dataset.officeItem) {
      selected = items.get(button.dataset.officeItem);
    } else if (button.dataset.officeView) {
      showEquipped = button.dataset.officeView === 'current';
      draw(button.dataset.officeFocus);
      return;
    } else if ('officePreview' in button.dataset) {
      showEquipped = false;
      draw('view-preview');
      $('#workshop-room-preview', el)?.scrollIntoView({ block: 'nearest' });
      return;
    } else if (button.dataset.officeAction) {
      apply(button.dataset.officeAction);
      return;
    } else {
      return;
    }
    showEquipped = false;
    feedback = '';
    draw(button.dataset.officeFocus);
  }

  draw();
  el.addEventListener('click', onClick);
  const stop = watchOffice(() => { if (!busy) draw(); });
  refreshOffice().catch(() => {
    if (!active || busy) return;
    failed = true;
    feedback = t('workshopNetworkError');
    draw();
  });
  return () => {
    active = false;
    stop();
    el.removeEventListener('click', onClick);
  };
}
