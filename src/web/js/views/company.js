import { S, L, RES_ICON } from '../state.js';
import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { $$, esc } from '../ui.js';
import { officeState, refreshOffice, watchOffice } from '../office.js';
import { companyAreaSvg, companyItemSvg } from '../company-art.js';

const AREA_ICONS = {
  workstations: 'officeTools', technology: 'cpu', facilities: 'chat',
  meetings: 'users', reception: 'flag', environment: 'sprout',
};
const COPY = {
  en: {
    areas: 'Company areas',
    installed: 'Installed equipment',
    common: 'Visit the common space',
    gains: 'Company gain multipliers',
    productivity: 'Productivity gain',
    reputation: 'Reputation gain',
  },
  cs: {
    areas: 'Firemní prostory',
    installed: 'Aktuální vybavení',
    common: 'Navštívit společný prostor',
    gains: 'Firemní násobiče zisků',
    productivity: 'Zisk produktivity',
    reputation: 'Zisk reputace',
  },
};

export function render(el, { q }) {
  const scroller = el.closest('.monitor-screen') ? (el.closest('#view') || el) : document.scrollingElement;
  const catalog = S.data.office;
  let area = catalog.areas.find(entry => entry.id === q.get('area')) || catalog.areas[0];
  const items = new Map(catalog.items.map(item => [item.id, item]));
  const copy = COPY[S.lang] || COPY.en;

  function draw(focus = document.activeElement?.dataset.companyFocus) {
    const scroll = [scroller.scrollLeft, scroller.scrollTop];
    const state = officeState();
    const upgrades = `#/company-upgrades?area=${encodeURIComponent(area.id)}`;
    el.innerHTML = `<section class="office-workshop company-view" aria-labelledby="company-heading">
      <header class="workshop-header">
        <h1 id="company-heading">${t('nav_company')}</h1>
        <a class="btn primary" href="${upgrades}" data-company-focus="upgrades">${icon('officeTools', 'sm')} ${t('nav_companyUpgrades')}</a>
      </header>
      <nav class="workshop-categories workshop-areas" aria-label="${copy.areas}">
        ${catalog.areas.map(entry => `<a href="#/company?area=${encodeURIComponent(entry.id)}"
          data-company-area="${esc(entry.id)}" data-company-focus="area-${esc(entry.id)}"
          aria-label="${esc(L(entry.title))}" ${entry.id === area.id ? 'aria-current="page"' : ''}>
          ${icon(AREA_ICONS[entry.id] || 'building', 'sm')} ${t('companyArea_' + entry.id)}
        </a>`).join('')}
      </nav>
      <div class="workshop-layout">
        <div class="workshop-stage-panel">
          <figure class="workshop-stage">
            <div class="workshop-room">${companyAreaSvg(catalog, state.equipped, area.id)}</div>
            <figcaption class="workshop-stage-caption">
              <span>${icon('building', 'sm')} ${esc(t('workshopCurrentArea', { area: L(area.title) }))}</span>
            </figcaption>
          </figure>
          <section class="workshop-gains" aria-label="${copy.gains}">
            ${['productivity', 'reputation'].map(stat => `<div class="workshop-gain" data-stat="${stat}">
              <span class="workshop-gain-name">${icon(RES_ICON[stat], 'sm')} ${copy[stat]}</span>
              <strong>×${(1 + state.bonuses[stat] / 1000).toFixed(3)}</strong>
            </div>`).join('')}
          </section>
        </div>
        <section class="workshop-detail company-installed">
          <h2>${esc(L(area.title))}</h2>
          <p class="muted small">${esc(L(area.description))}</p>
          <h3>${copy.installed}</h3>
          <ul class="company-installed-list">
            ${area.slots.map(slot => items.get(state.equipped[slot] || catalog.defaults[slot])).filter(Boolean).map(item => `
              <li><a href="${upgrades}&amp;item=${encodeURIComponent(item.id)}" data-company-focus="item-${esc(item.id)}">
                <span class="company-installed-art">${companyItemSvg(item)}</span>
                <strong>${esc(L(item.title))}</strong>${icon('chevRight', 'sm')}
              </a></li>`).join('')}
          </ul>
          ${area.id === 'facilities' ? `<a class="btn" href="#/kitchen" data-company-focus="common">${icon('chat', 'sm')} ${copy.common}</a>` : ''}
        </section>
      </div>
    </section>`;
    if (focus) $$('[data-company-focus]', el).find(node => node.dataset.companyFocus === focus)?.focus({ preventScroll: true });
    if (scroller.scrollLeft !== scroll[0] || scroller.scrollTop !== scroll[1]) scroller.scrollTo(...scroll);
  }

  function selectArea(event) {
    const link = event.target.closest('[data-company-area]');
    if (!link || event.button || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    if (link.dataset.companyArea === area.id) return;
    area = catalog.areas.find(entry => entry.id === link.dataset.companyArea);
    history.replaceState(history.state, '', link.href);
    draw(link.dataset.companyFocus);
  }

  draw();
  el.addEventListener('click', selectArea);
  const unwatch = watchOffice((_, { equipmentChanged }) => { if (equipmentChanged) draw(); });
  refreshOffice().catch(() => { /* Keep the last confirmed company layout. */ });
  return () => {
    unwatch();
    el.removeEventListener('click', selectArea);
  };
}
