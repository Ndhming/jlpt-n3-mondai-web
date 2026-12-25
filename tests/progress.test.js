'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const U = require('../public/js/lib/util.js');
const SRS = require('../public/js/lib/srs.js');
const P = require('../public/js/lib/progress.js');
const A = require('../public/js/lib/albums.js');
const C = require('../public/js/lib/cards.js');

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
  // schema 2
  if (r() > 0.4) P.addDaily(b, dev, U.dayKey(T0), 'sec', Math.floor(r() * 900));
  if (r() > 0.6) P.addDaily(b, dev, U.dayKey(T0), 'path', 1 + Math.floor(r() * 2));
  if (r() > 0.5) P.setOnboarded(b, r() > 0.3, T0 + Math.floor(r() * 1e6));
  ['p-m1-01', 'p-m1-02', 'p-m3-04'].forEach(id => {
    if (r() > 0.5) b.path[id] = { best: Math.floor(r() * 101), done: T0 + Math.floor(r() * 1e7), runs: 1 + Math.floor(r() * 4) };
  });
  ['1', '3'].forEach(m => {
    if (r() > 0.5) b.review[m] = { match: T0 + Math.floor(r() * 1e6), abcd: r() > 0.5 ? T0 + Math.floor(r() * 1e6) : 0, race: T0 + Math.floor(r() * 1e6) };
    if (r() > 0.5) b.games.race[m] = { bestMs: 8000 + Math.floor(r() * 30000) };
    if (r() > 0.5) b.games.match[m] = { bestErr: Math.floor(r() * 4) };   // có thể = 0 (không sai lần nào)
  });
  ['日', '学', '語'].forEach(ch => { if (r() > 0.5) { const n = 1 + Math.floor(r() * 3); for (let i = 0; i < n; i++) P.recordWriting(b, ch, 1 + Math.floor(r() * 3)); } });
  if (r() > 0.5) P.setSetting(b, 'dailyMin', [10, 15, 20, 30, 45][Math.floor(r() * 5)], T0 + Math.floor(r() * 1e6));
  // schema 3: album dùng chung id cố định để 2 thiết bị cùng sửa 1 album
  if (r() > 0.3) {
    const id = 'a_shared';
    if (!b.albums[id]) b.albums[id] = { c: 1000 + Math.floor(r() * 50), del: 0, ids: {}, name: ['Chung', 1] };
    ['m1:位置:いち', 'm2:関係:かんけい', 'm3:比較:ひかく', 'm4:w4', 'm5:w5'].forEach(w => { if (r() > 0.4) A.setWord(b.albums, id, w, r() > 0.3, T0 + Math.floor(r() * 1e7)); });
    if (r() > 0.6) A.rename(b.albums, id, 'Tên ' + dev + seed, T0 + Math.floor(r() * 1e7));
    if (r() > 0.85) A.remove(b.albums, id, T0 + Math.floor(r() * 1e7));
  }
  if (r() > 0.5) A.create(b.albums, 'Riêng ' + dev, T0 + Math.floor(r() * 1e7), () => dev.toLowerCase() + seed);
  // schema 5: thẻ tự viết, id cố định để 2 thiết bị cùng sửa / xoá 1 thẻ
  if (r() > 0.3) {
    b.cards.my_shared = { c: 1000, t: 1000, del: 0, k: '語', m: 'gốc' };
    if (r() > 0.4) C.update(b.cards, 'my_shared', { k: '語', m: 'sửa ' + dev + seed }, T0 + Math.floor(r() * 5) * 1000);
    if (r() > 0.5) b.srs.my_shared = SRS.review(SRS.newCard(), r() > 0.5, T0 + Math.floor(r() * 4 * U.DAY));
    if (r() > 0.8) C.remove(b.cards, 'my_shared', T0 + Math.floor(r() * 1e7));
  }
  if (r() > 0.5) C.create(b.cards, { k: dev, m: 'riêng' }, T0 + Math.floor(r() * 1e7), () => dev.toLowerCase() + seed);
  b.session = { id: `${dev}-s${seed}`, kind: 'set', setId: 'm1-de01', qids: qids.slice(0, 3), index: 1, answers: [{ choice: 2, correct: true }], savedAt: T0 + Math.floor(r() * 1e7) };
  return P.normalize(b);
}

test('normalize: dữ liệu rỗng / sai kiểu → bundle rỗng hợp lệ; chuẩn hoá 2 lần không đổi', () => {
  assert.equal(P.normalize(null).schema, P.SCHEMA);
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
  assert.equal(P.migrate({}).schema, P.SCHEMA, 'không có schema = schema 1 → chuyển lên bản hiện tại');
  // Mô phỏng nâng cấp: thêm hàm chuyển 0 → 1 rồi bỏ đi
  const saved = P.MIGRATIONS[0];
  P.MIGRATIONS[0] = x => Object.assign(x, { schema: 1, migratedFrom0: true });
  assert.equal(P.migrate({ schema: 0 }).migratedFrom0, true);
  assert.equal(P.migrate({ schema: 0 }).schema, P.SCHEMA);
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

// ---------------------------------------------------------------------------
// Schema 2 (bản 2.0)
// ---------------------------------------------------------------------------
/** Bundle schema 1 "thật" như bản 1.7.1 lưu ra (không có profile/path/…; settings kiểu cũ; daily có w) */
function schema1Sample() {
  return {
    schema: 1, epoch: 0,
    q: { 'm1-de01-q1': { n: { A: 2 }, c: { A: 1 }, p: { 3: { A: 1 } }, last: T0, ok: true, flag: [true, T0] } },
    srs: { 'm1:位置:いち': Object.assign(SRS.newCard(), { d: T0 + U.DAY, i: 3, r: 2, l: 0, t: T0 }) },
    sets: { 'm1-de01': { best: 80, runs: [{ id: 'A-run-1', t: T0, score: 8, total: 10, ms: 60000 }] } },
    session: null,
    daily: { '2026-11-24': { A: { a: 10, c: 7, v: 3, exp: 120, w: 2 } } },
    game: { companion: ['usagi', T0], treeType: ['apple', T0], trees: [] },
    settings: { dark: true, furigana: false, voice: '', sound: true, auto: false, vibrate: true, goal: 30, focusMin: 25, breakMin: 5, autoNext: false, t: T0 }
  };
}

test('MIGRATIONS[1]: bundle schema 1 thật → schema 2 không mất gì, có trường mới mặc định', () => {
  const old = schema1Sample();
  const b = P.normalize(old);
  assert.equal(b.schema, P.SCHEMA);
  // dữ liệu cũ giữ nguyên
  for (const k of ['q', 'srs', 'sets', 'daily', 'game']) assert.deepEqual(b[k], P.normalize(Object.assign({}, old, { schema: 1 }))[k], k);
  assert.deepEqual(b.q['m1-de01-q1'].flag, [true, T0]);
  assert.equal(b.daily['2026-11-24'].A.w, 2, "giữ 'w' của bản 1.7");
  assert.equal(b.settings.dark, true);
  assert.equal(b.settings.goal, 30);
  assert.equal(b.settings.t, T0);
  // trường mới
  assert.deepEqual(b.profile, { onboarded: [false, 0] });
  assert.deepEqual([b.path, b.review, b.games, b.writing], [{}, {}, { match: {}, race: {} }, {}]);
  Object.assign(P.DEFAULT_SETTINGS, {});
  assert.equal(b.settings.dailyMin, 15);
  assert.equal(b.settings.showVi, true);
  assert.equal(b.settings.writeHint, 'mau');
  assert.equal(b.settings.examMonth, 0);
  // chuẩn hoá lại không đổi; gộp bản cũ (schema 1) với bản mới (schema 2) không mất gì
  assert.equal(json(P.normalize(b)), json(b));
  const other = randomBundle(7, 'B');
  const m = P.merge(old, other);
  assert.equal(m.schema, P.SCHEMA);
  assert.ok(m.q['m1-de01-q1'] && m.srs['m1:位置:いち'] && m.sets['m1-de01'].best >= 80 && m.daily['2026-11-24'].A.w === 2);
});

test('App cũ (bản 1.7.1, schema 1) gặp dữ liệu schema 2 → báo lỗi để chỉ đọc, không ghi đè', () => {
  const oldPath = require('path').join(__dirname, 'fixtures', 'ban-cu', 'v1.7.1', 'progress.js');
  delete require.cache[require.resolve(oldPath)];
  const OldP = require(oldPath);
  assert.equal(OldP.SCHEMA, 1);
  const b2 = P.normalize(schema1Sample());
  assert.throws(() => OldP.normalize(JSON.parse(JSON.stringify(b2))), /mới hơn ứng dụng/);
  assert.throws(() => OldP.merge(OldP.empty(), JSON.parse(JSON.stringify(b2))), /mới hơn ứng dụng/);
});

test('schema 2: chuẩn hoá loại giá trị sai (settings ngoài miền, bảng lạ)', () => {
  const b = P.normalize({
    schema: 2,
    settings: { examMonth: 5, examYear: 1999, dailyMin: 0, pathPerDay: 9, writeHint: 'ghost', showVi: 'no', t: 5 },
    profile: { onboarded: 'yes' },
    path: { 'p-m1-01': { best: 250, done: -3, runs: 2, x: 1 }, '<script>': { best: 1 } },
    review: { 9: { match: 1 }, 2: { match: 'a', race: 5 } },
    games: { race: { 1: { bestMs: 0 } }, match: { 1: { bestErr: 0 }, 2: { bestErr: -1 } } },
    writing: { 日本: { n: 1 }, 日: { n: 2, best: 7 } }
  });
  assert.deepEqual(b.settings, Object.assign({}, P.DEFAULT_SETTINGS, { t: 5 }));
  assert.deepEqual(b.profile, { onboarded: [false, 0] });
  assert.deepEqual(b.path, { 'p-m1-01': { best: 100, runs: 2 } });
  assert.deepEqual(b.review, { 2: { race: 5 } });
  assert.deepEqual(b.games, { match: { 1: { bestErr: 0 } }, race: {} }, 'bestErr = 0 hợp lệ; bestMs = 0 thì bỏ');
  assert.deepEqual(b.writing, { 日: { best: 3, n: 2 } });
});

test('schema 2: gộp từng phần mới đúng nguyên tắc', () => {
  const a = P.empty(), b = P.empty();
  a.path['p-m1-01'] = { best: 60, done: 2000, runs: 1 };
  b.path['p-m1-01'] = { best: 90, done: 1000, runs: 3 };
  b.path['p-m1-02'] = { best: 40, done: 5000, runs: 1 };
  a.review[1] = { match: 10 }; b.review[1] = { abcd: 20, match: 5 };
  a.games.race[1] = { bestMs: 9000 }; b.games.race[1] = { bestMs: 12000 };
  a.games.match[1] = { bestErr: 2 }; b.games.match[1] = { bestErr: 0 };
  P.recordWriting(a, '日', 2); P.recordWriting(a, '日', 1); P.recordWriting(b, '日', 3);
  P.setOnboarded(a, true, 100); P.setOnboarded(b, false, 50);
  const m = P.merge(a, b);
  assert.deepEqual(m.path, { 'p-m1-01': { best: 90, done: 1000, runs: 3 }, 'p-m1-02': { best: 40, done: 5000, runs: 1 } }, 'path: max, done = lần sớm nhất');
  assert.deepEqual(m.review, { 1: { abcd: 20, match: 10 } });
  assert.deepEqual(m.games, { match: { 1: { bestErr: 0 } }, race: { 1: { bestMs: 9000 } } }, 'games: min');
  assert.deepEqual(m.writing, { 日: { best: 3, n: 2 } });
  assert.equal(P.onboarded(m), true, 'onboarded: bản mới nhất thắng');
  P.setOnboarded(b, false, 200);
  assert.equal(P.onboarded(P.merge(a, b)), false);
});

test('schema 2: daily.sec / daily.path cộng dồn theo thiết bị, tổng hợp đúng', () => {
  const day = '2026-11-25';
  const a = P.empty(), b = P.empty();
  P.addDaily(a, 'A', day, 'sec', 300); P.addDaily(a, 'A', day, 'path', 1);
  P.addDaily(b, 'A', day, 'sec', 120); P.addDaily(b, 'B', day, 'sec', 600);
  const m = P.merge(a, b);
  assert.equal(P.dayTotals(m, day).sec, 900);
  assert.equal(P.dayTotals(m, day).path, 1);
  assert.equal(P.totals(m).sec, 900);
});

test('cloud: bundle schema 2 lớn (đủ 1.272 câu, 954 thẻ, 800 ngày, 2.000 chữ viết) vẫn dưới 900 KB', () => {
  const b = P.empty();
  for (let i = 0; i < 1272; i++) P.recordAnswer(b, 'dA', 'th-de' + i + '-q1', 2, i % 3 > 0, T0 + i);
  for (let i = 0; i < 954; i++) b.srs['m1:w' + i] = SRS.review(SRS.newCard(), true, T0);
  for (let i = 0; i < 800; i++) ['dA', 'dB'].forEach(d => { const day = U.dayKey(U.addDays(T0, -i)); ['a', 'c', 'v', 'sec', 'exp', 'path'].forEach(k => P.addDaily(b, d, day, k, 37)); });
  for (let i = 0; i < 40; i++) b.path['p-m' + (1 + i % 5) + '-' + String(i).padStart(2, '0')] = { best: 95, done: T0, runs: 3 };
  for (let i = 0; i < 2000; i++) b.writing[String.fromCodePoint(0x4e00 + i)] = { n: 4, best: 3 };
  const fit = P.fitSize(P.normalize(b), 900000);
  assert.ok(fit.json.length <= 900000, 'kích thước ' + fit.json.length);
  console.log('    kích thước bundle lớn:', Math.round(JSON.stringify(P.normalize(b)).length / 1024), 'KB → sau fitSize', Math.round(fit.json.length / 1024), 'KB');
});

test('activeDays (chuỗi ngày): tính cả ngày chỉ học ≥ 1 phút hoặc chỉ tự viết', () => {
  const b = P.empty();
  P.addDaily(b, 'A', '2026-11-20', 'a', 1);
  P.addDaily(b, 'A', '2026-11-21', 'sec', 59);
  P.addDaily(b, 'A', '2026-11-22', 'sec', 60);
  P.addDaily(b, 'A', '2026-11-23', 'w', 1);
  P.addDaily(b, 'A', '2026-11-24', 'pc', 1);
  assert.deepEqual([...P.activeDays(b)].sort(), ['2026-11-20', '2026-11-22', '2026-11-23']);
});

test('MIGRATIONS[2]: schema 2 → 3 giữ nguyên dữ liệu cũ, thêm albums rỗng', () => {
  const old = JSON.parse(JSON.stringify(randomBundle(7, 'A')));
  old.schema = 2; delete old.albums;
  const b = P.normalize(old);
  assert.equal(b.schema, P.SCHEMA);
  assert.deepEqual(b.albums, {});
  for (const k of ['q', 'srs', 'sets', 'daily', 'game', 'settings', 'profile', 'path', 'review', 'games', 'writing', 'session']) assert.deepEqual(b[k], old[k], k);
});

test('App cũ (bản 2.3.1, schema 2) gặp dữ liệu schema 3 → báo lỗi để chỉ đọc, không ghi đè', () => {
  const oldPath = require('path').join(__dirname, 'fixtures', 'ban-cu', 'v2.3.1', 'progress.js');
  delete require.cache[require.resolve(oldPath)];
  const OldP = require(oldPath);
  assert.equal(OldP.SCHEMA, 2);
  const b3 = P.empty();
  A.create(b3.albums, 'Album', T0, () => 'x');
  assert.throws(() => OldP.normalize(JSON.parse(JSON.stringify(b3))), /mới hơn ứng dụng/);
  assert.throws(() => OldP.merge(OldP.empty(), JSON.parse(JSON.stringify(b3))), /mới hơn ứng dụng/);
});

test('schema 3: album đi qua normalize / merge; thêm từ vào album không tạo thẻ SRS', () => {
  const a = P.empty(), b = P.empty();
  const id = A.create(a.albums, 'Từ hay nhầm', T0, () => 'abc');
  b.albums[id] = JSON.parse(JSON.stringify(a.albums[id]));
  A.setWord(a.albums, id, 'm1:位置:いち', true, T0 + 1000);
  A.setWord(b.albums, id, 'm2:関係:かんけい', true, T0 + 2000);
  const m = P.merge(a, b);
  assert.deepEqual(A.activeIds(m.albums[id]), ['m1:位置:いち', 'm2:関係:かんけい']);
  assert.deepEqual(m.srs, {}, 'album không tạo thẻ SRS');
  assert.equal(json(P.merge(b, a)), json(m));
  assert.equal(json(P.normalize(JSON.parse(json(m)))), json(m));
});

test('cloud: bundle lớn + album đầy (30 album, tổng 3.000 từ, 4.000 khoá) vẫn dưới 900 KB tính theo byte UTF-8', () => {
  const b = P.empty();
  for (let i = 0; i < 1272; i++) P.recordAnswer(b, 'dA', 'th-de' + i + '-q1', 2, i % 3 > 0, T0 + i);
  const words = [];
  for (let m = 1; m <= 5; m++) for (let i = 0; i < 191; i++) words.push('m' + m + ':漢字語彙' + i + ':かんじごい');
  for (const w of words) b.srs[w] = SRS.review(SRS.newCard(), true, T0);
  for (let i = 0; i < 800; i++) ['dA', 'dB'].forEach(d => { const day = U.dayKey(U.addDays(T0, -i)); ['a', 'c', 'v', 'sec', 'exp', 'path'].forEach(k => P.addDaily(b, d, day, k, 37)); });
  for (let i = 0; i < 2000; i++) b.writing[String.fromCodePoint(0x4e00 + i)] = { n: 4, best: 3 };
  let n = 0;
  for (let k = 0; k < 30; k++) {
    const id = A.create(b.albums, 'Album số ' + k + ' — tên khá dài cho đủ sáu mươi ký tự tiếng Việt', T0 + k * 1000, () => 'r' + k);
    for (let i = 0; i < 100; i++) { A.setWord(b.albums, id, words[(k * 31 + i) % words.length], true, T0 + n * 1000); n++; }
    for (let i = 100; i < 133; i++) { A.setWord(b.albums, id, words[(k * 31 + i) % words.length], true, T0); A.setWord(b.albums, id, words[(k * 31 + i) % words.length], false, T0 + 5e6); }
  }
  const nb = P.normalize(b);
  assert.equal(A.totalWords(nb.albums), 3000);
  const fit = P.fitSize(nb, 900000);
  const bytes = Buffer.byteLength(fit.json, 'utf8');
  assert.ok(bytes <= 900000, 'kích thước ' + bytes);
  console.log('    bundle lớn + album đầy:', Math.round(bytes / 1024), 'KB (UTF-8)');
});

test('attempts: tổng số lần trả lời 1 câu trên mọi thiết bị; daily có bộ đếm ván game kg', () => {
  const b = P.empty();
  assert.equal(P.attempts(b, 'm1-de01-q1'), 0);
  P.recordAnswer(b, 'dA', 'm1-de01-q1', 1, true);
  P.recordAnswer(b, 'dB', 'm1-de01-q1', 2, false);
  P.recordAnswer(b, 'dB', 'm1-de01-q1', 1, true);
  assert.equal(P.attempts(b, 'm1-de01-q1'), 3);
  assert.ok(P.DAILY_FIELDS.includes('kg'));
  P.addDaily(b, 'dA', '2026-12-18', 'kg', 2);
  P.addDaily(b, 'dB', '2026-12-18', 'kg', 1);
  assert.equal(P.dayTotals(b, '2026-12-18').kg, 3);
});

test('daily có bộ đếm lượt Flashcard có thưởng (fr)', () => {
  const b = P.normalize({});
  P.addDaily(b, 'dev1', '2026-12-18', 'fr', 2);
  assert.equal(P.dayTotals(b, '2026-12-18').fr, 2);
});
