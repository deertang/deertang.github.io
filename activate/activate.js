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
  const embedded = /wxwork|MicroMessenger|QQ\/|Weibo|Lark|DingTalk/i.test(ua);
  const storeLink = document.getElementById('store-fallback');
  storeLink.href = stores[platform];
  storeLink.textContent = platform === 'ios' ? '前往 App Store 下载' : '前往应用宝下载';
  // Work WeChat: follow a real HTTPS link directly from the user's tap.
  // Do not consume the gesture with a scheme, timer, iframe or new window.
  if (/wxwork/i.test(ua)) {
    button.href = stores[platform];
    button.target = '_self';
    storeLink.target = '_self';
    return;
  }
  let frame = null;
  let timer = null;
  let pending = false;
  let leftPage = false;

  function cancelFallback() {
    clearTimeout(timer);
    timer = null;
    pending = false;
    if (frame) frame.remove();
    frame = null;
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
    // Keep the manual link available if the host also denies navigation.
    storeLink.hidden = false;
    window.location.assign(stores[platform]);
  }

  function openApp() {
    cancelFallback();
    if (document.visibilityState === 'hidden') return;
    leftPage = false;
    pending = true;
    // Remain usable even if a host visibility event cancels automatic fallback.
    storeLink.hidden = false;

    // Browsers do not expose app installation state. A hidden/pagehide event
    // cancels the store fallback; a visible page is only a best-effort failure signal.
    timer = setTimeout(() => {
      if (!pending || leftPage || document.visibilityState === 'hidden') return;
      // A blocked-protocol prompt may delay this timer. Once the page is
      // visible again, still take the user to the store instead of doing nothing.
      goToStore();
    }, 2500);
    try {
      if (embedded) {
        // A rejected custom protocol must not replace the activation document
        // and destroy its fallback timer in an embedded WebView.
        frame = document.createElement('iframe');
        frame.hidden = true;
        frame.title = '打开排版小动物';
        frame.src = scheme;
        document.body.appendChild(frame);
      } else {
        window.location.assign(scheme);
      }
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
    event.preventDefault();
    openApp();
  });
  // Only a user tap initiates an external app; loading the page never navigates.
})();
