(() => {
  'use strict';
  const button = document.getElementById('open-app');
  if (!button) return;
  const report = window.tinytypeLaunchReport || (() => {});
  const iosLink = 'https://t.tinytypecdn.com/app/home';
  const ua = navigator.userAgent || '';
  const devicePlatform = navigator.userAgentData?.platform || '';
  const isAndroid = /Android/i.test(ua) || /Android/i.test(devicePlatform);
  const isHarmony = /OpenHarmony|HarmonyOS|ArkWeb/i.test(ua)
    || /OpenHarmony|HarmonyOS/i.test(devicePlatform);
  const useAndroidStore = isAndroid || isHarmony;
  const isIOS = !useAndroidStore && (/iPhone|iPad|iPod/i.test(ua)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

  // Preserve the neutral HTML anchor until platform routing is initialized.
  report('platform', { isAndroid, isHarmony, isIOS, useAndroidStore });
  button.href = '#app-download';
  if (isIOS) {
    button.href = iosLink;
    report('route', { href: button.href });
    return;
  }
  // Non-iOS clicks launch only; the previous fallback timer is removed.
  button.href = 'slytherin://home';
  report('route', { href: button.href });
  button.addEventListener('click', event => {
    if (event.defaultPrevented || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    report('scheme-request', { url: 'slytherin://home' });
    window.location.href = 'slytherin://home';
  });
})();
