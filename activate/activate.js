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
  let timer = null;
  let phase = 'idle';
  let deadline = 0;
  let blurred = false;

  function clearTimer() {
    clearTimeout(timer);
    timer = null;
  }

  function reset() {
    clearTimer();
    phase = 'idle';
    blurred = false;
    button.href = scheme;
  }

  function goToStore() {
    clearTimer();
    if (phase === 'idle' || blurred || document.visibilityState === 'hidden') return;
    // A navigation request is NOT proof that the host accepted it. Keep this
    // attempt recoverable on focus, and make the existing button a native
    // store link if an automatic navigation is ignored. No extra UI is added.
    phase = 'store';
    button.href = stores[platform];
    try {
      window.location.assign(stores[platform]);
    } catch (_) {
      // The same button can still be tapped as a real HTTPS link.
    }
  }

  function resumeFallback() {
    clearTimer();
    if (phase === 'idle' || blurred || document.visibilityState === 'hidden') return;
    timer = setTimeout(goToStore, Math.max(100, deadline - Date.now()));
  }

  // Focus loss alone can be a system prompt, not a successful app launch.
  // Pause navigation during that prompt; retry when focus returns. If a modal
  // suspends JS without blur/focus events, the original timeout runs on resume.
  window.addEventListener('blur', () => {
    if (phase === 'idle') return;
    blurred = true;
    clearTimer();
  });
  window.addEventListener('focus', () => {
    blurred = false;
    resumeFallback();
  });
  document.addEventListener('visibilitychange', () => {
    // A real departure may be an app launch or tab switch: never send users
    // to the store automatically after they return from either one.
    if (document.visibilityState === 'hidden') reset();
    else resumeFallback();
  });
  window.addEventListener('pagehide', reset);
  window.addEventListener('pageshow', event => {
    if (event.persisted) reset();
    else resumeFallback();
  });

  button.href = scheme;
  button.addEventListener('click', event => {
    if (event.defaultPrevented || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (phase === 'store') return; // Follow the HTTPS link with a real tap.
    reset();
    if (document.visibilityState === 'hidden') return;
    phase = 'waiting';
    deadline = Date.now() + 4000;
    resumeFallback();
    // Leave the native tinytype://home anchor click untouched.
  });
})();
