const vm = require('node:vm');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../activate/activate.js'), 'utf8');
function page(ua) {
  const events = {}, timers = new Map(), navigations = [];
  let id = 0; let now = 0;
  const button = { href: 'tinytype://home', addEventListener: (t, fn) => events.click = fn };
  const doc = { visibilityState: 'visible', getElementById: () => button,
    createElement() { throw Error('App launch must not create an iframe'); },
    addEventListener: (t, fn) => events[t] = fn };
  vm.runInNewContext(source, {
    Date: { now: () => now },
    navigator: { userAgent: ua, platform: '', maxTouchPoints: 0 }, document: doc,
    window: { location: { assign: url => navigations.push(url) }, addEventListener: (t, fn) => events[t] = fn },
    setTimeout: (fn, delay) => { timers.set(++id, { fn, delay }); return id; }, clearTimeout: id => timers.delete(id),
  });
  return { advance(ms) { now += ms; }, events, button, doc, timers, navigations,
    click(extra = {}) {
      const event = { defaultPrevented: false, button: 0, preventDefault() { this.defaultPrevented = true; }, ...extra };
      events.click?.(event);
      return event;
    },
    tick() { for (const [id, { fn }] of [...timers]) { timers.delete(id); fn(); } },
  };
}
for (const ua of ['iPhone Safari', 'iPhone MicroMessenger', 'iPhone MicroMessenger wxwork/4.1', 'iPhone hi', 'Android Chrome', 'Android MicroMessenger', 'Android wxwork/4.1', 'Android hi']) {
  let p = page(ua);
  assert.equal(p.timers.size, 0); assert.equal(p.navigations.length, 0);
  assert.equal(p.click().defaultPrevented, false, 'real scheme click must remain native');
  assert.equal(p.button.href, 'tinytype://home');
  assert.equal(p.navigations.length, 0, 'JS must not navigate to the scheme');
  assert.equal([...p.timers.values()][0].delay, 4000);
  p.tick(); assert.deepEqual(p.navigations, [ua.startsWith('iPhone') ? 'https://apps.apple.com/app/id6749688592' : 'https://a.app.qq.com/o/simple.jsp?pkgname=com.tiny.type']);
  p = page(ua); p.click(); p.doc.visibilityState = 'hidden'; p.events.visibilitychange();
  p.doc.visibilityState = 'visible'; p.tick(); assert.equal(p.navigations.length, 0);
  p = page(ua); p.click(); p.events.pagehide(); p.tick(); assert.equal(p.navigations.length, 0);
  p = page(ua); p.click(); p.click(); p.tick(); assert.equal(p.navigations.length, 1);
  p = page(ua); p.click({ metaKey: true }); assert.equal(p.timers.size, 0);
  p = page(ua); p.click(); p.events.pageshow({ persisted: true }); p.tick(); assert.equal(p.navigations.length, 0);
}
// System dialog remains open past the deadline, then dismisses.
let p = page('iPhone Safari'); p.click(); p.events.blur(); p.advance(10000);
p.tick(); assert.equal(p.navigations.length, 0);
p.events.focus(); p.tick(); assert.deepEqual(p.navigations, ['https://apps.apple.com/app/id6749688592']);
// A host silently ignores the initial store request. Focus must retry it,
// and a second real tap must follow the store link without another scheme.
p = page('iPhone Safari'); p.click(); p.advance(5000); p.tick();
assert.equal(p.button.href, 'https://apps.apple.com/app/id6749688592');
p.events.focus(); p.tick(); assert.equal(p.navigations.length, 2);
assert.equal(p.click().defaultPrevented, false); assert.equal(p.timers.size, 0);
// App successfully launches while a prompt has focus; returning must not redirect.
p = page('iPhone Safari'); p.click(); p.events.blur();
p.doc.visibilityState = 'hidden'; p.events.visibilitychange(); p.advance(10000);
p.doc.visibilityState = 'visible'; p.events.visibilitychange(); p.events.focus(); p.tick();
assert.equal(p.navigations.length, 0); assert.equal(p.button.href, 'tinytype://home');
// A JS-blocking dialog without focus events delays, rather than loses, fallback.
p = page('iPhone Safari'); p.click(); p.advance(10000); p.tick();
assert.equal(p.navigations[0], 'https://apps.apple.com/app/id6749688592');
const html = fs.readFileSync(path.join(__dirname, '../activate/index.html'), 'utf8');
assert.match(html, /id="open-app" href="tinytype:\/\/home"/);
assert.doesNotMatch(html, /store-fallback|前往 App Store 下载|前往应用宝下载|下载 APP/);
console.log('Passed: native Safari/WeChat scheme anchor, no interception/iframe, 4-second platform fallback, departure cancellation, retry/history, enterprise and hi browsers app-first; prompt focus recovery, delayed timers, ignored navigation retry and native store retry.');
