'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../public/js/lib/albums.js');

const T0 = new Date(2026, 10, 26, 9).getTime();
const json = x => JSON.stringify(x);
const clone = x => JSON.parse(JSON.stringify(x));

function setup() {
  const al = {};
  const id = A.create(al, '  Từ   hay nhầm  ', T0, () => 'abc');
  return { al, id };
}

test('create: tên được làm sạch, id hợp lệ, tối đa 30 album đang dùng', () => {
  const { al, id } = setup();
  assert.match(id, /^a_[a-z0-9]+_abc$/);
  assert.equal(A.displayName(al[id]), 'Từ hay nhầm');
  assert.equal(A.list(al).length, 1);
  for (let i = 1; i < A.LIMITS.albums; i++) assert.ok(A.create(al, 'A' + i, T0 + i, () => 'r' + i));
  assert.equal(A.create(al, 'quá', T0 + 99, () => 'zz'), null, 'đủ 30 thì không tạo nữa');
  A.remove(al, id, T0 + 100);
  assert.ok(A.create(al, 'lại được', T0 + 101, () => 'yy'), 'xoá 1 album thì tạo được (vỏ đã xoá không tính)');
});

test('cleanName: bỏ ký tự điều khiển, cắt 60 ký tự không cắt đôi emoji; tên rỗng hiện "Album không tên"', () => {
  assert.equal(A.cleanName('a\u0000b\nc'), 'a b c');
  const long = '🃏'.repeat(70);
  assert.equal(Array.from(A.cleanName(long)).length, 60);
  const al = {};
  const id = A.create(al, '   ', T0, () => 'x');
  assert.equal(A.displayName(al[id]), A.NO_NAME);
});

test('setWord / activeIds: thêm, gỡ, thêm lại; thứ tự theo lúc thêm', () => {
  const { al, id } = setup();
  assert.equal(A.setWord(al, id, 'w2', true, T0 + 1000), true);
  assert.equal(A.setWord(al, id, 'w1', true, T0 + 2000), true);
  assert.equal(A.setWord(al, id, 'w1', true, T0 + 3000), false, 'đã có thì không đổi');
  assert.deepEqual(A.activeIds(al[id]), ['w2', 'w1']);
  assert.equal(A.setWord(al, id, 'w2', false, T0 + 4000), true);
  assert.equal(al[id].ids.w2 < 0, true, 'gỡ = số âm (giữ dấu để gộp)');
  assert.equal(A.setWord(al, id, 'w2', false, T0 + 5000), false);
  // Thêm lại trong cùng 1 giây vẫn tăng mốc thời gian
  A.setWord(al, id, 'w2', true, T0 + 4000);
  assert.equal(al[id].ids.w2, Math.floor((T0 + 4000) / 1000) + 1);
  assert.equal(A.count(al[id]), 2);
});

test('giới hạn: 500 từ / album và 3.000 từ tổng', () => {
  const al = {};
  const id = A.create(al, 'to', T0, () => 'a');
  const words = Array.from({ length: 520 }, (_, i) => 'w' + i);
  assert.deepEqual(A.addMany(al, id, words, T0), { added: 500, full: 20 });
  assert.equal(A.setWord(al, id, 'khac', true, T0), 'full');
  const al2 = {};
  for (let k = 0; k < 6; k++) A.addMany(al2, A.create(al2, 'x' + k, T0, () => 'k' + k), words.slice(0, 500).map(w => w + k), T0);
  assert.equal(A.totalWords(al2), 3000);
  const extra = A.create(al2, 'thừa', T0, () => 'e');
  assert.equal(A.setWord(al2, extra, 'z', true, T0), 'full', 'tổng mọi album tối đa 3.000');
});

test('rename / remove: album đã xoá bỏ hết từ và tên, không sửa được nữa', () => {
  const { al, id } = setup();
  A.setWord(al, id, 'w1', true, T0);
  assert.equal(A.rename(al, id, 'Mới', T0 + 1000), true);
  assert.equal(A.displayName(al[id]), 'Mới');
  assert.equal(A.remove(al, id, T0 + 2000), true);
  assert.equal(A.get(al, id), null);
  assert.deepEqual(al[id].ids, {});
  assert.equal(A.rename(al, id, 'X', T0 + 3000), false);
  assert.equal(A.setWord(al, id, 'w2', true, T0 + 3000), false);
  assert.deepEqual(A.list(al), []);
});

test('gộp: 2 thiết bị thêm 2 từ khác nhau vào cùng album → có cả hai', () => {
  const { al, id } = setup();
  const phone = clone(al), pc = clone(al);
  A.setWord(phone, id, 'wA', true, T0 + 1000);
  A.setWord(pc, id, 'wB', true, T0 + 2000);
  A.rename(pc, id, 'Tên máy tính', T0 + 3000);
  const m = A.merge(phone, pc);
  assert.deepEqual(A.activeIds(m[id]), ['wA', 'wB']);
  assert.equal(A.displayName(m[id]), 'Tên máy tính');
});

test('gộp: máy A xoá album, máy B đổi tên / thêm từ sau đó → album vẫn bị xoá', () => {
  const { al, id } = setup();
  const a = clone(al), b = clone(al);
  A.remove(a, id, T0 + 1000);
  A.rename(b, id, 'Đổi sau', T0 + 5000);
  A.setWord(b, id, 'w9', true, T0 + 6000);
  const m = A.merge(a, b);
  assert.equal(A.get(m, id), null);
  assert.deepEqual(m[id].ids, {});
});

test('gộp: máy A gỡ từ, máy B (cũ hơn) còn từ đó → từ vẫn bị gỡ; thêm lại mới hơn thì có lại', () => {
  const { al, id } = setup();
  A.setWord(al, id, 'w1', true, T0 + 1000);
  const a = clone(al), b = clone(al);
  A.setWord(a, id, 'w1', false, T0 + 2000);
  assert.equal(A.has(A.merge(a, b)[id], 'w1'), false);
  A.setWord(b, id, 'w1', false, T0 + 2500);
  A.setWord(b, id, 'w1', true, T0 + 3000);
  assert.equal(A.has(A.merge(a, b)[id], 'w1'), true);
});

test('gộp đối xứng và idempotent (ngẫu nhiên)', () => {
  let s = 12345;
  const r = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 32; };
  const base = {};
  const ids = [A.create(base, 'Một', T0, () => 'p'), A.create(base, 'Hai', T0, () => 'q')];
  const words = ['w1', 'w2', 'w3', 'w4', 'w5', 'w6'];
  for (let round = 0; round < 60; round++) {
    const x = clone(base), y = clone(base);
    for (const side of [x, y]) for (let k = 0; k < 8; k++) {
      const id = ids[Math.floor(r() * 2)], t = T0 + Math.floor(r() * 20) * 1000;
      const op = r();
      if (op < 0.7) A.setWord(side, id, words[Math.floor(r() * words.length)], r() > 0.35, t);
      else if (op < 0.9) A.rename(side, id, 'Tên ' + Math.floor(r() * 5), t);
      else A.remove(side, id, t);
    }
    const xy = A.merge(x, y), yx = A.merge(y, x);
    assert.equal(json(xy), json(yx), 'đối xứng, vòng ' + round);
    assert.equal(json(A.merge(xy, x)), json(xy), 'idempotent');
    assert.equal(json(A.merge(xy, xy)), json(xy));
    assert.equal(json(A.normalize(clone(xy))), json(xy));
  }
});

test('normalize: loại id lạ, giá trị sai; giữ tối đa 100 vỏ album đã xoá; dọn từ đã gỡ cũ khi quá 4.000 khoá', () => {
  const n = A.normalize({
    'a_ok': { c: 5, del: 0, ids: { w1: 10, w2: -11, w3: 'x', w4: 0, '': 3 }, name: ['  Tên  ', 7] },
    '<script>': { c: 1, ids: { w: 1 } },
    'a_bad': 'không phải object',
    'a_x': { c: 1, del: 9, ids: { w1: 5 }, name: ['bí mật', 3] }
  });
  assert.deepEqual(Object.keys(n), ['a_ok', 'a_x']);
  assert.deepEqual(n.a_ok, { c: 5, del: 0, ids: { w1: 10, w2: -11 }, name: ['Tên', 7] });
  assert.deepEqual(n.a_x, { c: 1, del: 9, ids: {}, name: ['', 0] }, 'album đã xoá không giữ từ / tên');

  const tombs = {};
  for (let i = 0; i < 120; i++) tombs['a_t' + i] = { c: 1, del: 1000 + i, ids: {}, name: ['', 0] };
  const nt = A.normalize(tombs);
  assert.equal(Object.keys(nt).length, 100);
  assert.ok(!nt.a_t0 && nt.a_t119, 'bỏ vỏ xoá cũ nhất');

  const big = { a_b: { c: 1, del: 0, ids: {}, name: ['b', 1] } };
  for (let i = 0; i < 3000; i++) big.a_b.ids['on' + i] = 100 + i;
  for (let i = 0; i < 1500; i++) big.a_b.ids['off' + i] = -(100 + i);
  const nb = A.normalize(big);
  assert.equal(Object.keys(nb.a_b.ids).length, 4000);
  assert.equal(A.count(nb.a_b), 3000, 'không bao giờ bỏ từ đang có');
  assert.ok(!('off0' in nb.a_b.ids) && 'off1499' in nb.a_b.ids, 'bỏ từ đã gỡ cũ nhất trước');
});
