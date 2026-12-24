'use strict';
/**
 * Unit test cho hệ thống kịch bản Web Push Notification (lib/notify.js).
 * Khớp 100% với docs/kich-ban-thong-bao.xlsx (5 kịch bản × 9 thành viên Băng Mũ Rơm).
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const N = require('../public/js/lib/notify.js');

const CREW_9 = ['luffy', 'zoro', 'nami', 'usopp', 'sanji', 'chopper', 'robin', 'franky', 'brook'];
const SCENARIOS = ['NOTI_01', 'NOTI_02', 'NOTI_03', 'NOTI_04', 'NOTI_05'];

function baseState(over = {}) {
  return Object.assign({
    enabled: true,
    hour: 20,
    minute: 0,
    streakRescue: true,
    bossRemind: true,
    paused: false,
    lastStudiedDay: '2026-12-23',
    streak: 5,
    bossUnlocked: true,
    bossFeatureOpen: true,
    bossPlaysDay: '',
    bossPlaysCount: 0,
    crewId: 'luffy',
    sent: {}
  }, over);
}

test('đủ 9 thành viên Băng Mũ Rơm × 5 kịch bản = 45 câu thoại hợp lệ', () => {
  assert.deepEqual(Object.keys(N.CREW_LINES).sort(), [...CREW_9].sort());
  for (const id of CREW_9) {
    for (const sc of SCENARIOS) {
      const msg = N.buildNotification(sc, { crewId: id, streak: 7, bossName: 'Buggy' });
      assert.ok(msg.title.length > 4, `${id}/${sc} thiếu title`);
      assert.ok(msg.body.length > 10, `${id}/${sc} thiếu body`);
      assert.ok(!msg.title.includes('{') && !msg.body.includes('{'), `${id}/${sc} còn biến chưa điền`);
      assert.ok(msg.url.startsWith('#'), `${id}/${sc} thiếu route hash`);
    }
  }
  const bossMsg = N.buildNotification('NOTI_03', { crewId: 'zoro', bossName: 'Kaido' });
  assert.ok(bossMsg.title.includes('Kaido') || bossMsg.body.includes('Kaido'));
  assert.equal(bossMsg.url, '#/boss');
  const streakMsg = N.buildNotification('NOTI_02', { crewId: 'chopper', streak: 12 });
  assert.ok(streakMsg.body.includes('12'));
  assert.equal(streakMsg.url, '#/path');
  const idleMsg = N.buildNotification('NOTI_04', { crewId: 'luffy' });
  assert.equal(idleMsg.url, '#/');
});

test('luật 4 mốc hoàn thành (Smart Skip): chỉ Lộ trình / Test đủ / Boss / Pomodoro mới tính là đã học', () => {
  assert.equal(N.isValidStudyCompletion({ kind: 'path', completed: true }), true);
  assert.equal(N.isValidStudyCompletion({ kind: 'quiz', completed: true, incomplete: false }), true);
  assert.equal(N.isValidStudyCompletion({ kind: 'quiz', completed: true, incomplete: true }), false);
  assert.equal(N.isValidStudyCompletion({ kind: 'boss', completed: true }), true);
  assert.equal(N.isValidStudyCompletion({ kind: 'pomo', completed: true }), true);
  assert.equal(N.isValidStudyCompletion({ kind: 'flash', completed: true }), false);
  assert.equal(N.isValidStudyCompletion({ kind: 'kanji', completed: true }), false);
});

test('NOTI_01: bắn đúng khung giờ user chọn khi hôm nay chưa học, bỏ qua khi hôm nay đã học', () => {
  const st = baseState({ hour: 20, minute: 0, lastStudiedDay: '2026-12-23' });
  const r1 = N.evaluateSchedule(st, { dayKey: '2026-12-24', hour: 20, minute: 0, bossName: 'Buggy' });
  assert.equal(r1.fire, true);
  assert.equal(r1.scenario, 'NOTI_01');

  // Sai giờ → không bắn
  const rWrong = N.evaluateSchedule(st, { dayKey: '2026-12-24', hour: 19, minute: 45, bossName: 'Buggy' });
  assert.equal(rWrong.fire, false);

  // Hôm nay đã học → Smart Skip
  const stDone = baseState({ hour: 20, minute: 0, lastStudiedDay: '2026-12-24' });
  const rDone = N.evaluateSchedule(stDone, { dayKey: '2026-12-24', hour: 20, minute: 0, bossName: 'Buggy' });
  assert.equal(rDone.fire, false);
  assert.equal(rDone.reason, 'already_studied_today');
});

test('NOTI_02: Cứu Streak lúc 21:30 chỉ bắn khi streak >= 1 và hôm nay chưa học; gộp nếu NOTI_01 sát 21:00–22:00', () => {
  const st = baseState({ streak: 4, lastStudiedDay: '2026-12-23' });
  const r = N.evaluateSchedule(st, { dayKey: '2026-12-24', hour: 21, minute: 30, bossName: 'Buggy' });
  assert.equal(r.fire, true);
  assert.equal(r.scenario, 'NOTI_02');

  // streak = 0 → không bắn NOTI_02
  const r0 = N.evaluateSchedule(baseState({ streak: 0 }), { dayKey: '2026-12-24', hour: 21, minute: 30, bossName: 'Buggy' });
  assert.equal(r0.fire, false);

  // User chọn giờ học 21:15 (sát 21:30) và có streak → NOTI_01 không bắn để tránh nổ 2 cái sát nhau
  const stNear = baseState({ hour: 21, minute: 15, streak: 3 });
  const rNear = N.evaluateSchedule(stNear, { dayKey: '2026-12-24', hour: 21, minute: 15, bossName: 'Buggy' });
  assert.equal(rNear.fire, false);
  assert.equal(rNear.reason, 'merged_into_streak_rescue');
});

test('NOTI_03: Nhắc Đấu Boss lúc 19:30 khi mở Boss & chưa đánh; không bắn nếu đã đánh Ca Trưa hoặc Boss đang khóa', () => {
  const st = baseState({ bossFeatureOpen: true, bossUnlocked: true, bossPlaysDay: '' });
  const r = N.evaluateSchedule(st, { dayKey: '2026-12-24', hour: 19, minute: 30, bossName: 'Enel' });
  assert.equal(r.fire, true);
  assert.equal(r.scenario, 'NOTI_03');
  assert.ok(r.notification.title.includes('Enel') || r.notification.body.includes('Enel'));

  // Đã đánh Ca Trưa → không bắn
  const rPlayed = N.evaluateSchedule(baseState({ bossPlaysDay: '2026-12-24', bossPlaysCount: 1 }), { dayKey: '2026-12-24', hour: 19, minute: 30, bossName: 'Enel' });
  assert.equal(rPlayed.fire, false);

  // Boss đang khóa "Sắp ra mắt" → không bắn
  const rLocked = N.evaluateSchedule(baseState({ bossFeatureOpen: false }), { dayKey: '2026-12-24', hour: 19, minute: 30, bossName: 'Enel' });
  assert.equal(rLocked.fire, false);

  // Nếu user đặt giờ học trùng 19:30 → 19:30 bắn Boss, 20:00 dời NOTI_01 (nếu vẫn chưa học)
  const stSame = baseState({ hour: 19, minute: 30, sent: { NOTI_03: '2026-12-24' } });
  const rShift = N.evaluateSchedule(stSame, { dayKey: '2026-12-24', hour: 20, minute: 0, bossName: 'Enel' });
  assert.equal(rShift.fire, true);
  assert.equal(rShift.scenario, 'NOTI_01');
});

test('NOTI_04 (nghỉ 3 ngày) và NOTI_05 (nghỉ 7 ngày → tự tạm ngưng paused=true)', () => {
  // Nghỉ đúng 3 ngày (20 → 23): không bắn 01/02/03, chỉ bắn NOTI_04 đúng giờ user chọn
  const st3 = baseState({ hour: 20, minute: 0, lastStudiedDay: '2026-12-20', streak: 0 });
  const rBoss3 = N.evaluateSchedule(st3, { dayKey: '2026-12-23', hour: 19, minute: 30, bossName: 'Buggy' });
  assert.equal(rBoss3.fire, false);
  const r3 = N.evaluateSchedule(st3, { dayKey: '2026-12-23', hour: 20, minute: 0, bossName: 'Buggy' });
  assert.equal(r3.fire, true);
  assert.equal(r3.scenario, 'NOTI_04');

  // Nghỉ 4 ngày (đã bắn NOTI_04) → im lặng chờ ngày 7
  const st4 = baseState({ hour: 20, minute: 0, lastStudiedDay: '2026-12-20', sent: { NOTI_04: '2026-12-20' } });
  const r4 = N.evaluateSchedule(st4, { dayKey: '2026-12-24', hour: 20, minute: 0, bossName: 'Buggy' });
  assert.equal(r4.fire, false);

  // Nghỉ đúng 7 ngày (20 → 27) → bắn NOTI_05 và trả về nextPaused = true
  const st7 = baseState({ hour: 20, minute: 0, lastStudiedDay: '2026-12-20', sent: { NOTI_04: '2026-12-20' } });
  const r7 = N.evaluateSchedule(st7, { dayKey: '2026-12-27', hour: 20, minute: 0, bossName: 'Buggy' });
  assert.equal(r7.fire, true);
  assert.equal(r7.scenario, 'NOTI_05');
  assert.equal(r7.nextPaused, true);

  // Sau khi paused = true → không bắn gì nữa
  const stPaused = baseState({ paused: true, lastStudiedDay: '2026-12-20' });
  const rPaused = N.evaluateSchedule(stPaused, { dayKey: '2026-12-28', hour: 20, minute: 0, bossName: 'Buggy' });
  assert.equal(rPaused.fire, false);
  assert.equal(rPaused.reason, 'paused_after_7d');

  // Nghỉ 2 ngày (22 → 24) nhưng Worker vẫn giữ streak cũ = 5 → chuỗi đã đứt, KHÔNG được bắn nhầm NOTI_02 Cứu Streak
  const stBroken = baseState({ lastStudiedDay: '2026-12-22', streak: 5 });
  const rBroken = N.evaluateSchedule(stBroken, { dayKey: '2026-12-24', hour: 21, minute: 30, bossName: 'Buggy' });
  assert.equal(rBroken.fire, false);

  // User mới bật Noti nhưng chưa xong bài nào (lastStudiedDay = '', subscribedDay = '2026-12-17') → đủ 7 ngày vẫn tự ngưng (NOTI_05)
  const stNever = baseState({ lastStudiedDay: '', subscribedDay: '2026-12-17', streak: 0, hour: 20, minute: 0 });
  const rNever7 = N.evaluateSchedule(stNever, { dayKey: '2026-12-24', hour: 20, minute: 0, bossName: 'Buggy' });
  assert.equal(rNever7.fire, true);
  assert.equal(rNever7.scenario, 'NOTI_05');
  assert.equal(rNever7.nextPaused, true);
});

test('Cài đặt thông báo: tạm ẩn với User thường khi chưa gắn Worker; hiện đủ cho Admin và ẩn mục Boss khi Boss đang COMING_SOON', () => {
  const fs = require('fs');
  const path = require('path');
  const vm = require('vm');
  const U = require('../public/js/lib/util.js');
  const P = require('../public/js/lib/progress.js');
  const code = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'core', 'notify.js'), 'utf8');
  const adminUi = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'components', 'admin.js'), 'utf8');

  assert.ok(!adminUi.includes('renderPanel('), 'admin.js không được gọi hàm không tồn tại renderPanel()');
  assert.ok(!code.includes('N3Cloud.user'), 'core/notify.js phải dùng N3Cloud.state().user thay vì N3Cloud.user');

  function makeEnv(opts) {
    const b = P.empty();
    for (let i = 0; i < (opts.streak || 0); i++) {
      P.addDaily(b, 'pc', U.dayKey(Date.UTC(2026, 11, 24) - i * U.DAY), 'a', 10);
    }
    const win = {
      N3Notify: N,
      N3Store: { local: {}, bundle: b, dev: 'ios', adminMode: !!opts.adminMode, canPreview: () => !!(opts.adminMode || opts.tester), saveLocal: () => {}, subscribe: () => {} },
      N3Util: U,
      N3Progress: P,
      N3CrewPage: { isComingSoon: k => k === 'boss' && !!opts.bossSoon, activeCrewId: () => 'luffy' },
      NOTIFY_WORKER_CONFIG: opts.workerReady ? { workerUrl: 'https://push.example', vapidPublicKey: 'KEY' } : { workerUrl: '', vapidPublicKey: '' },
      document: { addEventListener: () => {}, getElementById: () => null },
      navigator: { userAgent: 'Chrome', platform: 'Win32' },
      Notification: { permission: 'default' }
    };
    win.window = win;
    vm.runInNewContext(code, win);
    return win.N3NotifyClient;
  }

  // 1) User thường khi Worker chưa cấu hình → tạm ẩn thẻ Nhắc học (trả chuỗi rỗng)
  const userNoWorker = makeEnv({ adminMode: false, workerReady: true, bossSoon: true });
  assert.equal(userNoWorker.sectionHTML(), '', 'Tính năng đang thử ở Admin: user thường không thấy, kể cả khi đã gắn Worker');

  // 2) User thường khi Worker đã sẵn sàng nhưng Boss đang COMING_SOON → hiện thẻ Nhắc học nhưng ẩn mục Đấu Boss
  const userWithWorker = makeEnv({ adminMode: false, tester: true, workerReady: true, bossSoon: true, streak: 6 });
  const userHtml = userWithWorker.sectionHTML();
  assert.ok(userHtml.includes('Nhắc học hằng ngày'));
  assert.ok(!userHtml.includes('bossRemind'), 'User thường không được thấy công tắc bossRemind khi Boss chưa public');
  assert.ok(!userHtml.includes('Đấu Boss'), 'User thường không được thấy chữ Đấu Boss khi Boss chưa public');

  // 3) currentSnapshot tính đúng streak thật từ U.streak(P.activeDays(b)) & suy lastStudiedDay từ bundle (học trên PC)
  const snap = userWithWorker.currentSnapshot();
  assert.ok(snap.streak >= 1, 'currentSnapshot phải tính đúng streak thật thay vì luôn 0');
  assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(snap.lastStudiedDay), 'currentSnapshot phải suy được lastStudiedDay từ tiến độ đã đồng bộ trên máy khác');

  // 4) Admin Sandbox kể cả khi chưa gắn Worker vẫn thấy đầy đủ mục Nhắc học + Đấu Boss để test
  const adminClient = makeEnv({ adminMode: true, workerReady: false, bossSoon: false });
  const adminHtml = adminClient.sectionHTML();
  assert.ok(adminHtml.includes('bossRemind'), 'Admin Sandbox phải vẫn thấy công tắc bossRemind để test');
  assert.ok(adminHtml.includes('Đấu Boss'), 'Admin Sandbox phải vẫn thấy mô tả Đấu Boss');
});

test('mỗi thông báo do 1 nhân vật khác nhau gửi: tên ở tiêu đề, mặt nhân vật ở icon, đổi theo ngày', () => {
  const seen = new Set();
  for (let d = 1; d <= 9; d++) {
    const dayKey = '2026-12-0' + d;
    const today = SCENARIOS.map(sc => N.pickCrew(sc, dayKey));
    assert.equal(new Set(today).size, SCENARIOS.length, 'trong 1 ngày không trùng nhân vật');
    seen.add(N.pickCrew('NOTI_01', dayKey));
  }
  assert.equal(seen.size, 9, '9 ngày đủ 9 nhân vật cho cùng 1 kịch bản');
  const m = N.buildNotification('NOTI_01', { crewId: 'zoro' });
  assert.ok(m.title.startsWith('Zoro'));
  assert.equal(m.icon, 'img/crew/zoro.webp');
  assert.ok(require('fs').existsSync(require('path').join(__dirname, '../public', m.icon)));
});

test('cả ngày chưa học và có Boss: đúng 3 thông báo, 3 nhân vật, không phụ thuộc nhân vật đang chọn', () => {
  const st = baseState({ crewId: 'luffy' }), got = [];
  for (let i = 0; i < 96; i++) {
    const r = N.evaluateSchedule(st, { dayKey: '2026-12-24', hour: i >> 2, minute: (i % 4) * 15, bossName: 'Buggy' });
    if (r.fire) { st.sent[r.scenario] = r.sentMark; got.push(r); }
  }
  assert.deepEqual(got.map(r => r.scenario), ['NOTI_03', 'NOTI_01', 'NOTI_02']);
  assert.equal(new Set(got.map(r => r.notification.icon)).size, 3);
});

test('nghỉ lâu rồi mới bật nhắc học: tính ngày nghỉ từ hôm bật, không bị tạm biệt ngay', () => {
  for (const last of ['2026-12-14', '2026-12-19']) {
    const r = N.evaluateSchedule(baseState({ lastStudiedDay: last, subscribedDay: '2026-12-24', streak: 0 }), { dayKey: '2026-12-24', hour: 20, minute: 0 });
    assert.equal(r.scenario, 'NOTI_01', last);
  }
});

test('Worker nhắc đúng Boss thật sự ra trận (Boss chưa đủ ảnh → Buggy)', async () => {
  const fs = require('fs'), path = require('path'), os = require('os'), { pathToFileURL } = require('url');
  const lib = n => pathToFileURL(path.join(__dirname, '../public/js/lib', n)).href;
  const src = fs.readFileSync(path.join(__dirname, '../worker/src/index.js'), 'utf8')
    .replace(/import \{ buildPushPayload \}.*/, 'const buildPushPayload = async m => ({ body: m.data });')
    .replace(/'\.\.\/\.\.\/public\/js\/lib\/([\w-]+\.js)'/g, (_, n) => JSON.stringify(lib(n)));
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'n3-worker-')), 'w.mjs');
  fs.writeFileSync(file, src);
  const worker = (await import(pathToFileURL(file).href)).default;
  const rec = { subscription: { endpoint: 'https://push.example/1' }, state: baseState({ tzOffsetMin: 420 }) };
  const env = { SUBS: { list: async () => ({ list_complete: true, keys: [{ name: 'sub:1' }] }), get: async () => JSON.stringify(rec), put: async () => {}, delete: async () => {} } };
  const old = global.fetch, sent = [];
  global.fetch = async (_, o) => { sent.push(JSON.parse(o.body)); return new Response(null, { status: 201 }); };
  try { await worker.scheduled({ scheduledTime: Date.UTC(2026, 11, 24, 12, 30) }, env); } finally { global.fetch = old; }
  assert.equal(sent.length, 1);
  assert.equal(sent[0].scenario, 'NOTI_03');
  assert.ok(sent[0].body.includes('Buggy') && !sent[0].body.includes('Caesar'), sent[0].body);
});

test('docs/kich-ban-thong-bao.xlsx khớp lời thoại trong code', () => {
  const X = require('xlsx'), path = require('path');
  const wb = X.readFile(path.join(__dirname, '../docs/kich-ban-thong-bao.xlsx'));
  const rows = X.utils.sheet_to_json(wb.Sheets.Thoai_9_Nhan_Vat, { header: 1 });
  for (const r of rows.slice(1)) SCENARIOS.forEach((sc, i) => assert.equal(r[3 + i], N.CREW_LINES[r[1]][sc], r[1] + '/' + sc));
});
