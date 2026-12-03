import { S, cacheProgress, syncNow } from './state.js';

const BOOSTED = ['productivity', 'reputation'];
const BONUS_UNITS = 1_000_000;

export function officeBonuses(equipped) {
  const { items = [], limits = {} } = S.data?.office || {};
  const selected = items.filter(item => equipped[item.slot] === item.id);
  return Object.fromEntries(BOOSTED.map(stat => [
    stat, Math.min(limits[stat] || 0, selected.reduce((sum, item) => sum + (item.bonuses?.[stat] || 0), 0)),
  ]));
}

export function officeState() {
  const equipped = S.data?.office?.defaults || {};
  const starter = Object.values(equipped);
  return S.office || {
    equipped, personalEquipped: equipped, owned: starter, personalOwned: starter, personalLevel: 1,
    bonuses: officeBonuses(equipped),
    balance: S.p?.res.budget ?? 0, spent: 0, revision: 0,
  };
}

export function acceptOffice(next, { useSavedBalance = false } = {}) {
  if (!next || (S.office && next.revision < S.office.revision)) return officeState();
  const previous = S.office;
  S.office = next;
  if (S.p && !S.preview) {
    const spent = S.p.officeSpent || 0;
    const owed = Math.max(0, next.spent - spent);
    const budget = useSavedBalance && !S.p.demoMode ? next.balance : Math.max(0, S.p.res.budget - owed);
    if (spent !== next.spent || S.p.res.budget !== budget) {
      S.p.officeSpent = next.spent;
      S.p.res.budget = budget;
      cacheProgress();
    }
  }
  if (!previous || next.revision !== previous.revision) {
    document.dispatchEvent(new CustomEvent('lq:office', { detail: {
      equipmentChanged: JSON.stringify(previous?.equipped) !== JSON.stringify(next.equipped),
      personalEquipmentChanged: JSON.stringify(previous?.personalEquipped) !== JSON.stringify(next.personalEquipped),
    } }));
  }
  return next;
}

export function watchOffice(listener) {
  const update = event => listener(officeState(), event.detail);
  document.addEventListener('lq:office', update);
  return () => document.removeEventListener('lq:office', update);
}

function officeError(code) {
  return Object.assign(new Error(code), { code });
}

async function requestOffice(patch) {
  if (S.preview || !S.user) return officeState();
  const user = S.user;
  const savedAt = S.p.savedAt;
  const headers = { 'x-user': user.token };
  let response, body;
  try {
    response = await fetch('/api/me/office', patch ? {
      method: 'POST', headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify(patch),
    } : { headers });
    body = await response.json();
  } catch {
    throw officeError('network');
  }
  if (S.user !== user) return officeState();
  const updated = acceptOffice(body.office, { useSavedBalance: patch?.action === 'buy' && S.p.savedAt === savedAt });
  if (!response.ok) throw officeError(body.code || 'network');
  return updated;
}

export function refreshOffice() {
  return requestOffice();
}

export async function changeOffice(action, item) {
  if (S.preview || !S.user) throw officeError('network');
  if (action === 'buy' && !await syncNow()) throw officeError('sync_failed');
  return requestOffice({ action, item });
}

/** Grant whole points from fractional bonuses earned on actual gains below the resource cap. */
export function officeGain(stat, earned, room) {
  if (!BOOSTED.includes(stat) || earned <= 0 || room <= 0) return 0;
  const rate = officeState().bonuses[stat];
  if (!rate) return 0;
  const carry = S.p.officeBonusCarry ||= {};
  // Keep integer millionths so splitting a reward into smaller rewards gives the same total.
  const units = (carry[stat] || 0) + Math.round(earned * 1000) * rate;
  carry[stat] = units % BONUS_UNITS;
  return Math.min(Math.floor(room), Math.floor(units / BONUS_UNITS));
}
