// Shared navigation port for the original SPA and the React migration.
let handlers = {};
export function registerNavigation(next) { handlers = next; }
export function go(hash) {
  if (location.hash === hash) handlers.route?.();
  else location.hash = hash;
}
export function changeLang(lang) { handlers.changeLang?.(lang); }
export function refreshChrome() { handlers.refreshChrome?.(); }
