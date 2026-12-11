const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../activate/index.html'), 'utf8');
for (const [id, href] of [
  ['open-app', '#app-download'],
  ['ios-download', 'https://apps.apple.com/app/id6749688592'],
  ['android-download', 'https://a.app.qq.com/o/simple.jsp?pkgname=com.tiny.type'],
]) assert.ok(html.includes(`id="${id}" href="${href}"`));
assert.doesNotMatch(html, /<iframe|onclick=/);
console.log('Three target URLs verified; no iframe or inline click handlers.');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../activate/activate.js'), 'utf8');
function page(userAgent = 'Android Chrome', platform = '', maxTouchPoints = 0, dataPlatform = '') {
  const events = {}, timers = new Map(), navigations = [];
  let now = 0, serial = 0;
  const button = { href: '#app-download', addEventListener: (type, fn) => events.click = fn };
  const document = { visibilityState: 'visible', getElementById: () => button, addEventListener: (type, fn) => events[type] = fn };
  vm.runInNewContext(source, {
    navigator: { userAgent, platform, maxTouchPoints, userAgentData: dataPlatform ? { platform: dataPlatform } : undefined },
    document, Date: { now: () => now },
    window: { addEventListener: (type, fn) => events[type] = fn,
      location: { assign: url => navigations.push(url) } },
    setTimeout: (fn, delay) => { timers.set(++serial, { fn, at: now + delay }); return serial; },
    clearTimeout: id => timers.delete(id),
  });
  return { button, events, document, timers, navigations,
    click(extra = {}) { const e = { button: 0, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...extra }; events.click?.(e); return e; },
    advance(ms, run = true) { now += ms; if (run) for (const [id, t] of [...timers]) if (t.at <= now) { timers.delete(id); t.fn(); } },
  };
}
for (const [ua, platform, touch] of [
  ['iPhone Safari', '', 0], ['iPhone MicroMessenger wxwork', '', 0],
  ['iPad', '', 0], ['Macintosh', 'MacIntel', 5],
]) {
  const p = page(ua, platform, touch);
  assert.equal(p.button.href, 'https://t.tinytypecdn.com/app/home');
  assert.equal(p.events.click, undefined);
  assert.equal(p.click().defaultPrevented, false);
  p.advance(10000); assert.equal(p.timers.size, 0); assert.equal(p.navigations.length, 0);
}
for (const ua of ['Android Chrome', 'Android MicroMessenger', 'Android wxwork', 'Android hi']) {
  const p = page(ua); assert.equal(p.button.href, 'tinytype://home');
  assert.equal(p.click().defaultPrevented, false); p.advance(2000);
  assert.deepEqual(p.navigations, ['https://a.app.qq.com/o/simple.jsp?pkgname=com.tiny.type']);
}
let p = page(); assert.equal(p.timers.size, 0);
assert.equal(p.click().defaultPrevented, false);
p.advance(1999); assert.equal(p.navigations.length, 0);
p.advance(1); assert.deepEqual(p.navigations, ['https://a.app.qq.com/o/simple.jsp?pkgname=com.tiny.type']);
p.events.focus(); assert.equal(p.navigations.length, 1);
for (const event of ['visibilitychange', 'pagehide']) {
  p = page(); p.click(); const stale = [...p.timers.values()][0].fn;
  if (event === 'visibilitychange') p.document.visibilityState = 'hidden';
  p.events[event](); p.document.visibilityState = 'visible'; p.events.focus();
  p.advance(10000); stale(); assert.equal(p.navigations.length, 0);
}
p = page(); p.click(); const stale = [...p.timers.values()][0].fn;
p.advance(1000); p.click(); stale(); p.advance(1999); assert.equal(p.navigations.length, 0);
p.advance(1); assert.equal(p.navigations.length, 1);
p = page(); p.click(); p.advance(10000, false); p.events.focus(); assert.equal(p.navigations.length, 1);
p = page(); p.click(); p.events.pageshow({ persisted: true }); p.advance(4000); assert.equal(p.navigations.length, 0);
p = page(); p.click({ ctrlKey: true }); assert.equal(p.timers.size, 0);
console.log('Platform routing passed: native iOS HTTPS link with no timer; Android scheme and 2-second store fallback, cancellation on departure, prompt recovery, repeated clicks, stale timers.');

for (const [ua, platform, touch, data] of [
  ['Mozilla/5.0 (Linux; Android 10; K) Chrome/131.0 Mobile Safari/537.36', '', 0, ''],
  ['Mozilla/5.0 (X11; Linux x86_64) Chrome/131.0 Safari/537.36', '', 0, 'Android'],
  ['iPhone compatible Android', '', 0, ''],
  ['Macintosh', 'MacIntel', 5, 'Android'],
]) {
  const p = page(ua, platform, touch, data);
  assert.equal(p.button.href, 'tinytype://home');
  p.click(); p.advance(2000);
  assert.deepEqual(p.navigations, ['https://a.app.qq.com/o/simple.jsp?pkgname=com.tiny.type']);
}
for (const ua of ['Windows', 'Linux x86_64', '', 'Unknown embedded browser']) {
  const p = page(ua);
  assert.equal(p.button.href, '#app-download');
  assert.equal(p.events.click, undefined);
  p.advance(10000); assert.equal(p.navigations.length, 0);
}
console.log('Android client hints, reduced UA, mixed identifiers, unknown devices, and pre-script HTML cannot fall through to the iOS link.');

// Huawei's documented ArkWeb UA formats, with a representative app suffix.
for (const ua of [
  'Mozilla/5.0 (Phone; OpenHarmony 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.0.0 Safari/537.36 ArkWeb/4.1.6.1 Mobile Xiaohongshu',
  'Mozilla/5.0 (Phone; HarmonyOS 6.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36 ArkWeb/6.0.0.42 Mobile Xiaohongshu',
  'Mozilla/5.0 ArkWeb/6.0 Mobile',
]) {
  const p = page(ua);
  assert.equal(p.button.href, 'tinytype://home');
  p.click(); p.advance(2000);
  assert.deepEqual(p.navigations, ['https://a.app.qq.com/o/simple.jsp?pkgname=com.tiny.type']);
}
console.log('HarmonyOS / OpenHarmony / ArkWeb route to the requested YingYongBao fallback, never iOS.');
