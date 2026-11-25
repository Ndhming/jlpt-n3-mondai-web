// Test Lộ trình học (public/js/lib/path.js) + progress.recordPath / recordReview
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const LP = require('../public/js/lib/path.js');
const P = require('../public/js/lib/progress.js');
const Plan = require('../public/js/lib/plan.js');

const DATA = path.join(__dirname, '..', 'public', 'data');
const read = f => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));
// db tối giản giống N3Data: mondai[m] = { sets, predict }
function loadDb() {
  const db = { mondai: [null] };
  for (let m = 1; m <= 5; m++) db.mondai[m] = { sets: read(`mondai${m}.json`).sets, predict: [] };
  for (const s of read('tong-hop.json').sets) db.mondai[s.mondai].predict.push(s);
  return db;
}
const DB = loadDb();
function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

test('chunk: 20 câu / chặng, phần dư < 10 gộp vào chặng trước', () => {
  const n = k => Array.from({ length: k }, (_, i) => i);
  assert.deepEqual(LP.chunk(n(45), 20).map(c => c.length), [20, 25]);
  assert.deepEqual(LP.chunk(n(50), 20).map(c => c.length), [20, 20, 10]);
  assert.deepEqual(LP.chunk(n(8), 20).map(c => c.length), [8]);
  assert.deepEqual(LP.chunk([], 20), []);
});

test('buildPath với dữ liệu thật: không mất câu, mỗi câu đúng 1 chặng, khớp N3Plan.stageCount, id ổn định', () => {
  const p = LP.buildPath(DB), again = LP.buildPath(loadDb());
  const counts = [];
  for (let m = 1; m <= 5; m++) {
    const qs = DB.mondai[m].sets.flatMap(s => s.questions.map(q => q.id));
    const flat = p[m].flatMap(st => st.qids);
    assert.deepEqual(flat, qs, `Mondai ${m}: đủ câu, đúng thứ tự đề`);
    assert.equal(p[m].length, Plan.stageCount(qs.length), `Mondai ${m}: số chặng khớp plan.js`);
    p[m].forEach((st, i) => {
      assert.equal(st.id, `p-m${m}-${String(i + 1).padStart(2, '0')}`);
      assert.ok(st.qids.length >= 10 && st.qids.length < 30, `${st.id}: ${st.qids.length} câu`);
      assert.equal(new Set(st.vocabIds).size, st.vocabIds.length);
    });
    counts.push(`M${m}: ${p[m].length} chặng`);
  }
  const all = LP.allStages(p).flatMap(st => st.qids);
  assert.equal(new Set(all).size, all.length, 'không câu nào thuộc 2 chặng');
  assert.deepEqual(LP.allStages(again).map(s => s.id + s.qids.join()), LP.allStages(p).map(s => s.id + s.qids.join()), 'build lại ra y hệt');
  assert.equal(LP.findStage(p, 'p-m2-01').mondai, 2);
  assert.equal(LP.findStage(p, 'p-m9-01'), null);
  console.log('   Thống kê lộ trình: ' + counts.join(' · ') + ` · tổng ${LP.allStages(p).length}`);
});

test('status: khoá / mở / tiếp theo / chinh phục', () => {
  const p = LP.buildPath(DB), b = P.normalize(P.empty());
  let st = LP.status(p, b);
  assert.deepEqual(st.next, { type: 'stage', mondai: 1, id: 'p-m1-01', index: 0 });
  assert.equal(st.mondai[1].stages[0].state, 'current');
  assert.equal(st.mondai[1].stages[1].state, 'locked');
  assert.equal(st.mondai[2].unlocked, false);
  assert.equal(st.mondai[2].stages[0].state, 'locked');
  assert.equal(LP.isOpen(st, 'p-m1-02'), false);

  assert.equal(P.recordPath(b, 'p-m1-01', 70, 1000), true);
  assert.equal(P.recordPath(b, 'p-m1-01', 55, 2000), false, 'làm lại không phải lần đầu');
  assert.deepEqual(b.path['p-m1-01'], { best: 70, done: 1000, runs: 2 });
  st = LP.status(p, b);
  assert.equal(st.mondai[1].stages[0].state, 'done');
  assert.equal(st.mondai[1].stages[0].best, 70);
  assert.equal(st.mondai[1].stages[1].state, 'current');
  assert.equal(st.next.id, 'p-m1-02');

  // Xong hết chặng M1 → tiếp theo là chơi tổng hợp M1; M2 mở
  p[1].forEach(s => P.recordPath(b, s.id, 80, 3000));
  st = LP.status(p, b);
  assert.ok(st.mondai[1].allDone);
  assert.deepEqual(st.next, { type: 'review', mondai: 1 });
  assert.equal(st.mondai[2].unlocked, true);
  assert.equal(st.mondai[2].stages[0].state, 'current');

  assert.equal(P.recordReview(b, 1, 'match', 4000), false);
  assert.equal(P.recordReview(b, 1, 'abcd', 4100), false);
  assert.equal(LP.status(p, b).mondai[1].rounds, 2);
  assert.equal(P.recordReview(b, 1, 'race', 4200), true, 'đủ 3 vòng → vừa chinh phục');
  assert.equal(P.recordReview(b, 1, 'race', 4300), false, 'chơi lại không tính chinh phục lần nữa');
  assert.equal(P.recordReview(b, 1, 'khac', 1), false);
  assert.equal(P.recordReview(b, 7, 'race', 1), false);
  st = LP.status(p, b);
  assert.ok(st.mondai[1].conquered);
  assert.deepEqual(st.next, { type: 'stage', mondai: 2, id: 'p-m2-01', index: 0 });

  // Xong & chinh phục hết → finished
  for (let m = 2; m <= 5; m++) { p[m].forEach(s => P.recordPath(b, s.id, 90, 5000)); LP.ROUNDS.forEach(r => P.recordReview(b, m, r, 6000)); }
  assert.deepEqual(LP.status(p, b).next, { type: 'finished' });
  // Dữ liệu đi qua normalize + merge vẫn giữ
  const n = P.normalize(JSON.parse(JSON.stringify(b)));
  assert.deepEqual(n.path, b.path);
  assert.deepEqual(n.review, b.review);
  const other = P.normalize(P.empty());
  P.recordPath(other, 'p-m1-01', 100, 500);
  const merged = P.merge(b, other);
  assert.deepEqual(merged.path['p-m1-01'], { best: 100, done: 500, runs: 3 }, 'gộp: best max, done sớm nhất, runs max');
});

test('todayPlan, wordQueue, mondaiVocab, reviewQuestions', () => {
  assert.deepEqual(LP.todayPlan({ path: 1, sec: 610 }, { pathPerDay: 2, dailyMin: 10 }, 0),
    { stages: 1, stagesGoal: 2, min: 10, minGoal: 10, stagesDone: false, minDone: true });
  assert.equal(LP.todayPlan({ path: 2, sec: 0 }, { pathPerDay: 2, dailyMin: 15 }, 125).min, 2);
  const stage = { vocabIds: ['a', 'b', 'c', 'd'] };
  assert.deepEqual(LP.wordQueue(stage, ['c', 'x']).map(w => w.id + (w.wrong ? '!' : '')), ['c!', 'a', 'b', 'd']);
  const p = LP.buildPath(DB);
  const v1 = LP.mondaiVocab(p, 1);
  assert.ok(v1.length > 100 && new Set(v1).size === v1.length);
  for (let m = 1; m <= 5; m++) {
    const qs = LP.reviewQuestions(DB, m, 10, seeded(m));
    assert.equal(qs.length, 10, `Mondai ${m}`);
    assert.equal(new Set(qs.map(q => q.id)).size, 10);
    if (DB.mondai[m].predict.flatMap(s => s.questions).length >= 10) {
      const pre = new Set(DB.mondai[m].predict.flatMap(s => s.questions.map(q => q.id)));
      assert.ok(qs.every(q => pre.has(q.id)), `Mondai ${m}: lấy từ đề dự đoán`);
    }
  }
  // Thiếu đề dự đoán → lấy thêm từ đề bài tập
  const small = { mondai: [null, { predict: [{ questions: [{ id: 'x1' }, { id: 'x2' }] }], sets: [{ questions: [{ id: 's1' }, { id: 's2' }, { id: 'x1' }] }] }] };
  const qs = LP.reviewQuestions(small, 1, 4, seeded(1));
  assert.equal(qs.length, 4);
  assert.deepEqual(new Set(qs.map(q => q.id)), new Set(['x1', 'x2', 's1', 's2'].filter(id => qs.some(q => q.id === id))));
  assert.ok(qs.slice(0, 2).every(q => q.id[0] === 'x'));
});
