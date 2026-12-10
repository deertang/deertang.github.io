const vm = require('node:vm');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../activate/activate.js'), 'utf8');
function page(ua) {
  const events = {}, timers = new Map(), navigations = [];
  let id = 0;
  const button = { href: 'tinytype://home', addEventListener: (t, fn) => events.click = fn };
  const doc = { visibilityState: 'visible', getElementById: () => button,
    createElement() { throw Error('App launch must not create an iframe'); },
    addEventListener: (t, fn) => events[t] = fn };
  vm.runInNewContext(source, {
    navigator: { userAgent: ua, platform: '', maxTouchPoints: 0 }, document: doc,
    window: { location: { assign: url => navigations.push(url) }, addEventListener: (t, fn) => events[t] = fn },
    setTimeout: (fn, delay) => { timers.set(++id, { fn, delay }); return id; }, clearTimeout: id => timers.delete(id),
  });
  return { events, button, doc, timers, navigations,
    click(extra = {}) {
      const event = { defaultPrevented: false, button: 0, preventDefault() { this.defaultPrevented = true; }, ...extra };
      events.click?.(event);
      return event;
    },
    tick() { for (const [id, { fn }] of [...timers]) { timers.delete(id); fn(); } },
  };
}
for (const ua of ['iPhone Safari', 'iPhone MicroMessenger', 'Android Chrome', 'Android MicroMessenger']) {
  let p = page(ua);
  assert.equal(p.timers.size, 0); assert.equal(p.navigations.length, 0);
  assert.equal(p.click().defaultPrevented, false, 'real scheme click must remain native');
  assert.equal(p.button.href, 'tinytype://home');
  assert.equal(p.navigations.length, 0, 'JS must not navigate to the scheme');
  assert.equal([...p.timers.values()][0].delay, 4000);
  p.tick(); assert.deepEqual(p.navigations, [ua.startsWith('iPhone') ? 'https://apps.apple.com/cn/app/id6749688592' : 'https://a.app.qq.com/o/simple.jsp?pkgname=com.tiny.type']);
  p = page(ua); p.click(); p.doc.visibilityState = 'hidden'; p.events.visibilitychange();
  p.doc.visibilityState = 'visible'; p.tick(); assert.equal(p.navigations.length, 0);
  p = page(ua); p.click(); p.events.pagehide(); p.tick(); assert.equal(p.navigations.length, 0);
  p = page(ua); p.click(); p.click(); p.tick(); assert.equal(p.navigations.length, 1);
  p = page(ua); p.click({ metaKey: true }); assert.equal(p.timers.size, 0);
  p = page(ua); p.click(); p.events.pageshow({ persisted: true }); p.tick(); assert.equal(p.navigations.length, 0);
}
for (const ua of ['iPhone MicroMessenger wxwork/4.1', 'Android wxwork/4.1']) {
  const p = page(ua);
  assert.equal(p.button.href, ua.startsWith('iPhone') ? 'https://apps.apple.com/cn/app/id6749688592' : 'https://a.app.qq.com/o/simple.jsp?pkgname=com.tiny.type');
  assert.equal(p.button.target, '_self'); assert.equal(p.events.click, undefined);
  assert.equal(p.timers.size, 0); assert.equal(p.navigations.length, 0);
}
const html = fs.readFileSync(path.join(__dirname, '../activate/index.html'), 'utf8');
assert.match(html, /id="open-app" href="tinytype:\/\/home"/);
assert.doesNotMatch(html, /store-fallback|前往 App Store 下载|前往应用宝下载|下载 APP/);
console.log('Passed: native Safari/WeChat scheme anchor, no interception/iframe, 4-second platform fallback, departure cancellation, retry/history, separate enterprise store links.');
