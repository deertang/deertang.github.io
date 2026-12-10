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

  const status = document.getElementById('status');
  const help = document.getElementById('help');
  const button = document.getElementById('open-app');
  const embedded = /MicroMessenger|QQ\/|Weibo/i.test(ua);
  let timer = null;
  let pending = false;
  let leftPage = false;
  let startedAt = 0;

  button.hidden = false;
  document.getElementById(platform === 'ios' ? 'android-download' : 'ios-download').hidden = true;
  help.textContent = embedded
    ? '如无法打开，请点右上角菜单，选择在浏览器中打开。'
    : '如浏览器询问是否打开 App，请选择“打开”。未安装将前往下载。';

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
    status.textContent = '正在尝试打开排版小动物…';
    // Browsers do not expose app installation state. A hidden/pagehide event
    // cancels the store fallback; a visible page is only a best-effort failure signal.
    timer = setTimeout(() => {
      const elapsed = Date.now() - startedAt;
      if (!pending || leftPage || document.visibilityState === 'hidden') return;
      cancelFallback();
      // A suspended tab or long-lived browser prompt is not evidence of failure.
      if (elapsed > 5000) {
        status.textContent = '若未打开 App，请再次点击打开，或选择下载。';
        return;
      }
      status.textContent = '正在前往下载页面…';
      window.location.assign(stores[platform]);
    }, 2500);
    try {
      window.location.assign(scheme);
    } catch (_) {
      // Keep the timer and explicit store link if the browser blocks the scheme.
      status.textContent = '请点击“打开排版小动物”，或前往下载。';
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') markDeparture();
    else if (leftPage) status.textContent = '欢迎回来，可以再次打开排版小动物。';
  });
  window.addEventListener('pagehide', markDeparture);
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      cancelFallback();
      status.textContent = '点击下方按钮打开排版小动物。';
    }
  });
  document.querySelectorAll('.download, .home').forEach(link => link.addEventListener('click', cancelFallback));
  button.addEventListener('click', openApp);
  if (embedded) {
    status.textContent = '点击下方按钮打开 App，或前往下载。';
  } else {
    openApp();
  }
})();
