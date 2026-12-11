(() => {
  'use strict';
  const button = document.getElementById('open-app');
  if (!button) return;
  const report = window.tinytypeLaunchReport || (() => {});
  const iosLink = 'https://t.tinytypecdn.com/app/home';
  const androidStore = 'https://a.app.qq.com/o/simple.jsp?pkgname=com.tiny.type';
  const ua = navigator.userAgent || '';
  const devicePlatform = navigator.userAgentData?.platform || '';
  const isAndroid = /Android/i.test(ua) || /Android/i.test(devicePlatform);
  const isHarmony = /OpenHarmony|HarmonyOS|ArkWeb/i.test(ua)
    || /OpenHarmony|HarmonyOS/i.test(devicePlatform);
  const useAndroidStore = isAndroid || isHarmony;
  const isIOS = !useAndroidStore && (/iPhone|iPad|iPod/i.test(ua)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

  // Never use the iOS link as a catch-all. Unknown platforms and a delayed
  // script retain the neutral download-section anchor provided by the HTML.
  report('platform', { isAndroid, isHarmony, isIOS, useAndroidStore });
  button.href = '#app-download';
  if (isIOS) {
    button.href = iosLink;
    report('route', { href: button.href });
    return;
  }
  if (!useAndroidStore) { report('unknown-platform', { href: button.href }); return; }
  button.href = 'tinytype://home';
  report('route', { href: button.href });
  let attempt = null;

  function cancel(reason = 'reset') {
    if (attempt) report('cancel', { reason });
    if (attempt) clearTimeout(attempt.timer);
    attempt = null;
  }

  function goToAndroidStore(current) {
    if (attempt !== current) return;
    if (document.visibilityState === 'hidden') {
      cancel();
      return;
    }
    cancel();
    report('store-request', { url: androidStore });
    window.location.assign(androidStore);
  }

  function resume() {
    if (!attempt || document.visibilityState === 'hidden') return;
    const current = attempt;
    clearTimeout(current.timer);
    const remaining = current.deadline - Date.now();
    if (remaining <= 0) goToAndroidStore(current);
    else current.timer = setTimeout(() => goToAndroidStore(current), remaining);
  }

  button.addEventListener('click', event => {
    if (event.defaultPrevented || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    cancel();
    if (document.visibilityState === 'hidden') return;
    attempt = { deadline: Date.now() + 2000, timer: null };
    report('timer-start', { delay: 2000 });
    resume();
    // Do not preventDefault: the user's tap follows tinytype://home directly.
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') cancel('hidden');
    else resume();
  });
  window.addEventListener('pagehide', () => cancel('pagehide'));
  window.addEventListener('pageshow', event => {
    if (event.persisted) cancel();
  });
  // A system protocol prompt can suspend the timer. Check the original
  // deadline again when it closes, without treating blur as an app launch.
  window.addEventListener('focus', resume);
})();
