'use strict';
/** Luật "đã học hôm nay" (24/12/2026): chỉ tính khi xong 1 bài Lộ trình / 1 bài test đủ câu / 1 phiên Boss / 1 Pomodoro. Chuỗi cũ giữ nguyên. */
const test = require('node:test');
const assert = require('node:assert/strict');
const U = require('../public/js/lib/util.js');
const P = require('../public/js/lib/progress.js');
const Admin = require('../public/js/lib/admin.js');

test('sau ngày đổi luật: trả lời lẻ hoặc học vài phút không giữ chuỗi, xong 1 mốc mới giữ', () => {
  const b = P.empty();
  P.ensureDoneRule(b, '2026-12-24');
  P.addDaily(b, 'd', '2026-12-24', 'a', 5);
  P.addDaily(b, 'd', '2026-12-24', 'sec', 900);
  assert.deepEqual([...P.activeDays(b)], []);
  P.addDaily(b, 'd', '2026-12-24', 'done', 1);
  assert.deepEqual([...P.activeDays(P.normalize(b))], ['2026-12-24']);
});

test('người đang có chuỗi: ngày cũ và hôm cập nhật tính theo luật cũ, từ hôm sau theo luật mới', () => {
  const b = P.empty();
  for (const d of ['2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25']) P.addDaily(b, 'd', d, 'a', 3);
  P.ensureDoneRule(b, '2026-12-24');
  P.ensureDoneRule(b, '2026-12-26'); // mở lại app: không dời mốc
  assert.deepEqual([...P.activeDays(b)], ['2026-12-22', '2026-12-23', '2026-12-24']);
  assert.equal(U.streak(P.activeDays(b), new Date(2026, 11, 25, 9)), 3);
});

test('gộp 2 máy: lấy mốc đổi luật sớm nhất, đối xứng', () => {
  const a = P.empty(), b = P.empty(), old = P.empty();
  P.ensureDoneRule(a, '2026-12-24'); P.ensureDoneRule(b, '2026-12-28');
  assert.equal(P.merge(a, b).game.doneFrom, '2026-12-24');
  assert.equal(JSON.stringify(P.merge(a, b)), JSON.stringify(P.merge(b, a)));
  assert.equal(P.merge(old, b).game.doneFrom, '2026-12-28');
});

test('Admin đặt chuỗi 30 ngày vẫn đúng khi luật mới đã có hiệu lực', () => {
  const b = P.empty();
  P.ensureDoneRule(b, '2026-12-01');
  const src = require('fs').readFileSync(require.resolve('../public/js/lib/admin.js'), 'utf8');
  const name = Object.keys(Admin).find(k => /streak/i.test(k));
  assert.ok(name, 'không thấy hàm đặt chuỗi trong lib/admin.js: ' + src.length);
  const now = new Date(2026, 11, 24, 10);
  Admin[name](b, 'd', 30, now);
  assert.equal(U.streak(P.activeDays(b), now), 30);
});
