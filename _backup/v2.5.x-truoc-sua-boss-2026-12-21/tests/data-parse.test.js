'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../scripts/lib/mondai-parse.js');

test('splitYearSuffix tách đuôi năm của câu Mondai 4/5', () => {
  assert.deepEqual(P.splitYearSuffix('山田さんもこれでおしまいだね。(17)'), { text: '山田さんもこれでおしまいだね。', years: [2017] });
  assert.deepEqual(P.splitYearSuffix('彼のスケジュールはきついです。(17・11)').years, [2017, 2011]);
  assert.deepEqual(P.splitYearSuffix('滞在 (17)'), { text: '滞在', years: [2017] });
  assert.deepEqual(P.splitYearSuffix('一日じゅう歩いたので、疲れた。(00)').years, [2000]);
  assert.deepEqual(P.splitYearSuffix('彼女は彼にとっていい妻になるだろう。'), { text: '彼女は彼にとっていい妻になるだろう。', years: [] });
});

test('normalizeBlank đưa mọi kiểu chỗ trống về （　）', () => {
  assert.equal(P.normalizeBlank('絵では( )になりません。'), '絵では（　）になりません。');
  assert.equal(P.normalizeBlank('（　）を受けた。'), '（　）を受けた。');
  assert.equal(P.normalizeBlank('（ ）を受けた。'), '（　）を受けた。');
});

test('stripUsageInstruction lấy từ khoá trong 【 】', () => {
  assert.equal(P.stripUsageInstruction('次のことばの使い方として最もよいものをえらびなさい：【 スケジュール 】'), 'スケジュール');
  assert.equal(P.stripUsageInstruction('滞在'), '滞在');
});

test('parseSetLabel / setTitle bỏ chữ Hàn khỏi tên đề', () => {
  assert.deepEqual(P.parseSetLabel('Đề 05'), { num: 5, kind: 'bai-tap' });
  assert.deepEqual(P.parseSetLabel('콕콕 기출 문제 09'), { num: 9, kind: 'de-thi-cu' });
  assert.deepEqual(P.parseSetLabel('콕콕 예상 문제 22'), { num: 22, kind: 'du-doan' });
  assert.equal(P.setTitle('de-thi-cu', 9), 'Đề thi cũ 09');
  assert.equal(P.setTitle('du-doan', 22), 'Đề dự đoán 22');
  assert.equal(P.hasHangul(P.setTitle('du-doan', 22)), false);
  assert.equal(P.hasHangul('콕콕'), true);
  assert.throws(() => P.parseSetLabel('không số'));
});

test('parseNote đọc năm / khoảng năm / từ loại', () => {
  assert.deepEqual(P.parseNote(2017), { years: [2017], period: '', tags: [] });
  assert.deepEqual(P.parseNote('2009~1990 (Danh từ)'), { years: [], period: '1990–2009', tags: ['Danh từ'] });
  assert.deepEqual(P.parseNote('2009~2000 (Phó từ/Liên từ)').tags, ['Phó từ', 'Liên từ']);
});

test('parseSynonym tách từ và cách đọc', () => {
  assert.deepEqual(P.parseSynonym('終わり (おわり)'), { word: '終わり', reading: 'おわり' });
  assert.deepEqual(P.parseSynonym('すべての (すべての)'), { word: 'すべての', reading: '' });
});

test('mergeMeanings gộp nghĩa, giữ thứ tự, bỏ trùng', () => {
  assert.equal(P.mergeMeanings('hô hấp, hít thở', 'hô hấp'), 'hô hấp, hít thở');
  assert.equal(P.mergeMeanings('hy vọng, nguyện vọng', 'nguyện vọng, hy vọng'), 'hy vọng, nguyện vọng');
});

test('vocabId cùng dạng bản mẫu HTML', () => {
  assert.equal(P.vocabId(1, '位置', 'いち'), 'm1:位置:いち');
  assert.equal(P.vocabId(1, '汚い', 'きたな(い)'), 'm1:汚い:きたない');
  assert.equal(P.questionId('m3', 5, 2), 'm3-de05-q2');
});

test('classify nhận đúng loại từ', () => {
  assert.equal(P.stems('汚い', 'きたな(い)').kind, 'adj');
  assert.equal(P.stems('割れる', 'わ(れる)').kind, 'ichidan');
  assert.equal(P.stems('残る', 'のこ(る)').kind, 'godan:る');
  assert.equal(P.stems('移す', 'うつ(す)').kind, 'godan:す');
  assert.equal(P.stems('達する', 'たっ(する)').kind, 'suru');
  assert.equal(P.stems('主だ', 'おも(だ)').kind, 'na');
  assert.equal(P.stems('泡', 'あわ').kind, 'noun');
  assert.equal(P.stems('うっかり', 'うっかり').kind, 'noun');
});

test('makeLinker nối câu hỏi với đúng từ vựng (kể cả dạng đã chia), không nối sai', () => {
  const vocab = [
    ['汚い', 'きたな(い)'], ['移す', 'うつ(す)'], ['移る', 'うつ(る)'], ['苦しい', 'くる(しい)'], ['泡', 'あわ'],
    ['合わせる', 'あ(わせる)'], ['わけ', 'わけ'], ['分ける', 'わ(ける)'], ['遅い', 'おそ(い)'], ['広がる', 'ひろ(がる)'],
    ['達する', 'たっ(する)'], ['主だ', 'おも(だ)'], ['流行', 'りゅうこう'], ['戦う', 'たたか(う)'], ['表す', 'あらわ(す)']
  ].map(([k, r], i) => ({ id: `m1:${k}`, mondai: 1, kanji: k, reading: r }));
  const link = P.makeLinker(vocab);
  assert.equal(link(1, '汚く', 'きたなく'), 'm1:汚い');
  assert.equal(link(1, '移した', 'うつした'), 'm1:移す');
  assert.equal(link(1, '移った', 'うつった'), 'm1:移る');
  assert.equal(link(3, 'たたかう'), 'm1:戦う');
  assert.equal(link(3, '流行している'), 'm1:流行');
  assert.equal(link(3, 'わけて'), 'm1:分ける');
  assert.equal(link(3, 'あわせた'), 'm1:合わせる');
  // Không được nối nhầm
  assert.equal(link(1, '苦心', 'くしん'), null);
  assert.equal(link(1, '表', 'おもて'), null);
  assert.equal(link(3, 'おそわった'), null);
  assert.equal(link(3, 'ひろい'), null);
  assert.equal(link(3, 'たった'), null);
  assert.equal(link(3, 'おもいきり'), null);
});
