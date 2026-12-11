(() => {
  'use strict';
  const button = document.getElementById('open-app');
  if (!button) return;
  const report = window.tinytypeLaunchReport || (() => {});
  const iosLink = 'https://t.tinytypecdn.com/app/home';
  const androidLink = 'slytherin://journey_detail?journey_id=157276';
  const ua = navigator.userAgent || '';
  const devicePlatform = navigator.userAgentData?.platform || '';
  const isAndroid = /Android/i.test(ua) || /Android/i.test(devicePlatform);
  const isHarmony = /OpenHarmony|HarmonyOS|ArkWeb/i.test(ua)
    || /OpenHarmony|HarmonyOS/i.test(devicePlatform);
  const useAndroidStore = isAndroid || isHarmony;
  const isIOS = !useAndroidStore && (/iPhone|iPad|iPod/i.test(ua)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

  const url = isAndroid ? androidLink : (isIOS ? iosLink : 'slytherin://home');
  report('platform', { isAndroid, isHarmony, isIOS, useAndroidStore });
  report('route', { url });
  button.addEventListener('click', event => {
    if (event.defaultPrevented || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    report(isIOS ? 'universal-link-request' : 'scheme-request', { url });
    window.location.href = url;
  });
})();
