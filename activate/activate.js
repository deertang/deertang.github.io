(() => {
  'use strict';
  const scheme = 'tinytype://home';
  const stores = {
    ios: 'https://apps.apple.com/cn/app/id6749688592',
    android: 'https://a.app.qq.com/o/simple.jsp?pkgname=com.tiny.type',
  };
  const ua = navigator.userAgent;
  const platform = /Android/i.test(ua) ? 'android'
    : /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'ios' : null;
  if (!platform) return;

  const button = document.getElementById('open-app');
  // Work WeChat: follow a real HTTPS link directly from the user's tap.
  // Do not consume the gesture with a scheme, timer, iframe or new window.
  if (/wxwork/i.test(ua)) {
    button.href = stores[platform];
    button.target = '_self';
    return;
  }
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
    // A synthetic click on target=_blank can be blocked after the launch
    // consumes user activation. Navigate this document, without a popup.
    window.location.assign(stores[platform]);
  }

  function scheduleFallback() {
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
    }, 4000);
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
  // Let the user's real tap follow the scheme anchor. In particular, do not
  // replace it with an iframe or a scripted navigation in iOS / WeChat.
  button.href = scheme;
  button.addEventListener('click', event => {
    if (event.defaultPrevented || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    scheduleFallback();
  });
  // Only a user tap initiates an external app; loading the page never navigates.
})();
