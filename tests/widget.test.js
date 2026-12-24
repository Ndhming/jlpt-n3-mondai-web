'use strict';
/**
 * Unit tests cho tính năng iOS Widget (Scriptable 1.8+ · Option 1 + Option 3 Smart Stack)
 * và Database snapshot (widget_snapshots/{token} trên Firebase Spark miễn phí).
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PUB = path.join(ROOT, 'public');
const U = require('../public/js/lib/util.js');
const P = require('../public/js/lib/progress.js');
const A = require('../public/js/lib/albums.js');
const W = require('../public/js/lib/widget.js');

const T0 = new Date(2026, 11, 24, 10, 0, 0).getTime();

/** Nạp db tối giản từ JSON thật của dự án (mondai1 + mondai3) */
function loadRealMiniDb() {
  const m1 = JSON.parse(fs.readFileSync(path.join(PUB, 'data', 'mondai1.json'), 'utf8'));
  const m3 = JSON.parse(fs.readFileSync(path.join(PUB, 'data', 'mondai3.json'), 'utf8'));
  const db = { vocab: new Map(), questions: new Map(), sets: new Map(), mondai: [null] };
  for (const file of [m1, m3]) {
    const entry = { info: { mondai: file.mondai, ja: file.ja, vi: file.vi }, sets: [], predict: [], vocab: [] };
    for (const v of file.vocab) {
      const w = Object.assign({ mondai: file.mondai }, v);
      db.vocab.set(w.id, w);
      entry.vocab.push(w);
    }
    for (const s of file.sets) {
      const set = Object.assign({ mondai: file.mondai, source: 'mondai' }, s);
      set.questions = s.questions.map(q => Object.assign({ mondai: file.mondai, setId: s.id }, q));
      set.questions.forEach(q => db.questions.set(q.id, q));
      db.sets.set(set.id, set);
      entry.sets.push(set);
    }
    db.mondai[file.mondai] = entry;
  }
  return db;
}

test('token widget: sinh mã bí mật 32 hex chuẩn w_..., duy nhất và kiểm tra hợp lệ chặt chẽ', () => {
  const t1 = W.generateToken();
  const t2 = W.generateToken();
  assert.match(t1, /^w_[a-f0-9]{32}$/);
  assert.match(t2, /^w_[a-f0-9]{32}$/);
  assert.notEqual(t1, t2);
  assert.equal(W.isValidToken(t1), true);
  assert.equal(W.isValidToken(''), false);
  assert.equal(W.isValidToken('w_123'), false);
  assert.equal(W.isValidToken('w_' + 'z'.repeat(32)), false);
  assert.equal(W.isValidToken('../users/abc'), false);
});

test('progress.js: lưu & gộp đối xứng/idempotent widget token và album mặc định giữa nhiều thiết bị', () => {
  const a = P.empty(), b = P.empty();
  const tokA = W.generateToken();
  const tokB = W.generateToken();
  P.setWidgetPref(a, 'token', tokA, T0);
  P.setWidgetPref(a, 'album', 'a_deck1', T0);
  P.setWidgetPref(b, 'token', tokB, T0 + 5000);
  P.setWidgetPref(b, 'album', 'a_deck2', T0 - 1000);

  const ab = P.merge(a, b);
  const ba = P.merge(b, a);
  assert.equal(JSON.stringify(ab), JSON.stringify(ba), 'merge widget phải đối xứng');
  assert.equal(JSON.stringify(P.merge(ab, b)), JSON.stringify(ab), 'merge widget phải idempotent');
  assert.equal(P.widgetPrefs(ab).token, tokB, 'token mới hơn phải thắng');
  assert.equal(P.widgetPrefs(ab).album, 'a_deck1', 'album mới hơn phải thắng');
  // Chuẩn hóa bundle cũ không có game.widget vẫn hợp lệ
  const old = P.empty();
  delete old.game.widget;
  assert.deepEqual(P.widgetPrefs(P.normalize(old)), { token: '', album: '' });
});

test('flameTier & resolveCrew đồng bộ với art.js', () => {
  assert.equal(W.flameTier(0), 0);
  assert.equal(W.flameTier(1), 1);
  assert.equal(W.flameTier(3), 2);
  assert.equal(W.flameTier(7), 3);
  assert.equal(W.flameTier(14), 4);
  assert.equal(W.flameTier(30), 5);
  assert.equal(W.resolveCrew('chiikawa'), 'luffy');
  assert.equal(W.resolveCrew('hachiware'), 'chopper');
  assert.equal(W.resolveCrew('zoro'), 'zoro');
  assert.equal(W.resolveCrew('unknown'), 'luffy');
});

test('extractStudiedQuestions: chỉ lấy câu user từng làm từ bundle.q, ưu tiên câu sai trước câu đã đúng', () => {
  const db = loadRealMiniDb();
  const b = P.empty();
  const qIds = [...db.questions.keys()].slice(0, 5);
  // q0: làm đúng 2 lần
  P.recordAnswer(b, 'd1', qIds[0], 1, true, T0 - 5000);
  P.recordAnswer(b, 'd1', qIds[0], 1, true, T0 - 2000);
  // q1: sai 2 lần liên tiếp (ưu tiên cao nhất)
  P.recordAnswer(b, 'd1', qIds[1], 2, false, T0 - 4000);
  P.recordAnswer(b, 'd1', qIds[1], 2, false, T0 - 1000);
  // q2: từng sai 1 lần rồi đúng
  P.recordAnswer(b, 'd1', qIds[2], 3, false, T0 - 6000);
  P.recordAnswer(b, 'd1', qIds[2], 1, true, T0 - 3000);
  // q3, q4: chưa từng làm → không được xuất hiện

  const list = W.extractStudiedQuestions(b, db, 10);
  assert.equal(list.length, 3);
  assert.deepEqual(list.map(x => x.id), [qIds[1], qIds[2], qIds[0]]);
  assert.equal(list[0].w, 2);
  assert.equal(list[0].ok, false);
  assert.equal(Array.isArray(list[0].ch) && list[0].ch.length === 4, true);
  assert.ok(list[0].ans >= 1 && list[0].ans <= 4);
});

test('pickQuizPool: trộn câu vừa sai, câu lâu chưa gặp và câu mới làm; nhiều câu sai không lấn hết chỗ', () => {
  const db = loadRealMiniDb();
  const b = P.empty();
  const ids = [...db.questions.values()].filter(q => q.choices && q.choices.length >= 4).slice(0, 120).map(q => q.id);
  assert.equal(ids.length, 120);
  ids.forEach((id, i) => P.recordAnswer(b, 'd1', id, 1, i >= 70, T0 - (i >= 95 ? 20 : 1) * U.DAY));
  const pool = W.pickQuizPool(b, db, T0);
  const n = g => pool.filter(x => x.g === g).length;
  assert.equal(pool.length, 60);
  assert.deepEqual([n('w'), n('o'), n('r')], [30, 18, 12]);
  assert.equal(new Set(pool.map(x => x.id)).size, 60);
  // Chỉ có câu sai → vẫn lấy đủ 60 câu
  const only = P.empty(); ids.slice(0, 70).forEach(id => P.recordAnswer(only, 'd1', id, 1, false, T0 - 1000));
  assert.equal(W.pickQuizPool(only, db, T0).length, 60);
});

test('buildSnapshot cho User mới (chưa làm câu nào, chưa tạo album): fallback an toàn, không chứa PII', () => {
  const db = loadRealMiniDb();
  const b = P.empty();
  const snap = W.buildSnapshot(b, db, { now: T0 });

  assert.equal(snap.v, 1);
  assert.equal(snap.crew, 'luffy');
  assert.equal(snap.streak, 0);
  assert.equal(snap.flameTier, 0);
  assert.equal(snap.studiedCount, 0);
  assert.equal(snap.quizIsSample, true);
  assert.ok(snap.quizPool.length >= 10, 'user mới phải có câu mẫu để Tab 2 không bị trống');
  assert.ok(snap.wordPool.length >= 15, 'Tab 1 phải có danh sách từ vựng hôm nay');
  assert.ok(snap.decks.length >= 1 && snap.decks[0].id === 'default', 'Tab 3 phải có bộ thẻ mặc định');
  assert.ok(snap.decks[0].cards.length >= 15, 'bộ mặc định phải có thẻ');
  // Không bao giờ rò rỉ dữ liệu nhạy cảm
  const raw = JSON.stringify(snap);
  assert.ok(!raw.includes('email') && !raw.includes('password'));
  assert.ok(Buffer.byteLength(raw, 'utf8') < 180000, 'snapshot phải gọn nhẹ dưới 180 KB');
});

test('buildSnapshot cho User đang học: đồng bộ nhân vật, streak, câu đã học và Album tự tạo', () => {
  const db = loadRealMiniDb();
  const b = P.empty();
  P.setProfileName(b, 'Minh N3', T0);
  b.game.crew.active = ['zoro', T0];
  // Tạo streak 12 ngày liên tiếp
  for (let i = 0; i < 12; i++) {
    P.addDaily(b, 'd1', U.dayKey(T0 - i * U.DAY), 'a', 10);
    P.addDaily(b, 'd1', U.dayKey(T0 - i * U.DAY), 'c', 8);
  }
  const qIds = [...db.questions.keys()].slice(0, 6);
  qIds.forEach((id, i) => P.recordAnswer(b, 'd1', id, 1, i % 2 === 0, T0 - i * 1000));

  const vIds = [...db.vocab.keys()].slice(0, 10);
  const albumId = A.create(b.albums, 'Từ hay sai N3', T0);
  A.addMany(b.albums, albumId, vIds.slice(0, 6), T0);
  P.setWidgetPref(b, 'album', albumId, T0);

  const snap = W.buildSnapshot(b, db, { now: T0 });
  assert.equal(snap.name, 'Minh N3');
  assert.equal(snap.crew, 'zoro');
  assert.equal(snap.streak, 12);
  assert.equal(snap.flameTier, 3);
  assert.equal(snap.studiedCount, 6);
  assert.equal(snap.quizIsSample, false);
  assert.equal(snap.quizPool.length, 6);
  assert.equal(snap.defaultAlbum, albumId);
  assert.ok(snap.decks.some(d => d.id === albumId && d.name === 'Từ hay sai N3' && d.cards.length === 6));
  assert.ok(snap.decks.some(d => d.id === 'default' && d.isDefault === true));
});

test('Admin Sandbox presets: tạo đủ 3 trạng thái biên (new · active · legend)', () => {
  const db = loadRealMiniDb();
  const sNew = W.buildSnapshot(W.buildAdminPresetBundle('new', 'adm', db, T0), db, { now: T0 });
  const sAct = W.buildSnapshot(W.buildAdminPresetBundle('active', 'adm', db, T0), db, { now: T0 });
  const sLeg = W.buildSnapshot(W.buildAdminPresetBundle('legend', 'adm', db, T0), db, { now: T0 });

  assert.equal(sNew.streak, 0);
  assert.equal(sNew.flameTier, 0);
  assert.equal(sNew.quizIsSample, true);

  assert.equal(sAct.streak, 12);
  assert.equal(sAct.flameTier, 3);
  assert.equal(sAct.quizIsSample, false);
  assert.ok(sAct.decks.length >= 3, 'preset active có ít nhất 2 album mẫu + 1 bộ mặc định');

  assert.equal(sLeg.streak, 30);
  assert.equal(sLeg.flameTier, 5);
  assert.equal(sLeg.quizIsSample, false);
});

test('generateScriptableCode: sinh file JS hợp lệ, hỗ trợ Option 1 & Option 3 Smart Stack, Sáng/Tối tự động và nút tương tác 1.8+', () => {
  const tok = W.generateToken();
  const code = W.generateScriptableCode({
    token: tok,
    appUrl: 'https://jlpt-n3-mondai.web.app',
    projectId: 'jlpt-n3-mondai',
    defaultAlbum: 'a_test1'
  });

  // Kiểm tra cú pháp JavaScript hợp lệ hoàn toàn (không lỗi syntax)
  assert.doesNotThrow(() => new Function(code), 'Scriptable code phải hợp lệ về cú pháp JS');
  assert.ok(code.includes(tok), 'phải gắn sẵn mã token của user');
  assert.ok(code.includes('https://jlpt-n3-mondai.web.app'), 'phải gắn đúng địa chỉ web app');
  assert.ok(code.includes('widget_snapshots/'), 'phải gọi đúng Firestore REST endpoint widget_snapshots');
  // Theme Sáng / Tối tự động theo iOS
  assert.ok(code.includes('Color.dynamic'), 'phải dùng Color.dynamic để tự đổi Sáng/Tối theo iPhone');
  assert.ok(code.includes('#FAF6EE') && code.includes('#D9502F'), 'thiếu bảng màu Theme Sáng');
  assert.ok(code.includes('#091124') && code.includes('#14B8A6'), 'thiếu bảng màu Theme Tối');
  // Option 1 (3 Tab bấm tại chỗ) + Option 3 (Smart Stack via widgetParameter)
  assert.ok(code.includes('widgetParameter'), 'phải đọc args.widgetParameter để hỗ trợ Option 3 Smart Stack');
  assert.ok(code.includes("'vocab'") && code.includes("'quiz'") && code.includes("'flash'"), 'hỗ trợ đủ 3 mặt vocab/quiz/flash');
  assert.ok(code.includes('box.setAction(') && !code.includes('box.addButton(') && code.includes('widgetAction'), 'hỗ trợ nút tương tác Scriptable 1.8+');
  assert.ok(code.includes('URLScheme.forRunningScript()'), 'nút Tạo thẻ mở Scriptable để gõ thẻ (Giang duyệt bản ghép 24/12/2026, trước đó trỏ về #/flash)');
});

test('firestore.rules & cloud.js: bảo mật widget_snapshots (chỉ get bằng token, cấm list, chặn ghi khi Admin Sandbox)', () => {
  const rules = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
  assert.match(rules, /match\s+\/widget_snapshots\/\{tokenId\}/, 'firestore.rules thiếu rule widget_snapshots');
  assert.ok(rules.includes('allow get: if true;'), 'widget_snapshots cần allow get theo mã bí mật');
  assert.ok(rules.includes('allow list: if false;'), 'widget_snapshots phải cấm list để chống quét mã');
  assert.match(rules, /\^w_\[a-f0-9\]\{24,48\}\$/, 'firestore.rules phải kiểm tra định dạng mã token w_...');

  const cloud = fs.readFileSync(path.join(PUB, 'js', 'core', 'cloud.js'), 'utf8');
  assert.ok(cloud.includes('syncWidgetSnapshot'), 'cloud.js thiếu hàm syncWidgetSnapshot');
  assert.match(cloud, /syncWidgetSnapshot[\s\S]{0,220}Store\.adminMode/, 'syncWidgetSnapshot phải chặn ghi Firestore thật khi ở Admin Sandbox');
  assert.ok((cloud.match(/N3WidgetClient\.syncIfEnabled/g) || []).length >= 2, 'cloud.js phải gọi đồng bộ widget cả khi push lẫn khi nhận dữ liệu đồng bộ từ máy khác');
});

test('shouldTriggerWidgetPrompt & widgetInviteCopy: kích hoạt đúng 1 lần khi đủ ≥30 phút hoặc ≥20 câu, đủ 9 thoại Băng Mũ Rơm', () => {
  const b0 = P.empty();
  assert.equal(W.shouldTriggerWidgetPrompt(b0, { widgetPromptSeen: false }).show, false, 'mới tinh chưa đủ mốc → không hiện');

  // Đủ 30 phút học thực (1800 giây)
  const bTime = P.empty();
  P.addDaily(bTime, 'd1', U.dayKey(T0), 'sec', 1800);
  const rTime = W.shouldTriggerWidgetPrompt(bTime, { widgetPromptSeen: false });
  assert.equal(rTime.show, true);
  assert.equal(rTime.reason, 'time');
  assert.ok(rTime.minutes >= 30);

  // Hoặc đủ 20 câu đã làm
  const bQ = P.empty();
  for (let i = 1; i <= 20; i++) P.recordAnswer(bQ, 'd1', 'm1-de01-q' + i, 1, true, T0 - i * 1000);
  const rQ = W.shouldTriggerWidgetPrompt(bQ, { widgetPromptSeen: false });
  assert.equal(rQ.show, true);
  assert.equal(rQ.reason, 'questions');
  assert.ok(rQ.count >= 20);

  // Đã từng hiện rồi hoặc đã bật widget token → không hiện lại
  assert.equal(W.shouldTriggerWidgetPrompt(bTime, { widgetPromptSeen: true }).show, false);
  P.setWidgetPref(bTime, 'token', W.generateToken(), T0);
  assert.equal(W.shouldTriggerWidgetPrompt(bTime, { widgetPromptSeen: false }).show, false);

  // Đủ 9 lời thoại tự nhiên cho 9 thành viên Băng Mũ Rơm
  for (const id of ['luffy', 'zoro', 'nami', 'usopp', 'sanji', 'chopper', 'robin', 'franky', 'brook']) {
    const copy = W.widgetInviteCopy(id, rTime);
    assert.equal(copy.crewId, id);
    assert.ok(copy.badge.length > 4 && copy.title.length > 8 && copy.body.length > 20, `thiếu lời thoại widget cho ${id}`);
    assert.ok(!copy.body.includes('{'), `lời thoại ${id} còn biến chưa điền`);
  }
});
