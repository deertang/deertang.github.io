(() => {
  'use strict';
  const button = document.getElementById('open-app');
  if (!button) return;
  const report = window.tinytypeLaunchReport || (() => {});
  const iosLink = 'https://t.tinytypecdn.com/app/home';
  const androidLink = 'tinytype://home';
  const ua = navigator.userAgent || '';
  const devicePlatform = navigator.userAgentData?.platform || '';
  const isAndroid = /Android/i.test(ua) || /Android/i.test(devicePlatform);
  const isHarmony = /OpenHarmony|HarmonyOS|ArkWeb/i.test(ua)
    || /OpenHarmony|HarmonyOS/i.test(devicePlatform);
  const useAndroidStore = isAndroid || isHarmony;
  const isIOS = !useAndroidStore && (/iPhone|iPad|iPod/i.test(ua)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

  const url = isAndroid ? androidLink : (isIOS ? iosLink : 'slytherin://home');
  const androidStore = isAndroid ? document.getElementById('android-download')?.href : null;
  let fallbackTimer;

  if (androidStore) {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') clearTimeout(fallbackTimer);
    });
    window.addEventListener('pagehide', () => clearTimeout(fallbackTimer));
  }

  report('platform', { isAndroid, isHarmony, isIOS, useAndroidStore });
  report('route', { url });
  button.addEventListener('click', event => {
    if (event.defaultPrevented || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (androidStore && document.visibilityState === 'visible') {
      clearTimeout(fallbackTimer);
      const delay = 3000;
      report('timer-start', { delay });
      fallbackTimer = setTimeout(() => {
        if (document.visibilityState !== 'visible') return;
        report('store-request', { url: androidStore });
        window.location.href = androidStore;
      }, delay);
    }
    report(isIOS ? 'universal-link-request' : 'scheme-request', { url });
    window.location.href = url;
  });
})();
