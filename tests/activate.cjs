const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../activate/index.html'), 'utf8');
const androidStore = 'https://a.app.qq.com/o/simple.jsp?pkgname=com.tiny.type';
for (const [id, href] of [
  ['home-link', '/'],
  ['open-app', '#app-download'],
  ['ios-download', 'https://apps.apple.com/app/id6749688592'],
  ['android-download', androidStore],
]) assert.ok(html.includes(`id="${id}" href="${href}"`));
assert.doesNotMatch(html, /<iframe|onclick=/);
console.log('Four target URLs verified; no iframe or inline click handlers.');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../activate/activate.js'), 'utf8');
function page(userAgent = 'Android Chrome', platform = '', maxTouchPoints = 0, dataPlatform = '') {
  const events = {}, timers = new Map(), navigations = [], clicks = [];
  let now = 0, serial = 0;
  const button = { id: 'open-app', href: '#app-download', addEventListener: (type, fn) => events.open = fn };
  const elements = { 'open-app': button, 'android-download': { href: androidStore } };
  const document = { visibilityState: 'visible', getElementById: id => elements[id], addEventListener: (type, fn) => events[type] = fn };
  const insight = { flush: metric => {
    assert.equal(metric.measurement_name, 'tinytypeActivateClick');
    clicks.push(metric.measurement_data.button);
  } };
  const window = {
    insight,
    addEventListener: (type, fn) => events[type] = fn,
    location: { set href(url) { navigations.push(url); } },
  };
  vm.runInNewContext(source, {
    navigator: { userAgent, platform, maxTouchPoints, userAgentData: dataPlatform ? { platform: dataPlatform } : undefined },
    document, window, Date: { now: () => now },
    setTimeout: (fn, delay) => { timers.set(++serial, { fn, at: now + delay }); return serial; },
    clearTimeout: id => timers.delete(id),
  });
  return { button, events, document, window, insight, clicks, timers, navigations,
    click(extra = {}) {
      const e = { button: 0, target: { closest: () => button }, defaultPrevented: false,
        preventDefault() { this.defaultPrevented = true; }, ...extra };
      events.click(e);
      events.open(e);
      return e;
    },
    advance(ms, run = true) { now += ms; if (run) for (const [id, t] of [...timers]) if (t.at <= now) { timers.delete(id); t.fn(); } },
  };
}
for (const [ua, platform, touch] of [
  ['iPhone Safari', '', 0], ['iPhone MicroMessenger wxwork', '', 0],
  ['iPad', '', 0], ['Macintosh', 'MacIntel', 5],
]) {
  const p = page(ua, platform, touch);
  assert.equal(p.button.href, '#app-download');
  assert.equal(p.click().defaultPrevented, true);
  p.advance(10000);
  assert.equal(p.timers.size, 0);
  assert.deepEqual(p.navigations, ['https://t.tinytypecdn.com/app/home']);
  assert.deepEqual(p.clicks, ['open-app']);
}
const androidLink = 'tinytype://home';
const homeLink = 'slytherin://home';
for (const [ua, url, platform, touch, data] of [
  ['Android Chrome', androidLink], ['Android MicroMessenger', androidLink], ['Android wxwork', androidLink],
  ['Phone OpenHarmony 5.0 ArkWeb Xiaohongshu', homeLink], ['Phone HarmonyOS 6.0 Xiaohongshu', homeLink],
  ['ArkWeb Mobile', homeLink], ['Windows', homeLink], ['Linux x86_64', homeLink], ['', homeLink],
  ['Unknown embedded browser', homeLink], ['iPhone compatible Android', androidLink],
  ['Macintosh', androidLink, 'MacIntel', 5, 'Android'],
  ['Linux x86_64', androidLink, '', 0, 'Android'],
]) {
  const p = page(ua, platform, touch, data);
  assert.equal(p.button.href, '#app-download');
  assert.equal(p.click().defaultPrevented, true);
  assert.deepEqual(p.navigations, [url]);
  p.advance(2999);
  assert.deepEqual(p.navigations, [url]);
  p.advance(1);
  assert.equal(p.timers.size, 0);
  assert.deepEqual(p.navigations, url === androidLink ? [url, androidStore] : [url]);
  assert.deepEqual(p.clicks, ['open-app']);
}
for (const event of ['visibilitychange', 'pagehide']) {
  const p = page();
  p.click();
  p.document.visibilityState = event === 'visibilitychange' ? 'hidden' : 'visible';
  p.events[event]();
  p.document.visibilityState = 'visible';
  p.advance(3000);
  assert.deepEqual(p.navigations, [androidLink]);
}
const retry = page();
retry.click();
retry.advance(2000);
retry.click();
retry.advance(1000);
assert.deepEqual(retry.navigations, [androidLink, androidLink]);
retry.advance(2000);
assert.deepEqual(retry.navigations, [androidLink, androidLink, androidStore]);
assert.deepEqual(retry.clicks, ['open-app', 'open-app']);
for (const extra of [{ctrlKey: true}, {shiftKey: true}, {altKey: true}, {metaKey: true}, {button: 1}, {defaultPrevented: true}]) {
  const p = page(); p.click(extra); assert.equal(p.navigations.length, 0); assert.equal(p.timers.size, 0);
  assert.deepEqual(p.clicks, []);
}
console.log('Android launches immediately and falls back after 3 seconds only while the page stays visible.');

const late = page();
late.document.readyState = 'interactive';
late.window.insight = undefined;
late.click();
assert.deepEqual(late.navigations, [androidLink]);
assert.deepEqual(late.clicks, []);
late.window.insight = late.insight;
late.events.load();
assert.deepEqual(late.clicks, ['open-app']);

const blocked = page();
blocked.document.readyState = 'complete';
blocked.window.insight = undefined;
blocked.click();
blocked.advance(3000);
assert.deepEqual(blocked.navigations, [androidLink, androidStore]);
assert.deepEqual(blocked.clicks, []);
console.log('Only direct clicks count. A missing or late APM SDK does not delay launching the app.');
