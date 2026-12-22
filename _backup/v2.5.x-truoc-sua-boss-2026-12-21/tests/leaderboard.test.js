'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const LB = require('../public/js/lib/leaderboard.js');

const makeUTC7 = (y, m, d, hh, mm) => new Date(Date.UTC(y, m - 1, d, hh - 7, mm, 0));

test('dayKeyUTC7 & weekKeyUTC7: chính xác qua ranh giới 23:59/00:00 và Chủ Nhật/Thứ 2', () => {
  assert.equal(LB.dayKeyUTC7(makeUTC7(2026, 12, 20, 23, 59)), '2026-12-20');
  assert.equal(LB.dayKeyUTC7(makeUTC7(2026, 12, 21, 0, 1)), '2026-12-21');
  // 2026-12-20 là Chủ Nhật tuần 51, 2026-12-21 là Thứ 2 tuần 52
  assert.equal(LB.weekKeyUTC7(makeUTC7(2026, 12, 20, 23, 59)), '2026-W51');
  assert.equal(LB.weekKeyUTC7(makeUTC7(2026, 12, 21, 0, 1)), '2026-W52');
});

test('islandFromPathStatus: ánh xạ đúng 6 đảo + Laugh Tale', () => {
  assert.equal(LB.islandFromPathStatus({ next: { type: 'stage', mondai: 1 } }).id, 'alabasta');
  assert.equal(LB.islandFromPathStatus({ next: { type: 'stage', mondai: 2 } }).id, 'skypiea');
  assert.equal(LB.islandFromPathStatus({ next: { type: 'stage', mondai: 3 } }).id, 'water7');
  assert.equal(LB.islandFromPathStatus({ next: { type: 'stage', mondai: 4 } }).id, 'fishman');
  assert.equal(LB.islandFromPathStatus({ next: { type: 'review', mondai: 5 } }).id, 'wholecake');
  assert.equal(LB.islandFromPathStatus({ next: { type: 'finished' } }).id, 'laughtale');
});

test('sortVoyageRows: xếp hạng theo pathRankScore desc → phá hòa pathCompletedAt asc → totalExp desc', () => {
  const rows = [
    { uid: 'u3', pathRankScore: 45100, pathCompletedAt: 3000, totalExp: 9000 },
    { uid: 'u1', pathRankScore: 45100, pathCompletedAt: 1000, totalExp: 5000 },
    { uid: 'u2', pathRankScore: 45100, pathCompletedAt: 1000, totalExp: 8000 },
    { uid: 'u4', pathRankScore: 40090, pathCompletedAt: 500, totalExp: 20000 }
  ];
  const sorted = LB.sortVoyageRows(rows);
  assert.deepEqual(sorted.map(r => r.uid), ['u2', 'u1', 'u3', 'u4']);
});

test('calcRivalHint: tính đúng khoảng cách vượt người hạng trên, Top #1 và chưa có hạng', () => {
  const rows = [
    { uid: 'a', name: 'Lan', exp: 1200, damage: 15000, pathUnits: 25, totalExp: 5000 },
    { uid: 'b', name: 'Minh', exp: 950, damage: 12400, pathUnits: 20, totalExp: 4200 },
    { uid: 'c', name: 'Nam', exp: 800, damage: 11000, pathUnits: 18, totalExp: 3100 }
  ];
  const chase = LB.calcRivalHint(rows, 'c', 'weeklyExp');
  assert.equal(chase.status, 'chase');
  assert.equal(chase.targetName, 'Minh');
  assert.equal(chase.gap, 150);
  assert.equal(chase.nextRank, 2);

  const lead = LB.calcRivalHint(rows, 'a', 'boss');
  assert.equal(lead.status, 'leading');
  assert.equal(lead.targetName, 'Minh');
  assert.equal(lead.gap, 2600);

  const voyage = LB.calcRivalHint(rows, 'b', 'voyage');
  assert.equal(voyage.status, 'chase');
  assert.equal(voyage.gap, 5);

  const unranked = LB.calcRivalHint(rows, 'z', 'weeklyExp');
  assert.equal(unranked.status, 'unranked');
});

test('calcWeeklyExpReward & calcBossRankReward: thưởng đúng Top 1-3, ngoài Top 3 nhận 0', () => {
  assert.equal(LB.calcWeeklyExpReward(1).berry, 25);
  assert.equal(LB.calcWeeklyExpReward(2).berry, 15);
  assert.equal(LB.calcWeeklyExpReward(3).berry, 10);
  assert.equal(LB.calcWeeklyExpReward(4).berry, 0);

  assert.equal(LB.calcBossRankReward(1).berry, 35);
  assert.equal(LB.calcBossRankReward(1).items, 1);
  assert.equal(LB.calcBossRankReward(2).berry, 20);
  assert.equal(LB.calcBossRankReward(3).berry, 10);
  assert.equal(LB.calcBossRankReward(4).berry, 0);
});
