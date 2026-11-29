// Silent app updates. The service worker installs a new version in the background; it is switched on
// only when nobody notices: while the app is in the background, or right at a cold start.
const started = performance.now();

export function registerUpdates() {
  if (!('serviceWorker' in navigator) || ['localhost', '127.0.0.1'].includes(location.hostname)) return;
  navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then((reg) => {
    const activate = () => {
      const fresh = performance.now() - started < 4000;
      if (reg.waiting && (document.visibilityState === 'hidden' || fresh)) reg.waiting.postMessage('activate');
    };
    const check = () => reg.update().catch(() => {});
    reg.addEventListener('updatefound', () => {
      reg.installing?.addEventListener('statechange', activate);
    });
    activate();
    let last = 0;
    document.addEventListener('visibilitychange', () => {
      activate();
      if (document.visibilityState === 'visible' && Date.now() - last > 60_000) {
        last = Date.now();
        check();
      }
    });
    setInterval(check, 30 * 60_000);
  });

  // The new version took over: reload now if nobody sees it, otherwise as soon as the app is hidden.
  let reloading = false;
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    const go = () => {
      reloading = true;
      location.reload();
    };
    if (document.visibilityState === 'hidden' || performance.now() - started < 4000) go();
    else document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && go(), { once: true });
  });
}
