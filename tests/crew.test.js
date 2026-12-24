'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../public/js/lib/progress.js');
const C = require('../public/js/lib/crew.js');

test('CREW_ROSTER có đủ 9 Mũ Rơm (không có Jinbei) chia 3 bậc giá đúng tổng 5.650 Berry', () => {
  assert.equal(C.CREW_ROSTER.length, 9);
  assert.equal(C.crewById('jinbei'), null);
  assert.equal(C.crewById('luffy').cost, 0);
  const unlockSum = C.CREW_ROSTER.filter(x => x.id !== 'luffy').reduce((s, x) => s + x.cost, 0);
  assert.equal(unlockSum, 5650);
});

test('NPC_ROSTER có đủ 6 NPC (gồm Jinbei), đồng giá 1.400 Berry sau lượt chọn miễn phí', () => {
  assert.equal(C.NPC_ROSTER.length, 6);
  const ids = C.NPC_ROSTER.map(x => x.id).sort();
  assert.deepEqual(ids, ['ace', 'boa', 'jinbei', 'law', 'shanks', 'shirahoshi']);
  for (const n of C.NPC_ROSTER) assert.equal(n.cost, 1400);
});

test('Hệ thống 2 Stage: Stage 1 (+0%) → Stage 2 (+10%), yêu cầu 60 câu + 6 Item + 500 Berry', () => {
  assert.equal(C.MAX_STAGE, 2);
  assert.equal(C.stageMultiplier(1), 1);
  assert.equal(C.stageMultiplier(2), 1.1);
  assert.equal(C.stageMultiplier(3), 1.1, 'vượt quá 2 vẫn kẹp ở Stage 2');
  assert.deepEqual(C.EVOLVE_REQ, { questions: 60, items: 6, berry: 500, bonusPct: 10 });

  // Kiểm tra đường dẫn ảnh Stage 1 / Stage 2 / Skill / Item / Banner Wano skin
  assert.equal(C.crewImage('luffy', 1), 'img/crew/luffy.webp');
  assert.equal(C.crewImage('luffy', 2), 'img/crew-s2/luffy.webp');
  assert.equal(C.crewImage('luffy', 2, 'wano_luffy'), 'img/skins/wano/luffy.webp');
  assert.equal(C.skillImage, undefined, 'đã bỏ banner tuyệt chiêu khi làm bài (24/12/2026)');
  assert.equal(C.itemImage('nami'), 'img/items/nami.webp');
});

test('canEvolve kiểm tra đủ 3 điều kiện: câu đã làm, Item Level Up và Berry', () => {
  const b = P.empty();
  // Chưa đủ gì
  let chk = C.canEvolve(b, 'luffy', 0);
  assert.equal(chk.ok, false);
  assert.equal(chk.needQuestions, 60);
  assert.equal(chk.needItems, 6);
  assert.equal(chk.needBerry, 500);

  // Đủ câu + đủ Item nhưng thiếu Berry
  P.addCrewUsedQ(b, 'd1', 'luffy', 60);
  P.addCrewItem(b, 'd1', 'luffy', 6);
  chk = C.canEvolve(b, 'luffy', 300);
  assert.equal(chk.ok, false);
  assert.equal(chk.hasQuestions, true);
  assert.equal(chk.hasItems, true);
  assert.equal(chk.hasBerry, false);

  // Đủ cả 3
  chk = C.canEvolve(b, 'luffy', 500);
  assert.equal(chk.ok, true);

  // Đã Stage 2 → không tiến hóa nữa
  b.game.crew.stages.luffy = 2;
  chk = C.canEvolve(b, 'luffy', 999);
  assert.equal(chk.ok, false);
  assert.equal(chk.maxed, true);
});

test('Nội tại 9 Mũ Rơm theo 2 Stage, mỗi người 1 tính năng (cân bằng lần 2)', () => {
  const F = { luffy: 'path', zoro: 'practice', brook: 'mock', robin: 'kanji', usopp: 'review', nami: 'flash', franky: 'boss', chopper: 'water', sanji: 'pomo' };
  const D = { luffy: 'exp', zoro: 'exp', brook: 'exp', robin: 'exp', usopp: 'berry', nami: 'berry', franky: 'berry', chopper: 'tree', sanji: 'tree' };
  for (const c of C.CREW_ROSTER) {
    assert.equal(c.when, F[c.id], c.id + ' gắn sai tính năng');
    assert.equal(c.domain, D[c.id], c.id + ' sai loại thưởng');
    assert.ok(!c.flat, c.id + ' không còn cộng phẳng');
  }
  assert.equal(C.applyPassive('luffy', 1, 'exp', 100, { feature: 'path' }), 110);
  assert.equal(C.applyPassive('luffy', 2, 'exp', 100, { feature: 'path' }), 118);
  assert.equal(C.applyPassive('nami', 1, 'berry', 100, { feature: 'flash' }), 110);
  assert.equal(C.applyPassive('nami', 2, 'berry', 100, { feature: 'flash' }), 118);
  assert.equal(C.applyPassive('sanji', 1, 'tree', 100, { feature: 'pomo' }), 115);
  assert.equal(C.applyPassive('sanji', 2, 'tree', 100, { feature: 'pomo' }), 130);
  // Khác lĩnh vực / không có ngữ cảnh → giữ nguyên
  assert.equal(C.applyPassive('luffy', 2, 'tree', 100, { feature: 'path' }), 100);
  assert.equal(C.applyPassive('luffy', 2, 'exp', 100), 100);
  assert.equal(C.passiveLabel(C.crewById('luffy'), 2), '+18%');
});

test('Cổng mở khóa bậc thang featureGates: Lv.2 Nhân vật → Lv.3 BXH → Lv.5 & ≥3 đề/chặng Boss', () => {
  const b0 = P.empty();
  let g = C.featureGates(b0);
  assert.equal(g.crew.unlocked, false);
  assert.equal(g.rank.unlocked, false);
  assert.equal(g.boss.unlocked, false);

  // Hoàn thành 1 đề (dù vẫn Lv.1) → mở Băng Hải Tặc
  const b1 = P.empty();
  b1.sets['m1-01'] = { best: 80, runs: [{ id: 'r1', t: 1, score: 8, total: 10, ms: 5000 }] };
  g = C.featureGates(b1);
  assert.equal(g.crew.unlocked, true);
  assert.equal(g.rank.unlocked, false);
  assert.equal(g.boss.unlocked, false);

  // Lên Lv.3 (260 EXP) → mở BXH, chưa mở Boss
  const b3 = P.empty();
  P.addDaily(b3, 'd1', '2026-12-18', 'exp', 260);
  g = C.featureGates(b3);
  assert.equal(g.crew.unlocked, true);
  assert.equal(g.rank.unlocked, true);
  assert.equal(g.boss.unlocked, false);

  // Lên Lv.5 (760 EXP) + 3 chặng lộ trình → mở cả Đấu Boss
  const b5 = P.empty();
  P.addDaily(b5, 'd1', '2026-12-18', 'exp', 760);
  b5.path['m1-1'] = { best: 90, done: 10, runs: 1 };
  b5.path['m1-2'] = { best: 90, done: 20, runs: 1 };
  b5.path['m1-3'] = { best: 90, done: 30, runs: 1 };
  g = C.featureGates(b5);
  assert.equal(g.crew.unlocked, true);
  assert.equal(g.rank.unlocked, true);
  assert.equal(g.boss.unlocked, true);
});

test('Progress schema 4: migrate từ schema 3 giữ nguyên dữ liệu + CRDT merge game.crew đối xứng & idempotent', () => {
  assert.equal(P.SCHEMA, 4);
  const old3 = P.empty();
  old3.schema = 3;
  delete old3.game.crew;
  delete old3.game.firstClear;
  P.addDaily(old3, 'd1', '2026-12-17', 'berry', 500);
  const up = P.normalize(old3);
  assert.equal(up.schema, 4);
  assert.equal(up.game.crew.active[0], 'luffy');
  assert.equal(up.game.crew.npcClaimed, false);
  assert.equal(P.totals(up).berry, 500);

  // Merge 2 thiết bị: máy A mở Zoro + rơi 4 Item Luffy, máy B chọn NPC Law + rơi 3 Item Luffy + nâng Stage 2
  const a = P.empty(), b = P.empty();
  a.game.crew.unlocked.push('zoro');
  a.game.crew.active = ['zoro', 100];
  P.addCrewItem(a, 'devA', 'luffy', 4);
  P.addCrewUsedQ(a, 'devA', 'luffy', 35);

  b.game.crew.npcClaimed = true;
  b.game.crew.npcs.push('law');
  b.game.crew.npc = ['law', 200];
  b.game.crew.stages.luffy = 2;
  b.game.crew.skins.push('wano_luffy');
  P.addCrewItem(b, 'devB', 'luffy', 3);
  P.addCrewUsedQ(b, 'devB', 'luffy', 30);

  const ab = P.merge(a, b);
  const ba = P.merge(b, a);
  assert.deepEqual(ab, ba, 'merge phải đối xứng');
  assert.deepEqual(P.merge(ab, ab), ab, 'merge phải idempotent');
  assert.deepEqual(ab.game.crew.unlocked, ['luffy', 'zoro']);
  assert.deepEqual(ab.game.crew.npcs, ['law']);
  assert.equal(ab.game.crew.npcClaimed, true);
  assert.equal(ab.game.crew.npc[0], 'law');
  assert.equal(ab.game.crew.stages.luffy, 2);
  assert.deepEqual(ab.game.crew.skins, ['wano_luffy']);
  assert.equal(P.crewItemsLeft(ab, 'luffy'), 7);
  assert.equal(P.crewUsedQ(ab, 'luffy'), 65);
});

test('Boa Hancock chỉ dùng trong Đấu Boss; 5 NPC còn lại dùng cả làm bài lẫn Đấu Boss', () => {
  assert.equal(C.npcWorksIn('boa', 'quiz'), false);
  assert.equal(C.npcWorksIn('boa', 'boss'), true);
  for (const id of ['law', 'ace', 'shirahoshi', 'shanks', 'jinbei']) {
    assert.equal(C.npcWorksIn(id, 'quiz'), true, id + ' quiz');
    assert.equal(C.npcWorksIn(id, 'boss'), true, id + ' boss');
  }
  assert.equal(C.npcWorksIn('khong-co', 'quiz'), false);
});

test('npcScopeText: chữ phạm vi dùng chung cho mọi màn', () => {
  assert.equal(C.npcScopeText('boa', true), 'Chỉ dùng trong Đấu Boss (sắp ra mắt)');
  assert.equal(C.npcScopeText('boa', false), 'Chỉ dùng trong Đấu Boss');
  assert.equal(C.npcScopeText('law', true), 'Luyện đề & Lộ trình (tắt ở Thi thử Wano)');
  assert.equal(C.npcScopeText('law', false), 'Luyện đề, Lộ trình & Đấu Boss (tắt ở Thi thử Wano)');
});

test('Nội tại chỉ có tác dụng ở đúng tính năng của nhân vật', () => {
  assert.equal(C.applyPassive('zoro', 2, 'exp', 20, { feature: 'practice' }), 24);
  assert.equal(C.applyPassive('zoro', 2, 'exp', 20, { feature: 'path' }), 20);
  assert.equal(C.applyPassive('brook', 1, 'exp', 20, { feature: 'mock' }), 22);
  assert.equal(C.applyPassive('brook', 1, 'exp', 20, { feature: 'review' }), 20);
  assert.equal(C.applyPassive('robin', 2, 'exp', 10, { feature: 'kanji' }), 12);
  assert.equal(C.applyPassive('usopp', 2, 'berry', 15, { feature: 'review' }), 18);
  assert.equal(C.applyPassive('franky', 1, 'berry', 50, { feature: 'boss' }), 55);
  assert.equal(C.applyPassive('chopper', 1, 'tree', 35, { feature: 'water' }), 40);
  // Làm tròn tối thiểu +1 khi có thưởng gốc
  assert.equal(C.applyPassive('nami', 1, 'berry', 5, { feature: 'flash' }), 6);
  assert.equal(C.applyPassive('nami', 2, 'berry', 5, { feature: 'flash' }), 6);
  assert.equal(C.applyPassive('nami', 2, 'berry', 0, { feature: 'flash' }), 0);
});

test('featureOf: loại phiên làm bài → tính năng', () => {
  assert.equal(C.featureOf({ kind: 'path' }), 'path');
  assert.equal(C.featureOf({ kind: 'set' }), 'practice');
  assert.equal(C.featureOf({ kind: 'random' }), 'practice');
  assert.equal(C.featureOf({ kind: 'mock' }), 'mock');
  assert.equal(C.featureOf({ kind: 'review' }), 'review');
  assert.equal(C.featureOf({ kind: 'retry' }), 'review');
});

test('comboMilestone: +1 / +2 / +3 khi chuỗi chạm đúng 5 / 10 / 15', () => {
  const got = [];
  for (let run = 0; run <= 20; run++) got.push(C.comboMilestone(run));
  assert.deepEqual(got, [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 2, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0]);
});

test('calcSessionExp: mỗi bài cố định 20 EXP + mốc Combo + Ace + nội tại đúng tính năng', () => {
  const ex = o => C.calcSessionExp(Object.assign({ answered: 20, comboBonus: 0, aceBonus: 0, crewId: 'usopp', stage: 1, feature: 'path' }, o));
  assert.equal(C.SESSION_EXP, 20);
  assert.equal(ex({}).total, 20);
  assert.equal(ex({ comboBonus: 1 }).total, 21, 'đúng 5 câu liên tiếp → 21');
  assert.equal(ex({ comboBonus: 6 }).total, 26, 'đúng hết 20 câu → 26');
  assert.equal(ex({ aceBonus: 4 }).total, 24);
  assert.equal(ex({ answered: 0, comboBonus: 1 }).total, 0, 'chưa trả lời câu nào → 0');
  const z = ex({ crewId: 'zoro', stage: 2, feature: 'practice', comboBonus: 6 });
  assert.deepEqual(z, { base: 20, combo: 6, ace: 0, passive: 5, total: 31 });
  assert.equal(ex({ crewId: 'zoro', stage: 2, feature: 'path' }).passive, 0);
  assert.equal(ex({ crewId: 'luffy', stage: 1, feature: 'path' }).total, 22);
  // Làm lại không còn giảm: hàm không nhận số lần làm
  assert.equal(ex({ k: 9 }).total, 20);
  // Nộp non (chưa trả lời đủ số câu của bài) → 0 EXP + gắn cờ incomplete
  const early = ex({ answered: 5, total: 35, comboBonus: 1, aceBonus: 2, crewId: 'brook', stage: 2, feature: 'mock' });
  assert.equal(early.total, 0);
  assert.equal(early.incomplete, true);
  // Làm đủ số câu của bài → cộng EXP bình thường
  assert.equal(ex({ answered: 10, total: 10 }).total, 20);
});

