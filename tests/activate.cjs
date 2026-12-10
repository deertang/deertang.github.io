const vm = require('node:vm');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../activate/activate.js'), 'utf8');
function page(ua, { throwFrame = false, throwStore = false, platform = '', touch = 0 } = {}) {
  const events = {}, timers = new Map(), navigations = [], frames = [];
  let id = 0, now = 0;
  const button = { href: 'tinytype://home', addEventListener: (t, fn) => events.click = fn };
  const doc = {
    visibilityState: 'visible', getElementById: () => button,
    createElement(tag) {
      assert.equal(tag, 'iframe');
      const frame = { remove() { this.removed = true; } };
      frames.push(frame); return frame;
    },
    body: { appendChild(frame) { if (throwFrame) throw Error('blocked'); frame.attached = true; } },
    addEventListener: (t, fn) => events[t] = fn,
  };
  vm.runInNewContext(source, {
    navigator: { userAgent: ua, platform, maxTouchPoints: touch }, document: doc,
    window: { location: { assign: url => { navigations.push(url); if (throwStore) throw Error('blocked'); } }, addEventListener: (t, fn) => events[t] = fn },
    setTimeout: (fn, delay) => { timers.set(++id, { fn, at: now + delay }); return id; }, clearTimeout: id => timers.delete(id),
  });
  return { events, button, doc, timers, navigations, frames,
    click(extra = {}) {
      const event = { defaultPrevented: false, button: 0, preventDefault() { this.defaultPrevented = true; }, ...extra };
      events.click?.(event); return event;
    },
    tick(ms) { now += ms; for (const [id, { fn, at }] of [...timers]) if (at <= now) { timers.delete(id); fn(); } },
  };
}
const ios = 'https://apps.apple.com/app/id6749688592';
const android = 'https://a.app.qq.com/o/simple.jsp?pkgname=com.tiny.type';
for (const ua of ['iPhone Safari', 'iPhone MicroMessenger', 'iPhone wxwork/4.1', 'iPhone hi', 'Android Chrome', 'Android MicroMessenger', 'Android wxwork/4.1', 'Android hi']) {
  const destination = ua.startsWith('iPhone') ? ios : android;
  let p = page(ua);
  assert.equal(p.frames.length, 0); assert.equal(p.timers.size, 0);
  assert.equal(p.button.href, destination);
  assert.equal(p.click().defaultPrevented, true);
  assert.equal(p.frames[0].src, 'tinytype://home'); assert.equal(p.frames[0].hidden, true);
  assert.equal(p.frames[0].attached, true); assert.equal(p.navigations.length, 0);
  p.tick(2999); assert.equal(p.navigations.length, 0);
  p.tick(1); assert.deepEqual(p.navigations, [destination]);
  assert.equal(p.frames[0].removed, true); assert.equal(p.timers.size, 0);
  assert.equal(p.click().defaultPrevented, false, 'manual retry must follow the same native download URL');
  assert.equal(p.button.href, p.navigations[0]); assert.equal(p.frames.length, 1);
  for (const event of ['visibilitychange', 'pagehide']) {
    p = page(ua); p.click();
    const stale = [...p.timers.values()][0].fn;
    if (event === 'visibilitychange') p.doc.visibilityState = 'hidden';
    p.events[event]();
    assert.equal(p.timers.size, 0); assert.equal(p.frames[0].removed, true);
    p.doc.visibilityState = 'visible'; p.events.visibilitychange();
    p.tick(10000); stale(); assert.equal(p.navigations.length, 0);
    assert.equal(p.click().defaultPrevented, true, 'returning users can try opening the app again');
  }
  p = page(ua); p.click(); const stale = [...p.timers.values()][0].fn;
  p.tick(1000); p.click(); assert.equal(p.frames[0].removed, true);
  stale(); p.tick(2000); assert.equal(p.navigations.length, 0);
  p.tick(1000); assert.deepEqual(p.navigations, [destination]);
  p = page(ua, { throwFrame: true, throwStore: true }); p.click(); p.tick(3000);
  assert.equal(p.frames[0].removed, true); assert.equal(p.click().defaultPrevented, false);
  p = page(ua); p.click(); p.doc.visibilityState = 'hidden'; p.tick(3000);
  assert.equal(p.navigations.length, 0); assert.equal(p.frames[0].removed, true);
  p = page(ua); p.click(); p.events.pageshow({ persisted: true }); p.tick(3000);
  assert.equal(p.navigations.length, 0); assert.equal(p.frames[0].removed, true);
}
let p = page('Macintosh', { platform: 'MacIntel', touch: 5 }); p.click(); p.tick(3000);
assert.deepEqual(p.navigations, [ios]);
p = page('Windows'); assert.equal(p.events.click, undefined); assert.equal(p.timers.size, 0);
const html = fs.readFileSync(path.join(__dirname, '../activate/index.html'), 'utf8');
assert.doesNotMatch(html, /store-fallback|前往 App Store 下载|前往应用宝下载|下载 APP/);
console.log('Passed: iframe launch, exact 3-second fallback, platform/manual URLs, hide/pagehide cleanup, no redirect on return, stale callback/retry protection, blocked iframe/store, iPad and desktop.');
