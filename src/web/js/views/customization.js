import { t } from '../i18n.js';
import { icon } from '../icons.js';
import { $ } from '../ui.js';
import * as character from './character.js';
import * as officeShop from './office-shop.js';
import * as company from './company.js';

const TABS = [
  { id: 'wardrobe', href: '#/wardrobe', label: 'nav_wardrobe', icon: 'hanger', mod: character },
  { id: 'office-furniture', href: '#/office-furniture', label: 'nav_officeAppearance', icon: 'edit', mod: officeShop },
  { id: 'company', href: '#/company', label: 'nav_company', icon: 'building', mod: company },
  { id: 'company-upgrades', href: '#/company-upgrades', label: 'nav_companyUpgrades', icon: 'officeTools', mod: officeShop },
];

const ROUTE_TO_TAB = {
  customization: 'wardrobe',
  wardrobe: 'wardrobe',
  'office-furniture': 'office-furniture',
  'office-appearance': 'office-furniture',
  company: 'company',
  'company-upgrades': 'company-upgrades',
  'office-shop': 'company-upgrades',
};

export function render(el, { name, parts = [], q = new URLSearchParams() } = {}) {
  const requested = name === 'customization' && parts[0] ? parts[0] : name;
  const tabId = ROUTE_TO_TAB[requested] || 'wardrobe';
  const active = TABS.find(tab => tab.id === tabId) || TABS[0];

  el.innerHTML = `<div class="customization-shell">
    <nav class="tabs customization-tabs" aria-label="${t('nav_customization')}">
      ${TABS.map(tab => `<a href="${tab.href}" class="${tab.id === active.id ? 'on' : ''}" ${tab.id === active.id ? 'aria-current="page"' : ''}>
        ${icon(tab.icon, 'sm')}<span>${t(tab.label)}</span>
      </a>`).join('')}
    </nav>
    <div class="customization-panel"></div>
  </div>`;

  const panel = $('.customization-panel', el);
  return active.mod.render(panel, { name: active.id, parts: name === 'customization' ? parts.slice(1) : parts, q }) || null;
}
