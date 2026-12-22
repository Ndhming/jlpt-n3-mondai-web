'use strict';
/** Kiểm tra dữ liệu đã build trong public/data/ (chạy `npm run data` trước). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'public', 'data');
const read = f => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const HANGUL = /[ᄀ-ᇿ㄰-㆏가-힯]/;

const index = read('index.json');
const files = [...index.mondai.map(m => m.file), index.tongHop.file];
const data = Object.fromEntries(files.map(f => [f, read(f)]));
const allSets = files.flatMap(f => data[f].sets.map(s => Object.assign({ mondai: data[f].mondai || s.mondai, file: f }, s)));
const allQuestions = allSets.flatMap(s => s.questions.map(q => Object.assign({ mondai: s.mondai, setId: s.id }, q)));
const vocabIds = new Set(index.mondai.flatMap(m => data[m.file].vocab.map(v => v.id)));

test('index.json khớp số lượng trong từng file', () => {
  assert.equal(index.schema, 1);
  assert.match(index.version, /^[0-9a-f]{10}$/);
  for (const m of index.mondai) {
    const d = data[m.file];
    assert.equal(d.mondai, m.mondai);
    assert.equal(d.vocab.length, m.vocab);
    assert.equal(d.sets.length, m.sets);
    assert.equal(d.sets.reduce((n, s) => n + s.questions.length, 0), m.questions);
  }
  assert.equal(data[index.tongHop.file].sets.reduce((n, s) => n + s.questions.length, 0), index.tongHop.questions);
});

test('đủ số câu: Mondai 1–5 = 1.785 − 3 câu bỏ qua, Tổng hợp = 490 câu / 53 đề', () => {
  assert.deepEqual(index.mondai.map(m => m.questions), [190, 147, 260, 90, 95]);
  assert.equal(index.tongHop.questions, 490);
  assert.equal(index.tongHop.sets, 53);
});

test('không còn chữ Hàn trong dữ liệu web', () => {
  for (const f of ['index.json', ...files]) assert.ok(!HANGUL.test(fs.readFileSync(path.join(DIR, f), 'utf8')), f);
});

test('id câu hỏi không trùng và đúng dạng', () => {
  const ids = allQuestions.map(q => q.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const q of allQuestions) assert.match(q.id, /^(m[1-5]|th)-de\d{2}-q\d{1,2}$/);
  for (const s of allSets) for (const q of s.questions) assert.ok(q.id.startsWith(s.id + '-q'), q.id);
});

test('mỗi câu có đúng 4 phương án khác nhau và đáp án 1–4', () => {
  for (const q of allQuestions) {
    assert.equal(q.choices.length, 4, q.id);
    assert.equal(new Set(q.choices).size, 4, q.id);
    assert.ok(q.choices.every(c => typeof c === 'string' && c.trim()), q.id);
    assert.ok([1, 2, 3, 4].includes(q.answer), q.id);
  }
});

test('định dạng câu theo từng Mondai', () => {
  for (const q of allQuestions) {
    if ([1, 2, 4].includes(q.mondai)) assert.ok(q.target && q.prompt.includes(q.target), `${q.id}: từ gạch chân phải có trong câu`);
    if (q.mondai === 3) assert.ok(q.prompt.includes('（　）'), `${q.id}: thiếu chỗ trống`);
    if (q.mondai === 5) {
      assert.ok(!/[。【】]/.test(q.prompt), `${q.id}: câu hỏi Mondai 5 chỉ là từ khoá`);
      assert.ok(!/\(\d{2}\)/.test(q.prompt), `${q.id}: còn đuôi năm`);
    }
    if (q.mondai === 4) assert.ok(!/\(\d{2}(・\d{2})*\)$/.test(q.prompt), `${q.id}: còn đuôi năm`);
  }
});

test('câu nối từ vựng trỏ tới từ có thật', () => {
  for (const q of allQuestions) if (q.vocab) assert.ok(vocabIds.has(q.vocab), `${q.id} → ${q.vocab}`);
});

test('từ vựng có đủ trường bắt buộc, id không trùng', () => {
  for (const m of index.mondai) {
    const ids = data[m.file].vocab.map(v => v.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const v of data[m.file].vocab) {
      assert.ok(v.kanji && v.reading && v.meaning, v.id);
      assert.ok(v.id.startsWith(`m${m.mondai}:`), v.id);
      assert.ok(v.hanViet !== '-', v.id);
    }
  }
});

test('3 câu lỗi Mondai 2 đã bị bỏ qua', () => {
  const ids = new Set(allQuestions.map(q => q.id));
  for (const id of ['m2-de06-q3', 'm2-de08-q10', 'm2-de12-q8']) assert.ok(!ids.has(id), id);
  assert.ok(ids.has('m2-de06-q2') && ids.has('m2-de06-q4'));
});

test('các đính chính người dùng đã duyệt được áp dụng', () => {
  const vocab = id => index.mondai.flatMap(m => data[m.file].vocab).find(v => v.id === id);
  assert.equal(vocab('m1:生産:せいさん').hanViet, 'SINH SẢN');
  assert.equal(vocab('m1:成長:せいちょう').hanViet, 'THÀNH TRƯỞNG');
  assert.equal(vocab('m1:販売:はんばい').hanViet, 'PHÁN MẠI');
  assert.equal(vocab('m2:販売:はんばい').hanViet, 'PHÁN MẠI');
  assert.equal(vocab('m2:原料:げんりょう').meaning, 'nguyên liệu');
  assert.equal(vocab('m3:気が長い:きがながい').hanViet, 'KHÍ TRƯỜNG');
  assert.equal(vocab('m1:食器:しょっき').meaning, 'bát đĩa, dụng cụ ăn uống');
  assert.equal(vocab('m5:そろそろ:そろそろ').examples[0].vi, 'Đã muộn rồi, tôi xin phép về trước.');
  const q = id => allQuestions.find(x => x.id === id);
  assert.equal(q('th-de42-q8').prompt, '暗くて何も見えないよ、ライトをこっちに向けて。');
  assert.equal(q('th-de37-q8').answer, 2);   // giữ đáp án cũ つい
});
