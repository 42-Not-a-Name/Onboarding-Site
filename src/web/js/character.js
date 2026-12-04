import { S } from './state.js';
import { characterFigure } from './character-art.js';

const PREVIEW_KEY = 'lq.preview.character';

export function characterState() {
  const catalog = S.data?.cosmetics;
  return S.character || {
    appearance: catalog?.defaults || {},
    customized: false,
    unlocked: (catalog?.items || []).filter(item => !item.requirement).map(item => item.id),
    newItems: [],
    requirements: {},
    revision: 0,
  };
}

export function acceptCharacter(next) {
  if (!next || (S.character && next.revision < S.character.revision)) return characterState();
  const previous = S.character;
  if (previous && JSON.stringify(previous) === JSON.stringify(next)) return previous;
  S.character = next;
  document.dispatchEvent(new CustomEvent('lq:character', { detail: {
    appearanceChanged: JSON.stringify(previous?.appearance) !== JSON.stringify(next.appearance),
  } }));
  return next;
}

export function watchCharacter(listener) {
  const update = event => listener(characterState(), event.detail);
  document.addEventListener('lq:character', update);
  return () => document.removeEventListener('lq:character', update);
}

export function loadPreviewCharacter() {
  try { acceptCharacter(JSON.parse(sessionStorage.getItem(PREVIEW_KEY) || 'null')); } catch { /* use catalog defaults */ }
}

async function requestCharacter(payload) {
  const user = S.user;
  if (!user) throw new Error('Sign in required');
  const options = { headers: { 'x-user': user.token } };
  if (payload) {
    options.method = 'POST';
    options.headers['content-type'] = 'application/json';
    options.body = JSON.stringify(payload);
  }
  const response = await fetch('/api/me/character', options);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Could not save your character');
  return S.user === user ? acceptCharacter(result.character) : characterState();
}

export function refreshCharacter() {
  return S.preview ? Promise.resolve(characterState()) : requestCharacter();
}

export async function saveCharacter(payload) {
  if (!S.preview) return requestCharacter(payload);
  const previous = characterState();
  const next = {
    ...previous,
    appearance: { ...previous.appearance, ...payload.appearance },
    customized: previous.customized || Boolean(payload.appearance),
    revision: previous.revision + 1,
  };
  try { sessionStorage.setItem(PREVIEW_KEY, JSON.stringify(next)); } catch { /* keep this preview usable */ }
  return acceptCharacter(next);
}

export function playerFigure({ player = true, mood } = {}) {
  return characterFigure(S.data.cosmetics, characterState().appearance, { player, mood });
}

export function playerPortrait(size = 40) {
  return `<svg class="player-portrait" width="${size}" height="${size}" viewBox="-20 -80 40 40" aria-hidden="true">
    <rect x="-20" y="-80" width="40" height="40" fill="#204E42"/>
    ${playerFigure({ player: false })}
  </svg>`;
}
