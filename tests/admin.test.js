'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const U = require('../public/js/lib/util.js');
const P = require('../public/js/lib/progress.js');
const E = require('../public/js/lib/economy.js');
const C = require('../public/js/lib/crew.js');
const Admin = require('../public/js/lib/admin.js');

const DEV = 'admin-test';
const NOW = new Date('2026-12-18T12:00:00+07:00');

function mockDb() {
  const vocab = new Map();
  const questions = new Map();
  const sets = new Map();
  const mondai = {};
  for (let m = 1; m <= 5; m++) {
    const mSets = [];
    for (let s = 1; s <= 2; s++) {
      const sid = `m${m}-de0${s}`;
      const qs = [];
      for (let i = 1; i <= 5; i++) {
        const vid = `v-m${m}-${s}-${i}`;
        const qid = `${sid}-q${i}`;
        vocab.set(vid, { id: vid, word: `漢字${m}${i}`, reading: 'かんじ', meaning: `Nghĩa ${m}-${i}`, mondai: m });
        const q = { id: qid, mondai: m, vocab: vid, prompt: `Câu ${qid}`, choices: ['A', 'B', 'C', 'D'], answer: 1 };
        questions.set(qid, q);
        qs.push(q);
      }
      const setObj = { id: sid, mondai: m, title: `Đề 0${s}`, questions: qs };
      sets.set(sid, setObj);
      mSets.push(setObj);
    }
    mondai[m] = { sets: mSets, predict: [], info: { vi: `Mondai ${m}`, ja: '' } };
  }
  return {
    vocab,
    questions,
    sets,
    mondai,
    allSetIds: m => mondai[m].sets.map(s => s.id),
    questionsOf: m => mondai[m].sets.flatMap(s => s.questions)
  };
}

test('verifyPasscode chấp nhận mật khẩu Super Saiyan, không phân biệt hoa thường/khoảng trắng và không lưu chữ trần', () => {
  assert.equal(Admin.verifyPasscode('minhdeptrai'), true);
  assert.equal(Admin.verifyPasscode('  MinhDepTrai  '), true);
  assert.equal(Admin.verifyPasscode('admin-n3'), false);
  assert.equal(Admin.verifyPasscode('sai-mat-khau'), false);
  assert.equal(Admin.verifyPasscode(''), false);

  const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'lib', 'admin.js'), 'utf8');
  assert.ok(!src.toLowerCase().includes('minhdeptrai'), 'admin.js không được chứa mật khẩu dạng chữ trần');
});

test('isLocalHost chỉ trả true cho localhost / 127.0.0.1 / ::1', () => {
  assert.equal(Admin.isLocalHost('localhost'), true);
  assert.equal(Admin.isLocalHost('127.0.0.1'), true);
  assert.equal(Admin.isLocalHost('[::1]'), true);
  assert.equal(Admin.isLocalHost('jlpt-n3-mondai.web.app'), false);
  assert.equal(Admin.isLocalHost('example.com'), false);
});

test('expForTotalLevel khớp chính xác với N3Economy.levelInfo', () => {
  for (const lv of [1, 2, 3, 5, 10, 20, 25]) {
    const exp = Admin.expForTotalLevel(lv);
    assert.equal(E.levelInfo(exp).level, lv, `EXP=${exp} phải ra đúng Lv.${lv}`);
    if (lv > 1) assert.equal(E.levelInfo(exp - 1).level, lv - 1);
  }
});

test('setExactLevel, setExactBerry, setExactStreak chỉnh chính xác cả tăng lẫn giảm', () => {
  const b = P.empty();
  Admin.setExactLevel(b, DEV, 10, NOW);
  assert.equal(E.levelInfo(P.totals(b).exp).level, 10);

  Admin.setExactLevel(b, DEV, 3, NOW);
  assert.equal(E.levelInfo(P.totals(b).exp).level, 3);

  Admin.setExactBerry(b, DEV, 25000, NOW);
  assert.equal(P.totals(b).berry, 25000);
  Admin.setExactBerry(b, DEV, 1200, NOW);
  assert.equal(P.totals(b).berry, 1200);

  Admin.setExactStreak(b, DEV, 14, NOW);
  assert.equal(U.streak(P.activeDays(b), NOW), 14);
  Admin.setExactStreak(b, DEV, 35, NOW);
  assert.equal(U.streak(P.activeDays(b), NOW), 35);
  Admin.setExactStreak(b, DEV, 0, NOW);
  assert.equal(U.streak(P.activeDays(b), NOW), 0);
});

test('prepareEvolution chuẩn bị đủ 100% điều kiện để tiến hóa Stage 2 ngay cho nhân vật bất kỳ', () => {
  const b = P.empty();
  Admin.prepareEvolution(b, DEV, 'zoro', NOW);
  assert.equal(b.game.crew.stages.zoro, 1);
  assert.ok(b.game.crew.unlocked.includes('zoro'));
  const check = C.canEvolve(b, 'zoro', P.totals(b).berry);
  assert.equal(check.ok, true, 'zoro phải đủ mọi điều kiện tiến hóa Stage 2');
});

test('setTreeStage đặt chính xác giống cây và giai đoạn 1..7', () => {
  const b = P.empty();
  Admin.setTreeStage(b, DEV, 'maple', 7, NOW);
  assert.equal(b.game.treeType[0], 'maple');
  assert.ok(b.game.unlocks.includes('maple'));
  const tot = P.totals(b);
  assert.equal(E.treeStage(tot.treeRaw, 'maple'), 7);

  Admin.setTreeStage(b, DEV, 'orange', 4, NOW);
  assert.equal(b.game.treeType[0], 'orange');
  assert.equal(E.treeStage(P.totals(b).treeRaw, 'orange'), 4);
});

test('buildPreset tạo đủ 4 kịch bản: rookie (Lv.1), mid (Lv.4), ready (Lv.10 mặc định), king (Max)', () => {
  const db = mockDb();

  const rookie = Admin.buildPreset('rookie', DEV, db, NOW);
  assert.equal(E.levelInfo(P.totals(rookie).exp).level, 1);
  assert.equal(C.featureGates(rookie).crew.unlocked, false);

  const mid = Admin.buildPreset('mid', DEV, db, NOW);
  assert.equal(E.levelInfo(P.totals(mid).exp).level, 4);
  assert.equal(C.featureGates(mid).crew.unlocked, true);
  assert.equal(C.featureGates(mid).rank.unlocked, true);
  assert.equal(C.featureGates(mid).boss.unlocked, false);

  const ready = Admin.buildPreset('ready', DEV, db, NOW);
  assert.equal(E.levelInfo(P.totals(ready).exp).level, 10);
  assert.ok(P.totals(ready).berry >= 20000);
  assert.equal(C.featureGates(ready).boss.unlocked, true);
  assert.ok(Object.keys(ready.daily).length >= 14, 'ready phải có ít nhất 14 ngày biểu đồ Nhật ký');
  assert.ok(Object.keys(ready.srs).length >= 10, 'ready phải có thẻ Flashcard đến hạn');
  assert.ok(Object.keys(ready.albums).length >= 1, 'ready phải có Album mẫu');
  assert.ok(Object.keys(ready.q).length >= 6, 'ready phải có câu sai & đánh dấu');

  const king = Admin.buildPreset('king', DEV, db, NOW);
  assert.equal(E.levelInfo(P.totals(king).exp).level, 25);
  assert.ok(P.totals(king).berry >= 99999);
  assert.ok(U.streak(P.activeDays(king), NOW) >= 35);
  assert.equal(king.game.crew.unlocked.length, 9);
  assert.equal(king.game.crew.npcs.length, 6);
  assert.equal(E.hasFourSeasons(king.game.trees), true);
});

test('buildMockLeaderboard sinh đủ dữ liệu 3 Tab BXH (boss, expWeeks, profiles)', () => {
  const lb = Admin.buildMockLeaderboard(NOW);
  const bossDays = Object.keys(lb.boss);
  const expWeeks = Object.keys(lb.expWeeks);
  assert.equal(bossDays.length, 1);
  assert.equal(expWeeks.length, 1);
  assert.ok(lb.boss[bossDays[0]].length >= 5);
  assert.ok(lb.expWeeks[expWeeks[0]].length >= 5);
  assert.ok(lb.profiles.length >= 5);
});

test('Thanh Admin Mini-Hack ở màn Làm bài (quiz) có hàng Test Booster đủ 5 NPC dùng được & nút Reset', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const adminSrc = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'components', 'admin.js'), 'utf8');
  const appSrc = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'core', 'app.js'), 'utf8');

  assert.match(adminSrc, /admin-quiz-booster-test/, 'admin.js phải có action admin-quiz-booster-test');
  assert.match(adminSrc, /admin-quiz-booster-reset/, 'admin.js phải có action admin-quiz-booster-reset');
  assert.match(appSrc, /testQuizBooster\s*[:(]/, 'app.js phải xuất helper testQuizBooster');
  assert.match(appSrc, /resetQuizBooster\s*[:(]/, 'app.js phải xuất helper resetQuizBooster');
});
