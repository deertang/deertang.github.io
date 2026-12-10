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

  function goToStore() {
    cancelFallback();
    window.location.assign(stores[platform]);
  }

  // Restricted in-app browsers use a normal HTTPS link from the user's tap.
  // This also avoids relying on delayed navigation after a blocked scheme.
  if (embedded) button.href = stores[platform];

  function openApp() {
    cancelFallback();
    if (document.visibilityState === 'hidden') return;
    leftPage = false;
    pending = true;

    // Browsers do not expose app installation state. A hidden/pagehide event
    // cancels the store fallback; a visible page is only a best-effort failure signal.
    timer = setTimeout(() => {
      if (!pending || leftPage || document.visibilityState === 'hidden') return;
      // A blocked-protocol prompt may delay this timer. Once the page is
      // visible again, still take the user to the store instead of doing nothing.
      goToStore();
    }, 2500);
    try {
      window.location.assign(scheme);
    } catch (_) {
      goToStore();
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
    if (embedded) return;
    event.preventDefault();
    openApp();
  });
  if (!embedded) openApp();
})();
