const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../activate/index.html'), 'utf8');
for (const [id, href] of [
  ['open-app', 'tinytype://home'],
  ['ios-download', 'https://apps.apple.com/app/id6749688592'],
  ['android-download', 'https://a.app.qq.com/o/simple.jsp?pkgname=com.tiny.type'],
]) assert.ok(html.includes(`id="${id}" href="${href}"`));
assert.doesNotMatch(html, /<iframe|onclick=/);
console.log('Three target URLs verified; no iframe or inline click handlers.');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../activate/activate.js'), 'utf8');
function page(reduced = false) {
  const events = {}, timers = new Map(), scrolls = [], hashes = [];
  let now = 0, serial = 0;
  const button = { addEventListener: (type, fn) => events.click = fn };
  const downloads = { scrollIntoView: options => scrolls.push(options) };
  const document = { visibilityState: 'visible', getElementById: id => id === 'open-app' ? button : downloads, addEventListener: (type, fn) => events[type] = fn };
  vm.runInNewContext(source, {
    document, Date: { now: () => now },
    window: { addEventListener: (type, fn) => events[type] = fn,
      history: { state: null, replaceState: (state, title, hash) => hashes.push(hash) },
      matchMedia: () => ({ matches: reduced }) },
    setTimeout: (fn, delay) => { timers.set(++serial, { fn, at: now + delay }); return serial; },
    clearTimeout: id => timers.delete(id),
  });
  return { events, document, timers, scrolls, hashes,
    click(extra = {}) { const e = { button: 0, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...extra }; events.click(e); return e; },
    advance(ms, run = true) { now += ms; if (run) for (const [id, t] of [...timers]) if (t.at <= now) { timers.delete(id); t.fn(); } },
  };
}
let p = page(); assert.equal(p.timers.size, 0);
assert.equal(p.click().defaultPrevented, false);
p.advance(2999); assert.equal(p.scrolls.length, 0);
p.advance(1); assert.deepEqual(p.hashes, ['#app-download']); assert.equal(p.scrolls[0].behavior, 'smooth');
p.events.focus(); assert.equal(p.scrolls.length, 1);
for (const event of ['visibilitychange', 'pagehide']) {
  p = page(); p.click(); const stale = [...p.timers.values()][0].fn;
  if (event === 'visibilitychange') p.document.visibilityState = 'hidden';
  p.events[event](); p.document.visibilityState = 'visible'; p.events.focus();
  p.advance(10000); stale(); assert.equal(p.scrolls.length, 0);
}
p = page(); p.click(); const stale = [...p.timers.values()][0].fn;
p.advance(1000); p.click(); stale(); p.advance(2000); assert.equal(p.scrolls.length, 0);
p.advance(1000); assert.equal(p.scrolls.length, 1);
p = page(); p.click(); p.advance(10000, false); p.events.focus(); assert.equal(p.scrolls.length, 1);
p = page(); p.click(); p.events.pageshow({ persisted: true }); p.advance(4000); assert.equal(p.scrolls.length, 0);
p = page(true); p.click(); p.advance(3000); assert.equal(p.scrolls[0].behavior, 'auto');
p = page(); p.click({ ctrlKey: true }); assert.equal(p.timers.size, 0);
console.log('Anchor fallback passed: native scheme click, 3 seconds, cancellation on departure, prompt recovery, repeated clicks, stale timers, reduced motion.');
