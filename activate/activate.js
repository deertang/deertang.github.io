(() => {
  'use strict';
  const scheme = 'tinytype://home';
  const stores = {
    ios: 'https://apps.apple.com/app/id6749688592',
    android: 'https://a.app.qq.com/o/simple.jsp?pkgname=com.tiny.type',
  };
  const ua = navigator.userAgent;
  const platform = /Android/i.test(ua) ? 'android'
    : /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'ios' : null;
  if (!platform) return;

  const button = document.getElementById('open-app');
  const embedded = /MicroMessenger|QQ\/|Weibo/i.test(ua);
  let timer = null;
  let pending = false;
  let leftPage = false;
  let startedAt = 0;

  function cancelFallback() {
    clearTimeout(timer);
    timer = null;
    pending = false;
  }

  function markDeparture() {
    if (!pending) return;
    leftPage = true;
    cancelFallback();
  }

  function openApp() {
    cancelFallback();
    if (document.visibilityState === 'hidden') return;
    leftPage = false;
    pending = true;
    startedAt = Date.now();

    // Browsers do not expose app installation state. A hidden/pagehide event
    // cancels the store fallback; a visible page is only a best-effort failure signal.
    timer = setTimeout(() => {
      const elapsed = Date.now() - startedAt;
      if (!pending || leftPage || document.visibilityState === 'hidden') return;
      cancelFallback();
      // A suspended tab or long-lived browser prompt is not evidence of failure.
      if (elapsed > 5000) return;

      window.location.assign(stores[platform]);
    }, 2500);
    try {
      window.location.assign(scheme);
    } catch (_) {
      // Keep the store fallback if the browser blocks the scheme.
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') markDeparture();
  });
  window.addEventListener('pagehide', markDeparture);
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      cancelFallback();
    }
  });
  button.addEventListener('click', event => {
    event.preventDefault();
    openApp();
  });
  if (!embedded) openApp();
})();
