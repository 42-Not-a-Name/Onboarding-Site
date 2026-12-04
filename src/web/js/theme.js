// Škoda Flow light / dark themes.
// CSS reads the tokens from [data-theme] on <html>; SVG that is generated in JS reads the same palette
// through C (a live proxy), so every view re-renders in the right colours after a theme switch.

const KEY = 'lq.theme';

/** Stored preference: 'light' | 'dark' | 'system' (default: light, the Flow default). */
export function themePref() {
  try { return localStorage.getItem(KEY) || 'light'; } catch { return 'light'; }
}
/** The theme that is actually shown. */
export function theme() {
  const p = themePref();
  if (p === 'system') return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  return p;
}
export function applyTheme() {
  const t = theme();
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#161718' : '#FFFFFF');
}
export function setTheme(pref) {
  try { localStorage.setItem(KEY, pref); } catch { /* private mode */ }
  applyTheme();
  document.dispatchEvent(new CustomEvent('lq:theme', { detail: theme() }));
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
  if (themePref() === 'system') setTheme('system');
});

// Brand + Flow palette for JS-drawn SVG (journey map, badges, rings…)
const BRAND = { emerald: '#0E3A2F', electric: '#78FAAE' };
const PALETTE = {
  light: {
    ...BRAND, rep: '#E52E3A', bud: '#F59A00', pro: '#0B6BD3', repText: '#C41F2B', budText: '#A65400', proText: '#0A5BB5',
    box: '#78FAAE', boxFg: '#0E3A2F', boxFacet: '#0E3A2F',
    bg: '#FFFFFF', surface: '#F1F1F1', surface2: '#E4E4E4', card: '#FFFFFF',
    text: '#161718', text2: '#464748', text3: '#7C7D7E',
    ink: '#0E3A2F', brand: '#31694B', brandWash: '#E8FFF1',
    line: '#E4E4E4', line2: '#D8D8D8', line3: '#C4C6C7',
    locked: '#F1F1F1', lockedStroke: '#C4C6C7', lockedText: '#7C7D7E',
    sim: '#78FAAE', simText: '#0E3A2F', simRing: '#0E3A2F',
    done: '#0E3A2F', doneText: '#78FAAE',
    labelBg: '#FFFFFF', bandOn: 'rgba(241,241,241,.55)', bandOff: 'rgba(22,23,24,.03)',
    track: '#D8D8D8', shadow: 'rgba(22,23,24,.12)',
  },
  dark: {
    ...BRAND, rep: '#F15252', bud: '#F7B046', pro: '#1ED4DF', repText: '#FF7A7A', budText: '#F7B046', proText: '#1ED4DF',
    box: '#0E3A2F', boxFg: '#78FAAE', boxFacet: '#78FAAE',
    bg: '#161718', surface: '#232425', surface2: '#303132', card: '#232425',
    text: '#FFFFFF', text2: '#C4C6C7', text3: '#9E9FA0',
    ink: '#FFFFFF', brand: '#78FAAE', brandWash: 'rgba(120,250,174,.14)',
    line: '#303132', line2: '#464748', line3: '#5A5B5C',
    locked: '#232425', lockedStroke: '#464748', lockedText: '#9E9FA0',
    sim: '#78FAAE', simText: '#0E3A2F', simRing: '#78FAAE',
    done: '#0E3A2F', doneText: '#78FAAE',
    labelBg: '#232425', bandOn: 'rgba(48,49,50,.45)', bandOff: 'rgba(255,255,255,.02)',
    track: '#464748', shadow: 'rgba(0,0,0,.45)',
  },
};
/** C.emerald, C.card … always in the current theme. */
export const C = new Proxy({}, { get: (_, k) => PALETTE[theme()][k] });
