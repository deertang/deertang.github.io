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
  const downloadUrl = stores[platform];
  let attempt = null;
  let manualDownload = false;

  function cleanup() {
    if (!attempt) return;
    const previous = attempt;
    attempt = null;
    clearTimeout(previous.timer);
    previous.frame.remove();
  }

  function leavePage() {
    cleanup();
    manualDownload = false;
  }

  function openApp() {
    cleanup();
    if (document.visibilityState === 'hidden') return;
    const frame = document.createElement('iframe');
    frame.hidden = true;
    frame.title = '打开排版小动物';
    const current = { frame, timer: null };
    attempt = current;
    // Set the fallback before requesting the protocol so synchronous browser
    // events can cancel it. Old queued callbacks cannot affect a newer attempt.
    current.timer = setTimeout(() => {
      if (attempt !== current) return;
      if (document.visibilityState === 'hidden') {
        leavePage();
        return;
      }
      cleanup();
      manualDownload = true;
      try {
        window.location.assign(downloadUrl);
      } catch (_) {
        // The existing button remains a native link to the same download URL.
      }
    }, 3000);
    try {
      frame.src = scheme;
      document.body.appendChild(frame);
    } catch (_) {
      // A rejected iframe/protocol still follows the same 3-second fallback.
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') leavePage();
  });
  window.addEventListener('pagehide', leavePage);
  window.addEventListener('pageshow', event => {
    if (event.persisted) leavePage();
  });

  // One address for automatic and manual downloads. The first normal tap is
  // intercepted only to attempt the scheme in an iframe, never in this page.
  button.href = downloadUrl;
  button.target = '_self';
  button.addEventListener('click', event => {
    if (event.defaultPrevented || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (manualDownload) return;
    event.preventDefault();
    openApp();
  });
})();
