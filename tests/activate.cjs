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
      location: { set href(url) { navigations.push(url); }, assign: url => navigations.push(url) } },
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
for (const [ua, platform, touch, data] of [
  ['Android Chrome'], ['Android MicroMessenger'], ['Android wxwork'],
  ['Phone OpenHarmony 5.0 ArkWeb Xiaohongshu'], ['Phone HarmonyOS 6.0 Xiaohongshu'],
  ['ArkWeb Mobile'], ['Windows'], ['Linux x86_64'], [''],
  ['Unknown embedded browser'], ['iPhone compatible Android'],
  ['Macintosh', 'MacIntel', 5, 'Android'],
  ['Linux x86_64', '', 0, 'Android'],
]) {
  const p = page(ua, platform, touch, data);
  assert.equal(p.button.href, 'slytherin://home');
  assert.equal(p.click().defaultPrevented, true);
  assert.deepEqual(p.navigations, ['slytherin://home']);
  p.advance(10000);
  assert.equal(p.timers.size, 0);
  assert.deepEqual(p.navigations, ['slytherin://home']);
  p.click();
  assert.deepEqual(p.navigations, ['slytherin://home', 'slytherin://home']);
}
for (const extra of [{ctrlKey: true}, {button: 1}, {defaultPrevented: true}]) {
  const p = page(); p.click(extra); assert.equal(p.navigations.length, 0);
}
console.log('iOS keeps its native HTTPS link; every non-iOS platform assigns slytherin://home with no fallback timer, including repeated clicks.');
