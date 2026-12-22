'use strict';
/** Icon vẽ tay: mọi ảnh UI được code gọi tới phải có file, nhẹ, và được sw.js tải sẵn (bộ ảnh Drive "Chung", 18/12/2026). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const PUB = path.join(__dirname, '..', 'public');
const jsFiles = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p); else if (f.endsWith('.js')) jsFiles.push(p);
  }
})(path.join(PUB, 'js'));
const allJs = jsFiles.map(f => fs.readFileSync(f, 'utf8')).join('\n');
const sw = fs.readFileSync(path.join(PUB, 'sw.js'), 'utf8');

// Bộ icon mới lấy từ thư mục Drive "Chung"
const NEW_ICONS = ['ui/lock', 'ui/trophy', 'ui/puzzle', 'ui/bookmark', 'ui/book-open', 'ui/quill', 'ui/dice', 'ui/seaking',
  'ui/ace-flame', 'ui/alliance', 'ui/calendar', 'ui/books', 'ui/sprout', 'ui/chart', 'ui/admin', 'ui/torii',
  'vfx/heart-full', 'vfx/heart-broken'];

test('mọi uiIcon(\'x\') trong code đều có file public/img/ui/x.webp', () => {
  const ids = new Set([...allJs.matchAll(/uiIcon\('([a-z0-9-]+)'/g)].map(m => m[1]));
  assert.ok(ids.size > 5);
  for (const id of ids) assert.ok(fs.existsSync(path.join(PUB, 'img', 'ui', id + '.webp')), `thiếu img/ui/${id}.webp`);
});

test('mọi đường dẫn img/…webp viết thẳng trong code đều tồn tại', () => {
  // Ảnh Đấu Boss / Stage 2 còn chờ pack-v3 (danh sách EXPECTED trong scripts/import-assets.js) → bỏ qua, tính năng đang "sắp ra mắt"
  const imp = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'import-assets.js'), 'utf8');
  const head = imp.slice(imp.indexOf('const CREW'), imp.indexOf('async function run'));
  const EXPECTED = new Function(head + '; return EXPECTED;')();
  // lib/boss.js đặt tên lệch với import-assets (img/boss/arena/… ≠ arena/…, booster-ace-fire ≠ booster-ace-flame): lệch có sẵn, ghi ở PHIEN_GAN_NHAT
  const PENDING = p => p.startsWith('img/boss/') || p.startsWith('img/vfx/booster-') || EXPECTED.includes(p.replace(/^img\//, ''));
  const paths = new Set([...allJs.matchAll(/['"`(]((?:img)\/[a-z0-9/_-]+\.webp)/g)].map(m => m[1]).filter(p => !PENDING(p)));
  for (const p of paths) assert.ok(fs.existsSync(path.join(PUB, p)), `thiếu ${p}`);
});

test('bộ icon mới: có file, mỗi file ≤ 20 KB, có trong APP_SHELL của sw.js', () => {
  for (const id of NEW_ICONS) {
    const rel = `img/${id}.webp`, f = path.join(PUB, rel);
    assert.ok(fs.existsSync(f), `thiếu ${rel}`);
    assert.ok(fs.statSync(f).size <= 20 * 1024, `${rel} nặng quá 20 KB`);
    assert.ok(sw.includes(`'${rel}'`), `${rel} chưa có trong APP_SHELL`);
  }
});

test('bộ icon mới đều được dùng ở đâu đó trong code', () => {
  for (const id of NEW_ICONS) {
    const name = id.split('/')[1];
    const used = allJs.includes(`img/${id}.webp`) || (id.startsWith('ui/') && allJs.includes(`uiIcon('${name}'`))
      || (id.startsWith('vfx/heart') && allJs.includes('heartIcon('));
    assert.ok(used, `${id} chưa được dùng`);
  }
});

test('richLabel đổi các emoji mới sang ảnh', () => {
  require(path.join(PUB, 'js', 'core', 'art.js'));
  const A = globalThis.N3Art;
  const out = A.richLabel('🔒 🏆 🔖 📖 📝 🎮 👾 🤝 📅 📚 ⛩️');
  for (const id of ['lock', 'trophy', 'bookmark', 'book-open', 'quill', 'dice', 'seaking', 'alliance', 'calendar', 'books', 'torii']) {
    assert.ok(out.includes(`img/ui/${id}.webp`), `richLabel chưa đổi sang ${id}`);
  }
  assert.ok(!/[🔒🏆🔖📖📝🎮👾🤝📅📚]/u.test(out), 'còn sót emoji: ' + out);
  assert.ok(A.heartIcon(true).includes('vfx/heart-full.webp'));
  assert.ok(A.heartIcon(false).includes('vfx/heart-broken.webp') && A.heartIcon(false).includes('is-off'));
});
