(() => {
  'use strict';
  if (new URLSearchParams(window.location.search).get('debug') !== 'launch') return;
  const key = 'tinytype-launch-diagnostics-v1';
  let lines = [];
  try { lines = JSON.parse(sessionStorage.getItem(key) || '[]'); } catch (_) {}
  if (!Array.isArray(lines)) lines = [];
  const panel = document.createElement('details');
  panel.style.cssText = 'position:fixed;bottom:8px;right:8px;z-index:1000;width:min(420px,calc(100vw - 16px));background:#fff;color:#111;border:1px solid #888;border-radius:8px;padding:8px;font:12px/1.4 monospace;text-align:left';
  const summary = document.createElement('summary');
  summary.textContent = '唤起诊断（仅本机，点击展开）';
  const output = document.createElement('textarea');
  output.readOnly = true;
  output.setAttribute('aria-label', '唤起诊断记录');
  output.style.cssText = 'display:block;width:100%;height:260px;max-height:45vh;margin-top:8px;box-sizing:border-box;font:12px/1.4 monospace;color:#111;background:#fff;white-space:pre-wrap';
  panel.append(summary, output);
  document.body.appendChild(panel);
  function report(event, data = {}) {
    lines.push(new Date().toISOString() + ' ' + event + ' ' + JSON.stringify(data));
    lines = lines.slice(-32);
    output.value = lines.join('\n');
    try { sessionStorage.setItem(key, JSON.stringify(lines)); } catch (_) {}
    if (event === 'tap') panel.open = true;
  }
  window.tinytypeLaunchReport = report;
  report('load', { version: 'android-diagnostics-14', userAgent: navigator.userAgent, platform: navigator.platform, touch: navigator.maxTouchPoints, clientPlatform: navigator.userAgentData?.platform || '', visibility: document.visibilityState });
  document.addEventListener('visibilitychange', () => report('visibility', { state: document.visibilityState }));
  window.addEventListener('pagehide', event => report('pagehide', { persisted: event.persisted }));
  window.addEventListener('pageshow', event => report('pageshow', { persisted: event.persisted }));
  window.addEventListener('blur', () => report('blur'));
  window.addEventListener('focus', () => report('focus'));
  document.getElementById('open-app')?.addEventListener('click', event => report('tap', { href: event.currentTarget.href, visibility: document.visibilityState }), true);
})();
