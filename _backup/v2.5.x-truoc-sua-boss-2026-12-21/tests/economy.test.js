'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../public/js/lib/economy.js');
const P = require('../public/js/lib/progress.js');

test('đường cong EXP: Lv.1→2 cần 100, mỗi cấp tăng +60 EXP', () => {
  assert.equal(E.expForLevel(1), 100);
  assert.equal(E.expForLevel(2), 160);
  assert.equal(E.expForLevel(5), 340);
  assert.equal(E.expForLevel(10), 640);

  assert.deepEqual(E.levelInfo(0), { level: 1, inLevel: 0, need: 100, pct: 0 });
  assert.deepEqual(E.levelInfo(100), { level: 2, inLevel: 0, need: 160, pct: 0 });
  assert.deepEqual(E.levelInfo(260), { level: 3, inLevel: 0, need: 220, pct: 0 });
  const lv5 = E.levelInfo(1000); // 100 + 160 + 220 + 280 = 760 -> Lv.5, dư 240/340
  assert.equal(lv5.level, 5);
  assert.equal(lv5.inLevel, 240);
  assert.equal(lv5.need, 340);
  assert.ok(E.levelInfo(2300).level < 10, '2.300 EXP không còn lên Lv.24 quá nhanh như trước');
});

test('thưởng lên cấp: cấp thường +20 berry, mốc tròn 5/10/15 +50 berry +1 phân bón', () => {
  assert.deepEqual(E.levelReward(2), { berry: 20, fert: 0 });
  assert.deepEqual(E.levelReward(5), { berry: 50, fert: 1 });
  assert.deepEqual(E.levelReward(10), { berry: 50, fert: 1 });
});

test('4 giống cây có mốc điểm & điều kiện mở khóa phân bậc', () => {
  assert.equal(E.treeGoal('sakura'), 600);
  assert.equal(E.treeGoal('orange'), 800);
  assert.equal(E.treeGoal('apple'), 1000);
  assert.equal(E.treeGoal('maple'), 1200);

  // Chưa đủ Lv.4 và chưa trồng cây nào → không mở được Cây Cam
  const blocked = E.canUnlockTree('orange', { level: 2, treeCount: 0, berry: 500, unlocked: ['sakura'] });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.meetsReq, false);

  // Đủ Lv.4 nhưng thiếu Berry → không mở được
  const poor = E.canUnlockTree('orange', { level: 4, treeCount: 0, berry: 100, unlocked: ['sakura'] });
  assert.equal(poor.ok, false);
  assert.equal(poor.meetsReq, true);
  assert.equal(poor.hasBerry, false);

  // Đủ điều kiện (trồng >= 1 cây dù Lv.3) + đủ Berry → mở được
  const ok = E.canUnlockTree('orange', { level: 3, treeCount: 1, berry: 150, unlocked: ['sakura'] });
  assert.equal(ok.ok, true);
});

test('chỉ cho đổi giống cây khi còn ở giai đoạn 1–2 (< 30%), khóa từ giai đoạn 3', () => {
  assert.equal(E.canSwitchTree(0, 'sakura'), true);
  assert.equal(E.canSwitchTree(179, 'sakura'), true);   // 29.8% → stage 2
  assert.equal(E.canSwitchTree(180, 'sakura'), false);  // 30% → stage 3: khóa
  assert.equal(E.canSwitchTree(500, 'sakura'), false);
});

test('Vườn 4 Mùa: nhận diện khi đã trồng đủ 4 loại cây', () => {
  assert.equal(E.hasFourSeasons([{ type: 'sakura' }, { type: 'orange' }, { type: 'apple' }]), false);
  assert.equal(E.hasFourSeasons([{ type: 'sakura' }, { type: 'orange' }, { type: 'apple' }, { type: 'maple' }]), true);
});

test('đợt thu hoạch Stage 7: mỗi giống cây trả đúng berry / EXP / bình nước', () => {
  assert.deepEqual(E.harvestReward('sakura'), { exp: 50, berry: 30, fert: 0 });
  assert.deepEqual(E.harvestReward('orange'), { exp: 70, berry: 60, fert: 0 });
  assert.deepEqual(E.harvestReward('apple'), { exp: 100, berry: 50, fert: 1 });
  assert.deepEqual(E.harvestReward('maple'), { exp: 150, berry: 80, fert: 0 });
});

test('progress.js: hỗ trợ tiêu Berry (sb), danh sách cây mở khóa (unlocks), và điểm cây thô (treeRaw)', () => {
  const a = P.empty(), b = P.empty();
  P.addDaily(a, 'd1', '2026-12-14', 'berry', 300);
  P.addDaily(a, 'd1', '2026-12-14', 'sb', 150);
  P.addDaily(a, 'd1', '2026-12-14', 'tree', 750);
  a.game.unlocks.push('orange');
  b.game.unlocks.push('apple');

  const m = P.merge(a, b);
  const t = P.totals(m);
  assert.equal(t.berry, 150);
  assert.equal(t.treeRaw, 750);
  assert.deepEqual(m.game.unlocks, ['apple', 'orange', 'sakura']);
});

test('Chống lạm phát Berry: tách First-Clear chênh lệch sao vs Repeat có trần ngày 250 Berry', () => {
  // Đề Mondai lần đầu đạt 2★ (80%) → +30 Berry
  let r = E.calcSetBerry({ prevStars: 0, pct: 80, repeatCountToday: 0, repeatBerryToday: 0 });
  assert.equal(r.berry, 30);
  assert.equal(r.isFirstClear, true);
  assert.equal(r.newStars, 2);

  // Lên 3★ (100%) → chỉ trả phần chênh lệch 60 - 30 = 30 Berry
  r = E.calcSetBerry({ prevStars: 2, pct: 100, repeatCountToday: 0, repeatBerryToday: 0 });
  assert.equal(r.berry, 30);
  assert.equal(r.isFirstClear, true);

  // Làm lại đề cũ đã 3★ đạt ≥ 80% → +5 Berry, tối đa 3 lần/ngày
  r = E.calcSetBerry({ prevStars: 3, pct: 90, repeatCountToday: 2, repeatBerryToday: 20 });
  assert.equal(r.berry, 5);
  assert.equal(r.isRepeat, true);
  r = E.calcSetBerry({ prevStars: 3, pct: 90, repeatCountToday: 3, repeatBerryToday: 25 });
  assert.equal(r.berry, 0, 'vượt quá 3 lần làm lại/ngày → 0 Berry');

  // Chạm Daily Soft Cap 250 Berry từ nguồn lặp → 0 Berry (nhưng First-Clear vẫn được nhận)
  r = E.calcSetBerry({ prevStars: 3, pct: 100, repeatCountToday: 0, repeatBerryToday: 250 });
  assert.equal(r.berry, 0);
  r = E.calcSetBerry({ prevStars: 0, pct: 100, repeatCountToday: 0, repeatBerryToday: 250 });
  assert.equal(r.berry, 60, 'First-Clear không bị khóa bởi Soft Cap');

  // Thi thử Đảo Wano: 1★ 30 · 2★ 60 · 3★ 120; làm lại tối đa 1 lần/ngày (+15)
  r = E.calcSetBerry({ prevStars: 0, pct: 100, isWano: true, repeatCountToday: 0, repeatBerryToday: 0 });
  assert.equal(r.berry, 120);
  r = E.calcSetBerry({ prevStars: 3, pct: 85, isWano: true, repeatCountToday: 0, repeatBerryToday: 0 });
  assert.equal(r.berry, 15);
  r = E.calcSetBerry({ prevStars: 3, pct: 85, isWano: true, repeatCountToday: 1, repeatBerryToday: 0 });
  assert.equal(r.berry, 0);
});

test('Rớt Item Level Up: tuân thủ tỉ lệ, trần 2 mảnh/ngày từ bài thường, cây Stage 7 miễn trần', () => {
  // Đề mới 3★ (30%), rng = 0.25 -> rơi; rng2 = 0.5 -> rơi đúng nhân vật đang dẫn (70%)
  let d = E.rollItemDrop({ source: 'set', prevStars: 0, pct: 100, activeCrewId: 'zoro', dailyDrops: 0, rng: () => 0.25 });
  assert.equal(d.dropped, true);
  assert.equal(d.crewId, 'zoro');

  // Chạm trần 2 mảnh/ngày từ bài thường -> không rơi
  d = E.rollItemDrop({ source: 'set', prevStars: 0, pct: 100, activeCrewId: 'zoro', dailyDrops: 2, rng: () => 0.01 });
  assert.equal(d.dropped, false);

  // Thu hoạch cây Lá Phong Đỏ (100%) -> miễn trần ngày, luôn rơi
  d = E.rollItemDrop({ source: 'tree', treeType: 'maple', activeCrewId: 'nami', dailyDrops: 2, rng: () => 0.5 });
  assert.equal(d.dropped, true);
  assert.equal(d.bypassCap, true);
});

test('replayFactor: giảm dần theo lần làm (100% → 70% → 40% → 25% → 15% → sàn 10%)', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 50].map(E.replayFactor), [1, 0.7, 0.4, 0.25, 0.15, 0.1, 0.1]);
  assert.equal(E.replayFactor(0), 1, 'k không hợp lệ → coi như lần đầu');
  assert.equal(E.replayFactor(NaN), 1);
});

test('decayBonus: chỉ phần thưởng thêm của nội tại bị giảm theo lần làm', () => {
  assert.equal(E.decayBonus(100, 115, 1), 115);
  assert.equal(E.decayBonus(100, 115, 2), 111);   // 15 × 70% = 10,5 → 11
  assert.equal(E.decayBonus(100, 115, 6), 102);   // 15 × 10% = 1,5 → 2
  assert.equal(E.decayBonus(100, 100, 3), 100);   // không có nội tại → giữ nguyên
});

test('Cân bằng lần 2: hằng thưởng các nguồn EXP khác & trần ván Kanji', () => {
  assert.equal(E.KANJI_GAME_EXP, 10);
  assert.equal(E.KANJI_GAME_EXP_PER_DAY, 5);
  assert.equal(E.kanjiGameExp(1), 10);
  assert.equal(E.kanjiGameExp(5), 10);
  assert.equal(E.kanjiGameExp(6), 0, 'ván thứ 6 trong ngày không còn EXP');
  assert.equal(E.FLASH_ROUND_EXP, 10);
  assert.equal(E.FLASH_ROUND_BERRY, 5);
  assert.equal(E.FLASH_ROUND_MAX, 3);
  assert.equal(E.FLASH_ROUND_MIN_CARDS, 10);
  assert.equal(E.PATH_WORDS_EXP, 10);
  assert.equal(E.POMO_EXP, 20);
  assert.equal(E.WATER_EXP, 5);
});

test('clampBerryBonus: phần Berry nội tại tính vào trần 250/ngày', () => {
  assert.equal(E.clampBerryBonus(3, 0), 3);
  assert.equal(E.clampBerryBonus(3, 249), 1);
  assert.equal(E.clampBerryBonus(3, 250), 0);
  assert.equal(E.clampBerryBonus(0, 10), 0);
});
