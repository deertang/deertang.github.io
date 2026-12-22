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

  function ignoreClick(event) {
    return event.defaultPrevented || event.button > 0
      || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
  }

  const trackedButtons = new Set(['home-link', 'open-app', 'ios-download', 'android-download']);
  function reportButton(name, id) {
    const send = () => window.insight?.flush({
      measurement_name: name,
      measurement_data: { button: id },
    });
    if (window.insight) send();
    else if (document.readyState !== 'complete') window.addEventListener('load', send, { once: true });
  }

  // Capture the user's action before the launch handler changes location.
  // The Android timeout navigates directly and must not count as a store click.
  document.addEventListener('click', event => {
    if (ignoreClick(event)) return;
    const id = event.target.closest('a')?.id;
    if (trackedButtons.has(id)) reportButton('tinytypeActivateClick', id);
  }, true);

  if (window.IntersectionObserver) {
    const pending = new Set([...document.querySelectorAll('a[id]')].filter(link => trackedButtons.has(link.id)));
    // A zero threshold can count a link whose edge only touches the viewport.
    const threshold = 0.01;
    const observer = new IntersectionObserver(entries => {
      if (document.visibilityState !== 'visible') return;
      for (const { target, intersectionRatio } of entries) {
        if (intersectionRatio < threshold || !pending.delete(target)) continue;
        observer.unobserve(target);
        reportButton('tinytypeActivateExposure', target.id);
      }
      if (!pending.size) document.removeEventListener('visibilitychange', observeVisibleButtons);
    }, { threshold });

    function observeVisibleButtons() {
      observer.disconnect();
      if (document.visibilityState === 'visible') {
        for (const target of pending) observer.observe(target);
      }
    }
    document.addEventListener('visibilitychange', observeVisibleButtons);
    observeVisibleButtons();
  }

  report('platform', { isAndroid, isHarmony, isIOS, useAndroidStore });
  report('route', { url });
  button.addEventListener('click', event => {
    if (ignoreClick(event)) return;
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
