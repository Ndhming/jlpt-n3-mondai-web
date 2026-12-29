'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Boss = require('../public/js/lib/boss.js');

const makeUTC7 = (y, m, d, hh, mm) => new Date(Date.UTC(y, m - 1, d, hh - 7, mm, 0));

test('BOSS_ROSTER: đủ 7 Boss xoay tua cố định T2→CN (lịch gốc; ra trận thật xem npc-sync.test.js)', () => {
  assert.equal(Boss.BOSS_ROSTER.length, 7);
  // 2026-12-14 là Thứ 2 → 2026-12-20 là Chủ Nhật
  const days = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'];
  const ids = days.map(d => Boss.scheduledBossForDay(d).id);
  assert.deepEqual(ids, ['buggy', 'crocodile', 'enel', 'caesar', 'doflamingo', 'bigmom', 'kaido']);
  assert.equal(Boss.scheduledBossForDay('2026-12-14').hp, 10500);
  assert.equal(Boss.scheduledBossForDay('2026-12-19').hp, 12000);
  assert.equal(Boss.scheduledBossForDay('2026-12-20').hp, 13500);
  assert.equal(Boss.scheduledBossForDay('2026-12-20').tier, 'yonko');
  for (const b of Boss.BOSS_ROSTER) {
    assert.ok(b.sprites && b.sprites.idle && b.sprites.hurt && b.sprites.ko);
  }
});

test('isWindowOpen & windowStatus: đúng 2 khung giờ vàng 12:00–13:30 và 19:30–22:00 UTC+7', () => {
  assert.equal(Boss.isWindowOpen(makeUTC7(2026, 12, 17, 11, 59)), false);
  assert.equal(Boss.isWindowOpen(makeUTC7(2026, 12, 17, 12, 0)), true);
  assert.equal(Boss.isWindowOpen(makeUTC7(2026, 12, 17, 13, 29)), true);
  assert.equal(Boss.isWindowOpen(makeUTC7(2026, 12, 17, 13, 30)), false);
  assert.equal(Boss.isWindowOpen(makeUTC7(2026, 12, 17, 19, 29)), false);
  assert.equal(Boss.isWindowOpen(makeUTC7(2026, 12, 17, 19, 30)), true);
  assert.equal(Boss.isWindowOpen(makeUTC7(2026, 12, 17, 21, 59)), true);
  assert.equal(Boss.isWindowOpen(makeUTC7(2026, 12, 17, 22, 0)), false);

  const openInfo = Boss.windowStatus(makeUTC7(2026, 12, 17, 12, 30));
  assert.equal(openInfo.open, true);
  assert.equal(openInfo.remainingMs, 60 * 60 * 1000);

  const closedInfo = Boss.windowStatus(makeUTC7(2026, 12, 17, 18, 30));
  assert.equal(closedInfo.open, false);
  assert.equal(closedInfo.nextInMs, 60 * 60 * 1000);
});

test('canEnterBoss & shouldShowBossPopup: chỉ bung pop-up trong giờ vàng khi đủ điều kiện và chưa đánh', () => {
  assert.equal(Boss.canEnterBoss({ level: 4, completedSets: 5, playedToday: false }).ok, false);
  assert.equal(Boss.canEnterBoss({ level: 5, completedSets: 2, playedToday: false }).ok, false);
  assert.equal(Boss.canEnterBoss({ level: 5, completedSets: 3, playedToday: true }).ok, false);
  assert.equal(Boss.canEnterBoss({ level: 5, completedSets: 3, playedToday: false }).ok, true);

  const inWin = makeUTC7(2026, 12, 17, 20, 0);
  const outWin = makeUTC7(2026, 12, 17, 15, 0);
  assert.equal(Boss.shouldShowBossPopup({ date: inWin, level: 5, completedSets: 3, playedToday: false, inQuiz: false, dismissed: false }), true);
  assert.equal(Boss.shouldShowBossPopup({ date: outWin, level: 5, completedSets: 3, playedToday: false, inQuiz: false, dismissed: false }), false);
  assert.equal(Boss.shouldShowBossPopup({ date: inWin, level: 5, completedSets: 3, playedToday: true, inQuiz: false, dismissed: false }), false);
  assert.equal(Boss.shouldShowBossPopup({ date: inWin, level: 5, completedSets: 3, playedToday: false, inQuiz: true, dismissed: false }), false);
  assert.equal(Boss.shouldShowBossPopup({ date: inWin, level: 5, completedSets: 3, playedToday: false, inQuiz: false, dismissed: true }), false);
});

test('buildBossDeck: chọn đủ 15 câu không trùng, ưu tiên câu từng sai và lâu chưa gặp', () => {
  const qs = [];
  for (let i = 1; i <= 30; i++) qs.push({ id: `m1-de01-q${i}`, mondai: 1, prompt: `Q${i}`, choices: ['a', 'b', 'c', 'd'], answer: 1 });
  const db = { mondai: { 1: { sets: [{ id: 'm1-de01', questions: qs }] } } };
  const bundle = { q: {} };
  // 8 câu sai (q1..q8), 12 câu đúng lâu chưa gặp (q9..q20)
  for (let i = 1; i <= 8; i++) bundle.q[`m1-de01-q${i}`] = { n: { d: 2 }, c: { d: 0 }, last: 1000 + i, ok: false };
  for (let i = 9; i <= 20; i++) bundle.q[`m1-de01-q${i}`] = { n: { d: 1 }, c: { d: 1 }, last: 500 + i, ok: true };

  const deck = Boss.buildBossDeck(db, bundle, 15, () => 0.5);
  assert.equal(deck.length, 15);
  assert.equal(new Set(deck.map(q => q.id)).size, 15);
  const wrongCount = deck.filter(q => Number(q.id.split('q')[1]) <= 8).length;
  assert.ok(wrongCount >= 6, 'ít nhất 40% (6 câu) là câu từng sai');
});

test('calcDamage: nhanh > chậm, Stage 2 chênh +10%, Tuyệt chiêu Nộ nổ đúng Combo x3..x15 (+35%)', () => {
  const fast = Boss.calcDamage({ correct: true, elapsedSec: 1, combo: 1, stage: 1, doubleActive: false });
  const slow = Boss.calcDamage({ correct: true, elapsedSec: 14, combo: 1, stage: 1, doubleActive: false });
  assert.ok(fast.damage > slow.damage);
  assert.equal(fast.critSpeed, true);
  assert.equal(fast.skillBurst, false);

  const s1 = Boss.calcDamage({ correct: true, elapsedSec: 5, combo: 2, stage: 1 }).damage;
  const s2 = Boss.calcDamage({ correct: true, elapsedSec: 5, combo: 2, stage: 2 }).damage;
  assert.ok(Math.abs(s2 / s1 - 1.1) < 0.01);

  const c2 = Boss.calcDamage({ correct: true, elapsedSec: 5, combo: 2, stage: 1 });
  const c3 = Boss.calcDamage({ correct: true, elapsedSec: 5, combo: 3, stage: 1 });
  const c6 = Boss.calcDamage({ correct: true, elapsedSec: 5, combo: 6, stage: 1 });
  assert.equal(c2.skillBurst, false);
  assert.equal(c3.skillBurst, true);
  assert.equal(c6.skillBurst, true);

  const normal = Boss.calcDamage({ correct: true, elapsedSec: 5, combo: 3, stage: 1, doubleActive: false }).damage;
  const doubled = Boss.calcDamage({ correct: true, elapsedSec: 5, combo: 3, stage: 1, doubleActive: true }).damage;
  assert.equal(doubled, normal * 2);
});

test('applySafeSkip (Jinbei): 0 Damage, giữ nguyên Tim & Combo, tiêu 1/2 lượt Booster', () => {
  const st = { hearts: 3, combo: 5, index: 4, boosterLeft: 2, totalDamage: 4200 };
  const next = Boss.applySafeSkip(st);
  assert.equal(next.ok, true);
  assert.equal(next.state.hearts, 3);
  assert.equal(next.state.combo, 5);
  assert.equal(next.state.index, 5);
  assert.equal(next.state.boosterLeft, 1);
  assert.equal(next.state.totalDamage, 4200);
  const fail = Boss.applySafeSkip(Object.assign({}, st, { boosterLeft: 0 }));
  assert.equal(fail.ok, false);
});

test('ragePercent & NPC_BOOSTERS cameo metadata: thanh Nộ chu kỳ 3 combo & đủ 6 NPC cameo', () => {
  assert.equal(Boss.ragePercent(0), 0);
  assert.equal(Boss.ragePercent(1), 33);
  assert.equal(Boss.ragePercent(2), 67);
  assert.equal(Boss.ragePercent(3), 100);
  assert.equal(Boss.ragePercent(4), 33);
  assert.equal(Boss.ragePercent(6), 100);
  assert.equal(Boss.NPC_BOOSTERS.length, 6);
  for (const n of Boss.NPC_BOOSTERS) {
    assert.ok(n.sprite && n.accent && n.callout, `NPC ${n.id} đủ sprite/accent/callout`);
  }
});

test('calcBossRewards: First-Kill rơi chắc chắn 1 Item, T2-T6/T7/CN đúng tỉ lệ và Berry', () => {
  const fk = Boss.calcBossRewards({ defeated: true, isFirstKill: true, dayType: 'normal', rng: () => 0.99 });
  assert.equal(fk.berry, 50);
  assert.equal(fk.items, 1);
  assert.equal(fk.firstKillDrop, true);

  const sat = Boss.calcBossRewards({ defeated: true, isFirstKill: false, dayType: 'saturday', rng: () => 0.49 });
  assert.equal(sat.berry, 65);
  assert.equal(sat.items, 1);

  const sunMiss = Boss.calcBossRewards({ defeated: true, isFirstKill: false, dayType: 'sunday', rng: () => 0.75 });
  assert.equal(sunMiss.berry, 85);
  assert.equal(sunMiss.items, 0);

  const lose = Boss.calcBossRewards({ defeated: false, isFirstKill: false, dayType: 'normal', rng: () => 0.01 });
  assert.equal(lose.berry, 15);
  assert.equal(lose.items, 0);
});

test('ARENA_BACKGROUNDS & pickRandomArena: chọn ngẫu nhiên giữa các sân đấu và file WebP tồn tại thật', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const PUB = path.join(__dirname, '..', 'public');
  assert.ok(Array.isArray(Boss.ARENA_BACKGROUNDS) && Boss.ARENA_BACKGROUNDS.length >= 2);
  assert.equal(Boss.pickRandomArena(() => 0.0), Boss.ARENA_BACKGROUNDS[0]);
  assert.equal(Boss.pickRandomArena(() => 0.99), Boss.ARENA_BACKGROUNDS[Boss.ARENA_BACKGROUNDS.length - 1]);
  for (const a of Boss.ARENA_BACKGROUNDS) {
    assert.ok(fs.existsSync(path.join(PUB, a)), `Thiếu file nền sân đấu: ${a}`);
  }
});

test('6 NPC Boosters có đủ 18 frame Cameo (enter/cast/exit) & 6 icon Booster WebP tồn tại thật', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const PUB = path.join(__dirname, '..', 'public');
  assert.equal(Boss.NPC_BOOSTERS.length, 6);
  for (const n of Boss.NPC_BOOSTERS) {
    assert.ok(n.boosterIcon && fs.existsSync(path.join(PUB, n.boosterIcon)), `Thiếu boosterIcon của ${n.id}`);
    assert.ok(n.cameoFrames && n.cameoFrames.enter && n.cameoFrames.cast && n.cameoFrames.exit, `Thiếu cameoFrames của ${n.id}`);
    for (const pose of ['enter', 'cast', 'exit']) {
      assert.ok(fs.existsSync(path.join(PUB, n.cameoFrames[pose])), `Thiếu file ${n.cameoFrames[pose]}`);
    }
  }
});

test('heroFrames (Luffy S1 8f), Buggy 9f & heroHurtFrame (còn tim -> hurt1, hết 3 tim -> hurt2)', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const PUB = path.join(__dirname, '..', 'public');
  const lf = Boss.heroFrames('luffy', 1);
  assert.ok(lf && lf.idle && lf.atk1 && lf.atk2 && lf.atk3 && lf.hurt1 && lf.hurt2 && lf.recover && lf.win);
  for (const k of Object.keys(lf)) {
    assert.ok(fs.existsSync(path.join(PUB, lf[k])), `Thiếu sprite Luffy: ${lf[k]}`);
  }
  assert.deepEqual(Boss.heroFrames('zoro', 1), lf);
  assert.equal(Boss.hasOwnHeroFrames('luffy'), true);
  assert.equal(Boss.hasOwnHeroFrames('zoro'), false);

  const buggy = Boss.BOSS_ROSTER[0];
  assert.ok(buggy.frames && buggy.frames.idle && buggy.frames.atk1 && buggy.frames.atk2 && buggy.frames.atk3 && buggy.frames.hurt1 && buggy.frames.hurt2 && buggy.frames.recover && buggy.frames.rage && buggy.frames.ko);
  for (const k of Object.keys(buggy.frames)) {
    assert.ok(fs.existsSync(path.join(PUB, buggy.frames[k])), `Thiếu sprite Buggy: ${buggy.frames[k]}`);
  }

  assert.equal(Boss.heroHurtFrame(2), 'hurt1');
  assert.equal(Boss.heroHurtFrame(1), 'hurt1');
  assert.equal(Boss.heroHurtFrame(0), 'hurt2');
});

test('Boss V2: 20s/câu, 3 lượt/ngày, HP 15/15 & thưởng 1 lần tốt nhất trong ngày chống lạm phát', () => {
  assert.equal(Boss.QUESTION_TIME_SEC, 20);
  assert.equal(Boss.DAILY_MAX_TRIES, 3);
  assert.equal(Boss.BOSS_HP_STEPS, 15);

  const t0 = Boss.canEnterBoss({ level: 5, completedSets: 3, playsToday: 0 });
  const t2 = Boss.canEnterBoss({ level: 5, completedSets: 3, playsToday: 2 });
  const t3 = Boss.canEnterBoss({ level: 5, completedSets: 3, playsToday: 3 });
  assert.equal(t0.ok, true); assert.equal(t0.remaining, 3);
  assert.equal(t2.ok, true); assert.equal(t2.remaining, 1);
  assert.equal(t3.ok, false); assert.equal(t3.remaining, 0);

  // Hệ số tốc độ tính theo 20s: 16s vẫn cao hơn 19s
  const d16 = Boss.calcDamage({ correct: true, elapsedSec: 16, combo: 1, stage: 1 }).damage;
  const d19 = Boss.calcDamage({ correct: true, elapsedSec: 19, combo: 1, stage: 1 }).damage;
  assert.ok(d16 > d19, `16s (${d16}) phải > 19s (${d19}) khi thời gian câu là 20s`);

  // Thưởng chống lạm phát 3 lượt/ngày: lượt 1 thua -> lượt 2 thắng (chỉ bù chênh) -> lượt 3 thắng (0 thêm)
  const r1 = Boss.calcDailyBestDelta({ defeated: false, isFirstKill: false, dayType: 'normal', prevPart: false, prevWin: false });
  assert.equal(r1.berry, 15); assert.equal(r1.exp, 30); assert.equal(r1.items, 0);

  const r2 = Boss.calcDailyBestDelta({ defeated: true, isFirstKill: true, dayType: 'normal', prevPart: true, prevWin: false, rng: () => 0.99 });
  assert.equal(r2.berry, 35); assert.equal(r2.exp, 0); assert.equal(r2.items, 1);

  const r3 = Boss.calcDailyBestDelta({ defeated: true, isFirstKill: false, dayType: 'normal', prevPart: true, prevWin: true, rng: () => 0.01 });
  assert.equal(r3.berry, 0); assert.equal(r3.exp, 0); assert.equal(r3.items, 0);
});

test('Shanks Haki Bá Vương: cắt 1 đáp án sai, Auto Crit tốc độ (1.5×) & Tuyệt chiêu Nộ (1.35×) kể cả Combo 1 trả lời chậm', () => {
  const Crew = require('../public/js/lib/crew.js');
  const shanks = Crew.npcById('shanks');
  assert.equal(shanks.booster, 'Haki Bá Vương');
  assert.equal(shanks.callout, 'HAKI BÁ VƯƠNG!');

  // Cắt đúng 1 đáp án sai khác đáp án đúng
  const cut = Crew.shanksEliminate(2, () => 0.5);
  assert.equal(cut.length, 1);
  assert.notEqual(cut[0], 2);
  assert.ok([1, 3, 4].includes(cut[0]));

  // Gợi ý làm bài ưu tiên nghĩa tiếng Việt + Hán Việt
  const hint = Crew.shanksHint({ meaning: 'thành công', hanViet: 'THÀNH CÔNG' }, { mondai: 1 });
  assert.ok(hint.includes('thành công'), 'phải hé lộ nghĩa tiếng Việt');

  // Đấu Boss: hakiActive=true ép critSpeed=true (1.5×) và skillBurst=true (1.35×) dù combo=1 và elapsedSec=19
  const normalSlow = Boss.calcDamage({ correct: true, elapsedSec: 19, combo: 1, stage: 1, hakiActive: false });
  const hakiSlow = Boss.calcDamage({ correct: true, elapsedSec: 19, combo: 1, stage: 1, hakiActive: true });
  assert.equal(hakiSlow.critSpeed, true);
  assert.equal(hakiSlow.skillBurst, true);
  assert.equal(hakiSlow.damage, Math.round(500 * 1.5 * 1.0 * 1.0 * 1.35));
  assert.ok(hakiSlow.damage > normalSlow.damage * 1.8);
});
