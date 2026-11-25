'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const U = require('../public/js/lib/util.js');
const SRS = require('../public/js/lib/srs.js');
const P = require('../public/js/lib/progress.js');

const T0 = new Date(2026, 10, 20, 9).getTime();
const json = x => JSON.stringify(x);

/** Bộ sinh số giả ngẫu nhiên cố định (để test lặp lại được) */
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 32; };
}

/** Tạo bundle ngẫu nhiên như sau một thời gian học trên thiết bị `dev` */
function randomBundle(seed, dev) {
  const r = rng(seed);
  const b = P.empty();
  const pick = list => list[Math.floor(r() * list.length)];
  const qids = ['m1-de01-q1', 'm1-de01-q2', 'm3-de05-q2', 'th-de22-q1', 'm5-de01-q3'];
  for (let i = 0; i < 25; i++) {
    const t = T0 + Math.floor(r() * 5) * U.DAY + Math.floor(r() * 3600e3);
    const ok = r() > 0.4;
    P.recordAnswer(b, dev, pick(qids), 1 + Math.floor(r() * 4), ok, t);
  }
  if (r() > 0.3) P.setFlag(b, pick(qids), r() > 0.5, T0 + Math.floor(r() * 1e6));
  ['m1:位置:いち', 'm2:関係:かんけい', 'm3:比較:ひかく'].forEach(id => {
    if (r() > 0.3) b.srs[id] = SRS.review(b.srs[id] || SRS.newCard(), r() > 0.5, T0 + Math.floor(r() * 4 * U.DAY));
  });
  P.recordRun(b, 'm1-de01', { id: `${dev}-run-${seed}`, t: T0 + Math.floor(r() * 1e7), score: Math.floor(r() * 11), total: 10, ms: 60000 });
  P.addDaily(b, dev, U.dayKey(T0), 'exp', Math.floor(r() * 100));
  P.addDaily(b, dev, U.dayKey(T0), 'pc', Math.floor(r() * 3));
  if (r() < 0.5) P.addDaily(b, dev, U.dayKey(T0), 'w', Math.floor(r() * 4)); // bản 1.7: số chữ tự viết
  if (r() > 0.5) P.setSetting(b, 'goal', 10 + Math.floor(r() * 40), T0 + Math.floor(r() * 1e6));
  if (r() > 0.5) P.setPref(b, 'companion', pick(['usagi', 'hachiware', 'rakko']), T0 + Math.floor(r() * 1e6));
  if (r() > 0.5) b.game.trees.push({ id: `${dev}-tree-${seed}`, type: 'apple', date: '2026-11-20', pts: 500 });
  b.session = { id: `${dev}-s${seed}`, kind: 'set', setId: 'm1-de01', qids: qids.slice(0, 3), index: 1, answers: [{ choice: 2, correct: true }], savedAt: T0 + Math.floor(r() * 1e7) };
  return P.normalize(b);
}

test('normalize: dữ liệu rỗng / sai kiểu → bundle rỗng hợp lệ; chuẩn hoá 2 lần không đổi', () => {
  assert.equal(P.normalize(null).schema, 1);
  assert.deepEqual(P.normalize({ q: 'x', daily: [], settings: { goal: 'abc' } }).settings.goal, 20);
  const b = randomBundle(1, 'A');
  assert.equal(json(P.normalize(b)), json(b));
});

test('merge đối xứng, idempotent và kết hợp (thử 40 cặp ngẫu nhiên)', () => {
  for (let i = 0; i < 40; i++) {
    const a = randomBundle(100 + i, 'A'), b = randomBundle(500 + i, 'B'), c = randomBundle(900 + i, 'C');
    const ab = P.merge(a, b), ba = P.merge(b, a);
    assert.equal(json(ab), json(ba), 'đối xứng');
    assert.equal(json(P.merge(ab, b)), json(ab), 'idempotent (gộp lại bên phải)');
    assert.equal(json(P.merge(a, ab)), json(ab), 'idempotent (gộp lại bên trái)');
    assert.equal(json(P.merge(ab, ab)), json(ab), 'gộp với chính nó');
    assert.equal(json(P.merge(P.merge(a, b), c)), json(P.merge(a, P.merge(b, c))), 'kết hợp');
  }
});

test('merge không mất dữ liệu: bộ đếm hai thiết bị cộng dồn, cùng thiết bị lấy max', () => {
  const a = P.empty(), b = P.empty();
  P.recordAnswer(a, 'A', 'm1-de01-q1', 3, true, T0);
  P.recordAnswer(a, 'A', 'm1-de01-q1', 2, false, T0 + 1000);
  P.recordAnswer(b, 'B', 'm1-de01-q1', 2, false, T0 + 2000);
  const m = P.merge(a, b);
  assert.deepEqual(P.qStats(m, 'm1-de01-q1'), { n: 3, c: 1, wrong: 2, picks: { 2: 2 }, flag: false, last: T0 + 2000, ok: false });
  assert.equal(P.dayTotals(m, U.dayKey(T0)).a, 3);
  // Thiết bị A học thêm rồi gộp lại với bản cũ của chính nó → không nhân đôi
  const a2 = P.normalize(a);
  P.recordAnswer(a2, 'A', 'm1-de01-q1', 1, true, T0 + 3000);
  assert.equal(P.qStats(P.merge(a2, a), 'm1-de01-q1').n, 3);
  assert.equal(P.qStats(P.merge(P.merge(a2, b), m), 'm1-de01-q1').n, 4);
});

test('merge: điểm cao nhất lấy max, lịch sử hợp lại, cài đặt / phiên lấy bản mới nhất', () => {
  const a = P.empty(), b = P.empty();
  P.recordRun(a, 'm1-de01', { id: 'r1', t: 1, score: 7, total: 10, ms: 1 });
  P.recordRun(b, 'm1-de01', { id: 'r2', t: 2, score: 9, total: 10, ms: 1 });
  P.setSetting(a, 'goal', 30, 100);
  P.setSetting(b, 'goal', 50, 200);
  a.session = { id: 's1', savedAt: 10, index: 3 };
  b.session = { id: 's1', savedAt: 20, done: true };
  const m = P.merge(a, b);
  assert.equal(P.best(m, 'm1-de01'), 90);
  assert.deepEqual(m.sets['m1-de01'].runs.map(r => r.id), ['r1', 'r2']);
  assert.equal(m.settings.goal, 50);
  assert.equal(m.session.done, true);
});

test('merge: "Xóa toàn bộ" (epoch mới hơn) thắng toàn bộ', () => {
  const old = randomBundle(7, 'A');
  const reset = P.empty();
  reset.epoch = T0 + 99;
  assert.equal(json(P.merge(old, reset)), json(P.normalize(reset)));
  assert.equal(json(P.merge(reset, old)), json(P.normalize(reset)));
});

test('đánh dấu câu: bản mới nhất thắng', () => {
  const a = P.empty(), b = P.empty();
  P.setFlag(a, 'm2-de01-q1', true, 100);
  P.setFlag(b, 'm2-de01-q1', false, 200);
  assert.equal(P.qStats(P.merge(a, b), 'm2-de01-q1').flag, false);
  assert.equal(P.qStats(P.merge(b, a), 'm2-de01-q1').flag, false);
});

test('totals: EXP, berry, phân bón còn lại, điểm cây sau thu hoạch', () => {
  const b = P.empty();
  P.addDaily(b, 'A', '2026-11-19', 'exp', 120);
  P.addDaily(b, 'B', '2026-11-20', 'exp', 30);
  P.addDaily(b, 'A', '2026-11-20', 'fert', 3);
  P.addDaily(b, 'A', '2026-11-20', 'fu', 1);
  P.addDaily(b, 'A', '2026-11-20', 'tree', 620);
  b.game.trees.push({ id: 't1', type: 'sakura', date: '2026-11-20', pts: 500 });
  const t = P.totals(b);
  assert.equal(t.exp, 150);
  assert.equal(t.fertLeft, 4);
  assert.equal(t.treePoints, 120);
  assert.equal(P.activeDays(b).size, 0);
});

test('schema: dữ liệu schema mới hơn app → báo lỗi, không ghi đè; có khung migrate', () => {
  assert.throws(() => P.normalize({ schema: 99 }), /mới hơn/);
  assert.equal(P.migrate({}).schema, 1);
  // Mô phỏng nâng cấp: thêm hàm chuyển 1 → 2 rồi bỏ đi
  const saved = P.MIGRATIONS[0];
  P.MIGRATIONS[0] = x => Object.assign(x, { schema: 1, migratedFrom0: true });
  assert.equal(P.migrate({ schema: 0 }).migratedFrom0, true);
  if (saved) P.MIGRATIONS[0] = saved; else delete P.MIGRATIONS[0];
});

test('fromLegacy: chuyển dữ liệu bản mẫu HTML (khoá chiikawa-haitrinh-n3-v1)', () => {
  const legacy = {
    settings: { dark: true, sound: false, goal: 30, focusMin: 30 },
    game: { exp: 245, berry: 90, companion: 'usagi', best: { 1: 80 }, boss: 50, treePoints: 120, fert: 4, trees: [{ type: 'apple', date: '2026-11-01' }], treeType: 'apple', pomoDone: 2 },
    events: [
      { day: '2026-11-18', kind: 'quiz', mondai: 1, wordId: 'm1:位置:いち', correct: true },
      { day: '2026-11-18', kind: 'quiz', mondai: 1, wordId: 'm1:位置:いち', correct: false },
      { day: '2026-11-19', kind: 'flash', wordId: 'm1:位置:いち' },
      { day: '2026-11-19', kind: 'pomo' }
    ],
    cards: { 'm1:位置:いち': { level: 3, due: T0 } }
  };
  const b = P.fromLegacy(legacy, 'legacy', T0);
  const t = P.totals(b);
  assert.equal(t.exp, 245);
  assert.equal(t.berry, 90);
  assert.equal(t.fertLeft, 4);
  assert.equal(t.treePoints, 120);
  assert.equal(b.game.trees.length, 1);
  assert.equal(t.pc, 1);
  assert.equal(t.pm, 30);
  assert.deepEqual(P.dayTotals(b, '2026-11-18'), Object.assign(P.dayTotals(P.empty(), 'x'), { a: 2, c: 1, exp: 245, berry: 90, tree: 620, fert: 2 }));
  assert.equal(b.srs['m1:位置:いち'].i, 7);
  assert.equal(b.srs['m1:位置:いち'].d, T0);
  assert.equal(b.settings.dark, true);
  assert.equal(b.settings.goal, 30);
  assert.equal(b.game.companion[0], 'usagi');
  // Chuyển 2 lần rồi gộp → không nhân đôi
  const again = P.merge(b, P.fromLegacy(legacy, 'legacy', T0 + 5000));
  assert.equal(P.totals(again).exp, 245);
  // Gộp với tiến trình mới: cài đặt mới thắng bản cũ
  const fresh = P.empty();
  P.setSetting(fresh, 'goal', 15, T0);
  assert.equal(P.merge(fresh, b).settings.goal, 15);
});

test('fromLegacy: bản tạm Bước 3 (có id câu + điểm theo đề)', () => {
  const tam = {
    settings: { goal: 20 }, game: { exp: 22, bestSet: { 'm1-de01': 90 }, fert: 2 },
    events: [{ day: '2026-11-20', kind: 'quiz', mondai: 1, qid: 'm1-de01-q3', correct: false }],
    cards: { 'm1:伝える:つたえる': { d: T0, i: 0, e: 2.5, r: 0, l: 0, t: 0 } }
  };
  const b = P.fromLegacy(tam, 'tam', T0);
  assert.equal(P.qStats(b, 'm1-de01-q3').wrong, 1);
  assert.equal(P.best(b, 'm1-de01'), 90);
  assert.ok(b.srs['m1:伝える:つたえる']);
});

test('fitSize thu gọn khi quá giới hạn', () => {
  const b = P.empty();
  for (let i = 0; i < 400; i++) P.addDaily(b, 'A', U.dayKey(U.addDays(T0, -i)), 'a', 5);
  const fit = P.fitSize(P.normalize(b), 5000);
  assert.equal(fit.trimmed, true);
  assert.ok(fit.json.length <= 5000 || Object.keys(fit.bundle.daily).length === 60);
});

test('daily.w (bản 1.7, chữ tự viết): chuẩn hoá giữ lại, gộp 2 thiết bị cộng dồn, cùng thiết bị lấy max, totals có w', () => {
  const day = '2026-11-25';
  const a = P.empty(), b = P.empty();
  P.addDaily(a, 'A', day, 'w', 3);
  P.addDaily(b, 'A', day, 'w', 1);
  P.addDaily(b, 'B', day, 'w', 2);
  assert.equal(P.normalize(JSON.parse(JSON.stringify(a))).daily[day].A.w, 3);
  const m = P.merge(a, b);
  assert.deepEqual(m.daily[day], { A: { w: 3 }, B: { w: 2 } });
  assert.equal(P.dayTotals(m, day).w, 5);
  assert.equal(P.totals(m).w, 5);
  assert.deepEqual(P.merge(m, m), m);
  // bundle cũ (chưa có w) vẫn gộp bình thường, không thêm trường rỗng
  const old = P.empty();
  P.addDaily(old, 'A', day, 'a', 4);
  assert.deepEqual(P.merge(old, a).daily[day], { A: { a: 4, w: 3 } });
});
