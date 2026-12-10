const vm = require('node:vm');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const source = fs.readFileSync(require('node:path').join(__dirname, '../activate/activate.js'), 'utf8');
function page(ua, throws = false) {
  const events = {}, timers = new Map(), urls = [], frames = [], popupAttempts = [];
  let id = 0;
  const button = { addEventListener: (t, fn) => events.click = fn };
  const store = { hidden: true, click() { popupAttempts.push(this.href); /* WebView blocks the new window. */ } };
  const doc = {
    visibilityState: 'visible',
    getElementById: name => name === 'open-app' ? button : store,
    createElement: () => ({ remove() { this.removed = true; } }),
    body: { appendChild(frame) { if (throws) throw Error('blocked'); frames.push(frame); } },
    addEventListener: (t, fn) => events[t] = fn,
  };
  vm.runInNewContext(source, {
    navigator: { userAgent: ua, platform: '', maxTouchPoints: 0 }, document: doc,
    window: { location: { assign: url => urls.push(url) }, addEventListener: (t, fn) => events[t] = fn },
    setTimeout: fn => { timers.set(++id, fn); return id; }, clearTimeout: id => timers.delete(id),
  });
  return { button, timers, events, doc, store, urls, frames, popupAttempts, click() { events.click({ preventDefault() {} }); }, tick() { for (const [id, fn] of [...timers]) { timers.delete(id); fn(); } } };
}
for (const [ua, destination] of [
  ['iPhone MicroMessenger', 'https://apps.apple.com/cn/app/id6749688592'],
  ['iPhone QQ/9', 'https://apps.apple.com/cn/app/id6749688592'],
  ['Android MicroMessenger', 'https://a.app.qq.com/o/simple.jsp?pkgname=com.tiny.type'],
]) {
  let p = page(ua);
  assert.equal(p.urls.length, 0); assert.equal(p.frames.length, 0);
  p.click(); assert.equal(p.frames[0].src, 'tinytype://home');
  assert.equal(p.urls.length, 0, 'scheme must not replace parent document');
  p.tick(); assert.deepEqual(p.urls, [destination]); assert.equal(p.popupAttempts.length, 0); assert.equal(p.store.hidden, false);
  assert.equal(p.frames[0].removed, true);
  p = page(ua); p.click(); p.doc.visibilityState = 'hidden'; p.events.visibilitychange();
  p.doc.visibilityState = 'visible'; p.tick(); assert.equal(p.urls.length, 0);
  p = page(ua); p.click(); p.events.pagehide(); p.tick(); assert.equal(p.urls.length, 0);
  p = page(ua, true); p.click(); assert.deepEqual(p.urls, [destination]); p.tick(); assert.equal(p.urls.length, 1);
  p = page(ua); p.click(); p.click(); p.tick(); assert.equal(p.urls.length, 1);
}
for (const [ua, destination] of [
  ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) MicroMessenger/8.0 wxwork/4.1', 'https://apps.apple.com/cn/app/id6749688592'],
  ['Mozilla/5.0 (Linux; Android 15) wxwork/4.1', 'https://a.app.qq.com/o/simple.jsp?pkgname=com.tiny.type'],
]) {
  const p = page(ua);
  assert.equal(p.button.href, destination);
  assert.equal(p.button.target, '_self');
  assert.equal(p.store.target, '_self');
  assert.equal(p.events.click, undefined, 'native store link must not be intercepted');
  assert.equal(p.timers.size, 0);
  assert.equal(p.frames.length, 0);
  assert.equal(p.urls.length, 0, 'loading the page must not navigate');
}
for (const ua of ['iPhone Safari', 'Android Chrome']) {
  const p = page(ua); assert.equal(p.urls.length, 0); p.click();
  assert.equal(p.urls[0], 'tinytype://home'); p.tick(); assert.ok(p.urls[1].startsWith('https://'));
}
const html = fs.readFileSync(require('node:path').join(__dirname, '../activate/index.html'), 'utf8');
assert.match(html, /id="store-fallback"[^>]*target="_blank"[^>]*rel="noopener"/);
assert.doesNotMatch(html, /下载 APP/);
console.log('Passed: iOS/Android direct enterprise store links, other WebView isolation, blocked/throwing launch, store fallback, departure cancellation, retries, user gesture, native store anchor.');
