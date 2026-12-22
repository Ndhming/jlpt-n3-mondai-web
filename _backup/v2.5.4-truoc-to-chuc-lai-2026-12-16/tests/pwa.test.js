'use strict';
/** PWA: danh sách tải sẵn trong sw.js phải khớp file / CDN đang dùng (quy tắc của project). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const PUB = path.join(__dirname, '..', 'public');
const html = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(PUB, 'sw.js'), 'utf8');
const cloud = fs.readFileSync(path.join(PUB, 'js', 'cloud.js'), 'utf8');
const shell = JSON.parse('[' + /const APP_SHELL = \[([\s\S]*?)\];/.exec(sw)[1].replace(/'/g, '"').replace(/,\s*$/, '') + ']');

test('mọi <script>/<link> nội bộ trong index.html đều có trong APP_SHELL', () => {
  const local = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1]).filter(u => !/^https?:/.test(u));
  for (const u of local) assert.ok(shell.includes(u), `${u} thiếu trong APP_SHELL của sw.js`);
});

test('mọi file trong APP_SHELL đều tồn tại', () => {
  for (const u of shell) if (u !== './') assert.ok(fs.existsSync(path.join(PUB, u)), u);
  const index = JSON.parse(fs.readFileSync(path.join(PUB, 'data', 'index.json'), 'utf8'));
  for (const f of [...index.mondai.map(m => m.file), index.tongHop.file]) assert.ok(shell.includes('data/' + f), 'data/' + f);
});

test('font Google và phiên bản Firebase SDK khớp giữa index.html, cloud.js và sw.js', () => {
  const font = /href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)"/.exec(html)[1].replace(/&amp;/g, '&');
  assert.ok(sw.includes(font), 'URL font trong sw.js khác index.html');
  const fbVer = /FIREBASE_VERSION = '([\d.]+)'/.exec(cloud)[1];
  assert.ok(sw.includes(`firebasejs/${fbVer}/`), 'phiên bản Firebase SDK trong sw.js khác cloud.js');
});

test('manifest hợp lệ và có icon', () => {
  const m = JSON.parse(fs.readFileSync(path.join(PUB, 'manifest.webmanifest'), 'utf8'));
  assert.equal(m.display, 'standalone');
  for (const icon of m.icons) assert.ok(fs.existsSync(path.join(PUB, icon.src)), icon.src);
  assert.ok(m.icons.some(i => i.purpose === 'maskable'));
});

test('font tiếng Nhật dùng UD Digi Kyokasho NK nội bộ (woff2), không còn Klee One', () => {
  const css = fs.readFileSync(path.join(PUB, 'css', 'app.css'), 'utf8');
  assert.ok(css.includes('UDDigiKyokashoNK-R.woff2'), 'app.css thiếu @font-face Regular');
  assert.ok(css.includes('UDDigiKyokashoNK-B.woff2'), 'app.css thiếu @font-face Bold');
  assert.match(css, /--jp:\s*"UD Digi Kyokasho NK"/, '--jp chưa dùng UD Digi Kyokasho NK');
  assert.ok(!css.includes('Klee One'), 'app.css vẫn còn Klee One');
  assert.ok(!html.includes('Klee+One'), 'index.html vẫn còn tải Klee One');
  assert.ok(shell.includes('fonts/UDDigiKyokashoNK-R.woff2'), 'sw.js thiếu fonts/UDDigiKyokashoNK-R.woff2');
  assert.ok(shell.includes('fonts/UDDigiKyokashoNK-B.woff2'), 'sw.js thiếu fonts/UDDigiKyokashoNK-B.woff2');
});

test('4 giống cây (sakura, orange, maple, apple) đủ 7 stage + planted trong art.js và sw.js', () => {
  const art = fs.readFileSync(path.join(PUB, 'js', 'art.js'), 'utf8');
  for (const id of ['sakura', 'orange', 'maple', 'apple']) {
    assert.match(art, new RegExp(`\\b${id}:\\s*\\{`), `art.js thiếu giống cây ${id}`);
    assert.ok(shell.includes(`img/garden/${id}-planted.webp`), `sw.js thiếu ${id}-planted.webp`);
    for (let s = 1; s <= 7; s++) {
      assert.ok(shell.includes(`img/garden/${id}-${s}.webp`), `sw.js thiếu ${id}-${s}.webp`);
    }
  }
});
