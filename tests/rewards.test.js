// Lỗ hổng thưởng đã vá 22/12/2026: bài ngắn, bài điểm thấp, Wano, mảnh thừa, thưởng tham gia Boss
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Q = require('../public/js/lib/quiz.js');
const E = require('../public/js/lib/economy.js');
const C = require('../public/js/lib/crew.js');
const P = require('../public/js/lib/progress.js');
const Boss = require('../public/js/lib/boss.js');

const exp = o => C.calcSessionExp(Object.assign({ answered: 10, total: 10, pct: 100, comboBonus: 0, aceBonus: 0, crewId: 'usopp', stage: 1, feature: 'review' }, o));

test('Bài ngắn: ôn / làm lại dưới 10 câu thưởng theo số câu; đề và chặng soạn sẵn luôn đủ', () => {
  assert.equal(E.sizeFactor('review', 1), 0.1);
  assert.equal(E.sizeFactor('retry', 4), 0.4);
  assert.equal(E.sizeFactor('random', 10), 1);
  assert.equal(E.sizeFactor('review', 20), 1);
  assert.equal(E.sizeFactor('set', 5), 1, 'đề Mondai 5 có sẵn 5 câu vẫn đủ thưởng');
  assert.equal(E.sizeFactor('path', 7), 1);
  assert.equal(exp({ answered: 1, total: 1, size: 0.1 }).total, 2);
  assert.equal(exp({ answered: 5, total: 5, size: 0.5 }).total, 10);
  assert.equal(exp({ answered: 5, total: 5, size: 0.5 }).short, true);
  assert.equal(exp({ size: 1 }).short, undefined);
});

test('Berry ôn tập: 5 mỗi sao, theo số câu, vẫn nằm trong trần 250/ngày', () => {
  assert.equal(E.calcReviewBerry({ stars: 3, size: 1, repeatBerryToday: 0 }), 15);
  assert.equal(E.calcReviewBerry({ stars: 3, size: 0.1, repeatBerryToday: 0 }), 1);
  assert.equal(E.calcReviewBerry({ stars: 0, size: 1, repeatBerryToday: 0 }), 0);
  assert.equal(E.calcReviewBerry({ stars: 3, size: 1, repeatBerryToday: 245 }), 5);
  assert.equal(E.calcReviewBerry({ stars: 3, size: 1, repeatBerryToday: 250 }), 0);
});

test('Bài dưới 60% chỉ được 10 EXP; từ 60% đủ 20', () => {
  assert.equal(exp({ pct: 0 }).total, 10);
  assert.equal(exp({ pct: 59 }).total, 10);
  assert.equal(exp({ pct: 59 }).low, true);
  assert.equal(exp({ pct: 60 }).total, 20);
  assert.equal(exp({ pct: 60 }).low, undefined);
  assert.equal(exp({ pct: 0, size: 0.1, answered: 1, total: 1 }).total, 1);
});

test('Jinbei bỏ qua câu: là tính năng, câu đó tính là đúng (người dùng chốt 22/12/2026)', () => {
  const qs = Array.from({ length: 10 }, () => ({}));
  const r = Q.score(qs, qs.map((_, i) => (i < 8 ? { choice: 1, correct: true } : { choice: 0, correct: true, skipped: true })));
  assert.deepEqual([r.correct, r.answered, r.pct], [10, 10, 100]);
});

test('Wano có bộ đếm làm lại riêng trong ngày', () => {
  assert.ok(P.DAILY_FIELDS.includes('rw'));
});

test('Mảnh tiến hóa cho nhân vật đã tối đa → 30 Berry', () => {
  const b = { game: { crew: { stages: { zoro: 2 } } } };
  assert.deepEqual(C.itemOrBerry(b, 'zoro'), { items: 0, berry: 30 });
  assert.deepEqual(C.itemOrBerry(b, 'nami'), { items: 1, berry: 0 });
  assert.deepEqual(C.itemOrBerry(null, 'nami'), { items: 1, berry: 0 });
  assert.equal(C.ITEM_OVERFLOW_BERRY, Boss.ITEM_OVERFLOW_BERRY, 'cùng mức với Đấu Boss');
});

test('Boss: thưởng tham gia cần tự trả lời ≥ 5 câu; thắng thì luôn có thưởng', () => {
  assert.equal(Boss.MIN_ANSWERS, 5);
  const few = Boss.calcDailyBestDelta({ defeated: false, answered: 4 });
  assert.deepEqual([few.berry, few.exp, few.items, few.tooFew], [0, 0, 0, true]);
  assert.equal(Boss.calcDailyBestDelta({ defeated: false, answered: 5 }).berry, 15);
  assert.equal(Boss.calcDailyBestDelta({ defeated: true, answered: 1, rng: () => 0.99 }).berry, 50);
  // Lượt sau đã nhận thưởng rồi thì không báo "chưa đủ 5 câu"
  assert.equal(Boss.calcDailyBestDelta({ defeated: false, answered: 0, prevPart: true }).tooFew, undefined);
});
