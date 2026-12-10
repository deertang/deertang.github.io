const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../activate/index.html'), 'utf8');
for (const [id, href] of [
  ['open-app', 'tinytype://home'],
  ['ios-download', 'https://apps.apple.com/app/id6749688592'],
  ['android-download', 'https://a.app.qq.com/o/simple.jsp?pkgname=com.tiny.type'],
]) assert.ok(html.includes(`id="${id}" href="${href}"`));
assert.doesNotMatch(html, /<script[^>]*activate\.js|<iframe|onclick=/);
console.log('Three native links verified; no activation interception script.');
