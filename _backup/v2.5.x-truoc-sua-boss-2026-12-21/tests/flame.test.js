'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// Nạp public/js/core/art.js vào sandbox giống trình duyệt
const code = fs.readFileSync(require('node:path').join(__dirname, '..', 'public', 'js', 'core', 'art.js'), 'utf8');
const sandbox = { window: {}, globalThis: {} };
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.runInNewContext(code, sandbox);
const Art = sandbox.N3Art;

test('flameTier (streak): đúng 6 mức 0 / 1-2 / 3-6 / 7-13 / 14-29 (xanh lam) / 30+ (xanh lam-tím)', () => {
  assert.equal(Art.flameTier(0), 0);
  assert.equal(Art.flameTier(1), 1);
  assert.equal(Art.flameTier(2), 1);
  assert.equal(Art.flameTier(3), 2);
  assert.equal(Art.flameTier(6), 2);
  assert.equal(Art.flameTier(7), 3);
  assert.equal(Art.flameTier(13), 3);
  assert.equal(Art.flameTier(14), 4);
  assert.equal(Art.flameTier(29), 4);
  assert.equal(Art.flameTier(30), 5);
  assert.equal(Art.flameTier(99), 5);
});

test('flameTier (combo): tăng bậc dần theo Combo 2 → 12+', () => {
  assert.equal(Art.flameTier(0, 'combo'), 0);
  assert.equal(Art.flameTier(2, 'combo'), 1);
  assert.equal(Art.flameTier(4, 'combo'), 2);
  assert.equal(Art.flameTier(6, 'combo'), 3);
  assert.equal(Art.flameTier(9, 'combo'), 4);
  assert.equal(Art.flameTier(12, 'combo'), 5);
});

test('flame(): trả về ảnh WebP ngọn lửa Chiikawa × Ace kèm class bậc t0..t5 và không dùng mera.webp', () => {
  const f0 = Art.flame(0);
  const f4 = Art.flame(14);
  const f5 = Art.flame(30);
  assert.ok(f0.includes('flame-ic t0') && f0.includes('img/streak/flame-0.webp'));
  assert.ok(f4.includes('flame-ic t4') && f4.includes('img/streak/flame-4.webp'));
  assert.ok(f5.includes('flame-ic t5') && f5.includes('img/streak/flame-5.webp'));
  assert.ok(!f4.includes('mera.webp'));
});
