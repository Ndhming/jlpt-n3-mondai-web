'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const C = require('../public/js/lib/cards.js');
const P = require('../public/js/lib/progress.js');
const SRS = require('../public/js/lib/srs.js');
const A = require('../public/js/lib/albums.js');

const T0 = new Date(2026, 11, 25, 9).getTime();
const json = x => JSON.stringify(x);
const clone = x => JSON.parse(JSON.stringify(x));
const word = (k, m, more) => Object.assign({ k, m }, more);
const add = (cards, k, i) => C.create(cards, word(k, 'nghĩa ' + k), T0 + (i || 0) * 1000, () => 'r' + (i || 0)).id;

test('create: làm sạch chữ, bỏ ô trống, id hợp lệ và nằm được trong album', () => {
  const cards = {};
  const r = C.create(cards, { k: '  転勤 ', r: 'てんきん', m: 'chuyển\n công   tác', ex: '', la: 'bỏ' }, T0, () => 'abc');
  assert.match(r.id, /^my_[a-z0-9]+_abc$/);
  assert.deepEqual(cards[r.id], { c: T0 / 1000, t: T0 / 1000, del: 0, k: '転勤', r: 'てんきん', m: 'chuyển công tác' });
  assert.equal(C.isCard(r.id), true);
  assert.equal(C.isCard('m1:位置:いち'), false);
  const albums = {}, al = A.create(albums, 'x', T0, () => 'a');
  assert.equal(A.setWord(albums, al, r.id, true, T0), true);
});

test('create: thiếu từ hoặc nghĩa thì báo thiếu, không lưu', () => {
  const cards = {};
  assert.deepEqual(C.create(cards, { k: ' ', m: 'a' }, T0), { error: 'k' });
  assert.deepEqual(C.create(cards, { k: '語', m: '\n' }, T0), { error: 'm' });
  assert.deepEqual(cards, {});
});

test('create: cắt đúng độ dài từng ô, không cắt đôi emoji', () => {
  const cards = {}, long = '🃏'.repeat(300);
  const { id } = C.create(cards, { k: long, r: long, m: long, hv: long, ex: long, exVi: long }, T0);
  for (const f of ['k', 'r', 'm', 'hv', 'ex', 'exVi']) assert.equal(Array.from(cards[id][f]).length, C.LIMITS[f], f);
});

test('hai thẻ tạo cùng lúc, cùng số ngẫu nhiên vẫn khác id', () => {
  const cards = {};
  let n = 0;
  const rnd = () => (n++ < 2 ? 'aaa' : 'bbb');
  const x = C.create(cards, word('一', 'một'), T0, rnd).id, y = C.create(cards, word('二', 'hai'), T0, rnd).id;
  assert.notEqual(x, y);
  assert.equal(C.count(cards), 2);
});

test('giới hạn 300 thẻ; xoá bớt thì viết tiếp được', () => {
  const cards = {}, ids = [];
  for (let i = 0; i < 300; i++) ids.push(add(cards, '語' + i, i));
  assert.deepEqual(C.create(cards, word('thừa', 'x'), T0), { error: 'full' });
  C.remove(cards, ids[0], T0 + 1e6);
  assert.ok(C.create(cards, word('được', 'x'), T0).id);
});

test('giới hạn 200 KB tính theo byte UTF-8, cho cả viết mới và sửa', () => {
  const cards = {}, big = { k: '語'.repeat(40), r: 'あ'.repeat(60), m: 'ế'.repeat(120), hv: 'ế'.repeat(40), ex: '語'.repeat(120), exVi: 'ế'.repeat(160) };
  const small = add(cards, '小');
  let n = 0, last;
  while ((last = C.create(cards, big, T0, () => 'b' + n)).id) n++;
  assert.deepEqual(last, { error: 'size' });
  assert.ok(n > 100 && n < 300, 'dừng vì dung lượng: ' + n);
  assert.ok(C.bytes(cards) <= C.LIMITS.bytes);
  assert.equal(C.bytes(cards), Buffer.byteLength(json(cards)));
  const before = clone(cards[small]);
  assert.deepEqual(C.update(cards, small, big, T0 + 1000), { error: 'size' });
  assert.deepEqual(cards[small], before, 'sửa không được thì thẻ còn nguyên');
});

test('update: đổi chữ, giữ lúc tạo, luôn tăng mốc sửa; không đổi gì thì thôi', () => {
  const cards = {}, id = add(cards, '語');
  assert.deepEqual(C.update(cards, id, word('語', 'ngôn ngữ', { hv: 'NGỮ' }), T0), { id });
  assert.deepEqual(cards[id], { c: T0 / 1000, t: T0 / 1000 + 1, del: 0, k: '語', m: 'ngôn ngữ', hv: 'NGỮ' });
  assert.deepEqual(C.update(cards, id, word('語', 'ngôn ngữ'), T0 + 9000), { id });
  assert.equal('hv' in cards[id], false, 'xoá trắng một ô');
  const t = cards[id].t;
  C.update(cards, id, word('語', 'ngôn ngữ'), T0 + 20000);
  assert.equal(cards[id].t, t);
  assert.deepEqual(C.update(cards, id, word('語', ''), T0), { error: 'm' });
  assert.deepEqual(C.update(cards, 'my_khongco', word('語', 'x'), T0), { error: 'gone' });
});

test('remove: chỉ giữ dấu đã xoá; list xếp thẻ mới trước', () => {
  const cards = {}, a = add(cards, '一', 1), b = add(cards, '二', 2);
  assert.deepEqual(C.list(cards).map(x => x.id), [b, a]);
  assert.equal(C.remove(cards, b, T0 + 5000), true);
  assert.equal(C.remove(cards, b, T0 + 6000), false);
  assert.deepEqual(Object.keys(cards[b]).sort(), ['c', 'del', 't']);
  assert.equal(C.get(cards, b), null);
  assert.equal(C.get(cards, 'constructor'), null);
  assert.deepEqual(C.list(cards).map(x => x.k), ['一']);
});

test('gộp: thẻ hai máy cộng lại, bản sửa sau thắng, đã xoá thì không sống lại', () => {
  const a = {}, x = add(a, '一', 1), y = add(a, '二', 2), z = add(a, '三', 3), b = clone(a);
  const ma = add(a, 'A', 10), mb = add(b, 'B', 11);
  C.update(a, x, word('一', 'máy A'), T0 + 20000);
  C.update(b, x, word('一', 'máy B', { hv: 'NHẤT' }), T0 + 30000);
  C.remove(a, y, T0 + 20000);
  C.update(b, y, word('二', 'sửa sau khi xoá'), T0 + 90000);
  C.update(a, z, word('三', 'cùng giây 1'), T0 + 40000);
  C.update(b, z, word('三', 'cùng giây 2'), T0 + 40000);
  const m = C.merge(a, b);
  assert.equal(json(C.merge(b, a)), json(m), 'đối xứng');
  assert.equal(json(C.merge(a, m)), json(m), 'làm lại không đổi');
  assert.equal(json(C.merge(m, m)), json(m));
  assert.equal(m[x].m, 'máy B');
  assert.equal(m[x].hv, 'NHẤT');
  assert.equal(C.get(m, y), null);
  assert.ok(C.get(m, ma) && C.get(m, mb));
});

test('gộp quá 300 thẻ: không tự bỏ thẻ nào, chỉ không cho viết thêm', () => {
  const a = {}, b = {};
  for (let i = 0; i < 200; i++) { add(a, 'a' + i, i); add(b, 'b' + i, i + 1000); }
  const m = C.merge(a, b);
  assert.equal(C.count(m), 400);
  assert.deepEqual(C.create(m, word('thêm', 'x'), T0), { error: 'full' });
});

test('normalize: bỏ dữ liệu hỏng, khoá lạ; giữ 500 dấu xoá gần nhất', () => {
  assert.deepEqual(C.normalize(null), {});
  assert.deepEqual(C.normalize([1]), {});
  const raw = { my_ok: { c: 5, t: 6, k: '語', m: 'x', r: 7, la: 1 }, my_thieu: { c: 1, t: 1, k: '語' }, 'my_<b>': { k: 'a', m: 'b' }, khac: { k: 'a', m: 'b' }, my_null: null };
  assert.deepEqual(C.normalize(raw), { my_ok: { c: 5, t: 6, del: 0, k: '語', r: '7', m: 'x' } });
  const many = {};
  for (let i = 1; i <= 520; i++) many['my_x' + i] = { c: 1, del: i };
  const n = C.normalize(many);
  assert.equal(Object.keys(n).length, 500);
  assert.equal(n.my_x20, undefined);
  assert.ok(n.my_x21);
});

test('schema 4 → 5: giữ nguyên dữ liệu cũ, thêm cards rỗng', () => {
  const old = clone(P.empty());
  P.recordAnswer(old, 'dA', 'm1-de01-q1', 1, true, T0);
  old.srs['m1:位置:いち'] = SRS.review(SRS.newCard(), true, T0);
  A.create(old.albums, 'Cũ', T0, () => 'c');
  old.schema = 4; delete old.cards;
  const b = P.normalize(old);
  assert.equal(P.SCHEMA, 5);
  assert.equal(b.schema, 5);
  assert.deepEqual(b.cards, {});
  for (const k of Object.keys(old).filter(k => k !== 'schema')) assert.deepEqual(b[k], P.normalize(old)[k], k);
  assert.deepEqual(b.srs, old.srs);
  assert.deepEqual(b.q, old.q);
  assert.deepEqual(b.albums, old.albums);
});

test('App đang chạy bản v110 gặp dữ liệu có thẻ → báo lỗi, không ghi đè', () => {
  const OldP = require(path.join(__dirname, 'fixtures', 'ban-cu', 'v110', 'progress.js'));
  assert.equal(OldP.SCHEMA, 4);
  const b = P.empty();
  add(b.cards, '語');
  assert.throws(() => OldP.normalize(clone(b)), /mới hơn ứng dụng/);
  assert.throws(() => OldP.merge(OldP.empty(), clone(b)), /mới hơn ứng dụng/);
  const old = OldP.empty();
  OldP.recordAnswer(old, 'dB', 'm1-de01-q1', 1, true, T0);
  const m = P.merge(b, clone(old));
  assert.equal(C.count(m.cards), 1, 'bản mới gộp dữ liệu cũ vẫn còn thẻ');
  assert.equal(P.attempts(m, 'm1-de01-q1'), 1);
});

test('bundle: thẻ và lịch ôn đi qua gộp; xoá thẻ thì lịch ôn cũng mất trên mọi máy', () => {
  const a = P.empty(), id = add(a.cards, '語');
  a.srs[id] = SRS.review(SRS.newCard(), true, T0);
  const b = P.normalize(clone(a));
  assert.ok(b.srs[id]);
  C.remove(a.cards, id, T0 + 1000);
  b.srs[id] = SRS.review(b.srs[id], true, T0 + 3 * 864e5);
  const m = P.merge(a, b);
  assert.equal(m.srs[id], undefined);
  assert.equal(json(P.merge(b, a)), json(m));
  assert.equal(json(P.merge(b, m)), json(m));
});

test('bundle: "Xoá toàn bộ" (epoch mới hơn) xoá luôn thẻ', () => {
  const a = P.empty(), b = P.empty();
  add(a.cards, '語');
  b.epoch = T0;
  assert.deepEqual(P.merge(a, b).cards, {});
});

test('cloud: tài khoản lớn + album đầy + thẻ kín 200 KB vẫn dưới 900 KB (byte UTF-8)', () => {
  const b = P.empty(), words = [];
  for (let i = 0; i < 1272; i++) P.recordAnswer(b, 'dA', 'th-de' + i + '-q1', 2, i % 3 > 0, T0 + i);
  for (let m = 1; m <= 5; m++) for (let i = 0; i < 191; i++) words.push('m' + m + ':漢字語彙' + i + ':かんじごい');
  for (const w of words) b.srs[w] = SRS.review(SRS.newCard(), true, T0);
  for (let i = 0; i < 800; i++) ['dA', 'dB'].forEach(d => { const day = new Date(T0 - i * 864e5).toISOString().slice(0, 10); ['a', 'c', 'v', 'sec', 'exp', 'path'].forEach(k => P.addDaily(b, d, day, k, 37)); });
  for (let i = 0; i < 2000; i++) b.writing[String.fromCodePoint(0x4e00 + i)] = { n: 4, best: 3 };
  for (let k = 0; k < 30; k++) A.addMany(b.albums, A.create(b.albums, 'Album số ' + k, T0, () => 'r' + k), Array.from({ length: 100 }, (_, i) => words[(k * 31 + i) % words.length]), T0);
  let n = 0;
  for (; ;) {
    const r = C.create(b.cards, { k: '語'.repeat(20), r: 'あ'.repeat(30), m: 'ế'.repeat(60), ex: '語'.repeat(60), exVi: 'ế'.repeat(40) }, T0, () => 'z' + n);
    if (!r.id) break;
    b.srs[r.id] = SRS.review(SRS.newCard(), true, T0); n++;
  }
  const fit = P.fitSize(P.normalize(b), 900000), bytes = Buffer.byteLength(fit.json);
  console.log('    ', n, 'thẻ,', Math.round(bytes / 1024), 'KB');
  assert.equal(fit.trimmed, false);
  assert.ok(bytes <= 900000, String(bytes));
});

test('findSame: so chữ Hán bỏ ～ và phần trong ngoặc, phân biệt かんけい / がんけい', () => {
  const words = [
    { id: 'a', kanji: '一般(に)', reading: 'いっぱん(に)' }, { id: 'b', kanji: '～際', reading: '～さい' },
    { id: 'c', kanji: '関係', reading: 'かんけい' }, { id: 'd', kanji: '転ぶ', reading: 'ころ(ぶ)' }, { id: 'e', kanji: 'カーテン', reading: 'カーテン' }
  ];
  const ids = (k, r) => { const x = C.findSame({ k, r }, words); return [x.same.map(w => w.id).join(''), x.sound.map(w => w.id).join('')]; };
  assert.deepEqual(ids('一般'), ['a', '']);
  assert.deepEqual(ids(' 一般に '), ['a', '']);
  assert.deepEqual(ids('際'), ['b', '']);
  assert.deepEqual(ids('転ぶ', 'ころぶ'), ['d', '']);
  assert.deepEqual(ids('ころぶ'), ['', 'd'], 'gõ kana: trùng cách đọc');
  assert.deepEqual(ids('環境', 'カンケイ'), ['', 'c'], 'khác chữ, cùng cách đọc');
  assert.deepEqual(ids('岩渓', 'がんけい'), ['', '']);
  assert.deepEqual(ids('カーテン'), ['e', '']);
  assert.deepEqual(ids('', ''), ['', '']);
  assert.deepEqual(ids('～'), ['', '']);
});

test('toWord: thẻ tự viết có cùng dạng với từ trong kho để dùng chung màn ôn', () => {
  assert.deepEqual(C.toWord('my_1', { c: 1, t: 1, del: 0, k: '転勤', m: 'chuyển công tác' }), { id: 'my_1', mine: true, mondai: 0, kanji: '転勤', reading: '転勤', hanViet: '', meaning: 'chuyển công tác' });
  const w = C.toWord('my_1', { k: '転勤', r: 'てんきん', m: 'x', hv: 'CHUYỂN CẦN', ex: '来月転勤する。', exVi: 'Tháng sau.' });
  assert.equal(w.reading, 'てんきん');
  assert.deepEqual(w.examples, [{ ja: '来月転勤する。', vi: 'Tháng sau.' }]);
});
