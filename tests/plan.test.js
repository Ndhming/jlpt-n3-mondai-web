'use strict';
// Mục tiêu học (bản 2.0): kỳ thi, chặng, nhịp học + bộ đếm thời gian học thực.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const Plan = require('../public/js/lib/plan.js');
const ST = require('../public/js/lib/studytime.js');

const at = (y, m, d, h = 9) => new Date(y, m - 1, d, h).getTime();

test('examDate: Chủ nhật đầu tiên của tháng 7 / 12', () => {
  const cases = [[7, 2026, 5], [12, 2026, 6], [7, 2027, 4], [12, 2027, 5], [7, 2029, 1]];
  for (const [m, y, d] of cases) {
    const date = new Date(Plan.examDate(m, y));
    assert.equal(date.getDay(), 0, `${m}/${y} là Chủ nhật`);
    assert.deepEqual([date.getFullYear(), date.getMonth() + 1, date.getDate()], [y, m, d]);
  }
});

test('daysLeft / upcomingExams / defaultExam (kỳ gần nhất còn ≥ 30 ngày)', () => {
  const now = at(2026, 11, 25);
  assert.equal(Plan.daysLeft(12, 2026, now), 11);          // 6/12/2026
  assert.equal(Plan.daysLeft(7, 2026, now) < 0, true);
  assert.equal(Plan.daysLeft(5, 2026, now), null);
  assert.deepEqual(Plan.upcomingExams(now, 3).map(e => `${e.month}/${e.year}`), ['12/2026', '7/2027', '12/2027']);
  assert.deepEqual(Plan.defaultExam(now), { month: 7, year: 2027, left: Plan.daysLeft(7, 2027, now) }, 'tháng 12 chỉ còn 11 ngày → chọn tháng 7 năm sau');
  const early = at(2026, 9, 1);
  assert.equal(`${Plan.defaultExam(early).month}/${Plan.defaultExam(early).year}`, '12/2026');
  assert.equal(Plan.daysLeft(12, 2026, at(2026, 12, 6, 23)), 0, 'ngày thi = 0');
});

test('stageCount: 20 câu / chặng, chặng cuối < 10 câu gộp vào trước — khớp dữ liệu thật (≈ 40 chặng)', () => {
  assert.equal(Plan.stageCount(0), 0);
  assert.equal(Plan.stageCount(5), 1);
  assert.equal(Plan.stageCount(20), 1);
  assert.equal(Plan.stageCount(29), 1);
  assert.equal(Plan.stageCount(30), 2);
  assert.equal(Plan.stageCount(190), 10);
  const counts = [1, 2, 3, 4, 5].map(m => {
    const d = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'data', `mondai${m}.json`), 'utf8'));
    return Plan.stageCount(d.sets.reduce((n, s) => n + s.questions.length, 0));
  });
  assert.deepEqual(counts, [10, 7, 13, 5, 5]);
  assert.equal(counts.reduce((a, b) => a + b, 0), 40);
});

test('suggestPace: chọn nhịp nhỏ nhất xong trước kỳ thi ≥ 30 ngày', () => {
  assert.deepEqual(Plan.suggestPace(40, 200), { pace: 1, finishDays: { 1: 40, 2: 20, 3: 14 }, spare: 130, tight: false });
  assert.equal(Plan.suggestPace(40, 60).pace, 2, '30 ngày khả dụng: 1/ngày cần 40 → 2/ngày (20)');
  assert.equal(Plan.suggestPace(40, 50).pace, 2, '20 ngày khả dụng: 2/ngày vừa đủ 20');
  assert.equal(Plan.suggestPace(40, 49).pace, 3, '19 ngày khả dụng → 3/ngày (14)');
  const tight = Plan.suggestPace(40, 35);
  assert.equal(tight.pace, 3);
  assert.equal(tight.tight, true, 'không kịp kể cả 3 chặng/ngày');
  assert.equal(Plan.suggestPace(40, null).pace, 1);
  assert.equal(Plan.suggestPace(0, 100).pace, 1);
});

test('studytime: chỉ đếm khi tab hiện + trang học + có thao tác trong 60 giây', () => {
  const st = ST.create();
  const T = 1000000;
  const on = { visible: true, studying: true };
  assert.equal(ST.tick(st, T, on), 0, 'lần tick đầu chỉ đặt mốc');
  ST.input(st, T);
  assert.equal(ST.tick(st, T + 5000, on), 5);
  assert.equal(ST.tick(st, T + 10000, { visible: false, studying: true }), 0, 'tab ẩn');
  assert.equal(ST.tick(st, T + 15000, { visible: true, studying: false }), 0, 'không ở trang học');
  assert.equal(ST.tick(st, T + 20000, on), 5);
  // không thao tác: đếm tới đúng 60 giây sau lần thao tác cuối rồi dừng
  let sum = 10;
  for (let t = T + 25000; t <= T + 90000; t += 5000) sum += ST.tick(st, t, on);
  assert.equal(sum, 50, '60 giây kể từ thao tác cuối, trừ 2 khoảng 5 giây không được tính (tab ẩn, rời trang học)');
  ST.input(st, T + 95000);
  assert.equal(ST.tick(st, T + 100000, on), 5, 'thao tác lại → đếm tiếp (5 giây từ tick trước)');
});

test('studytime: khoảng tick dài (máy ngủ) chỉ tính tối đa 15 giây; phần lẻ giữ lại', () => {
  const st = ST.create();
  const on = { visible: true, studying: true };
  const T = 5000000;
  ST.tick(st, T, on);
  ST.input(st, T);
  assert.equal(ST.tick(st, T + 40000, on), 15);
  ST.input(st, T + 40000);
  let s = 0;
  for (let t = T + 40300; t <= T + 42700; t += 300) s += ST.tick(st, t, on);   // 9 lần × 0,3 giây = 2,7 giây → 2 (lẻ 0,7 giữ lại)
  assert.equal(s, 2);
  assert.equal(ST.tick(st, T + 43000, on), 1, 'phần lẻ 0,7 + 0,3 = 1 giây');
  assert.deepEqual(ST.progress(0, 15), { min: 0, goal: 15, pct: 0, done: false });
  assert.deepEqual(ST.progress(16 * 60, 15), { min: 16, goal: 15, pct: 100, done: true });
  assert.deepEqual(ST.progress(450, 30), { min: 7, goal: 30, pct: 23, done: false });
});
