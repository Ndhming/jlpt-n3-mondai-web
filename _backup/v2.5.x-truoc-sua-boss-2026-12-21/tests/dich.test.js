'use strict';
/** Dịch câu đề: hàm thuần, bảng duyệt Excel (xuất → sửa → nhập), file nguồn và dữ liệu đã build. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const XLSX = require('xlsx');
const D = require('../scripts/lib/dich.js');
const { buildWorkbook, readReview } = require('../scripts/dich-excel.js');

const q = (id, prompt, choices, answer, extra) => Object.assign({ id, prompt, choices, answer }, extra);

test('sourceText: M3 điền đáp án vào chỗ trống, M5 lấy câu đúng, còn lại lấy cả câu', () => {
  assert.equal(D.sourceText(q('a', '絵と絵では（　）になりません。', ['応援', '比較', '間隔', '期待'], 2), 3), '絵と絵では比較になりません。');
  assert.equal(D.sourceText(q('b', '滞在', ['x', 'y', '短い滞在だった。', 'z'], 3), 5), '短い滞在だった。');
  assert.equal(D.sourceText(q('c', '汚くなった。', ['a', 'b', 'c', 'd'], 1, { target: '汚く' }), 1), '汚くなった。');
});

test('listQuestions: đủ thông tin, Tổng hợp lấy Mondai theo đề, nối nghĩa từ vựng', () => {
  const files = {
    'mondai3.json': { vocab: [{ id: 'v1', kanji: '比較', meaning: 'so sánh' }], sets: [{ id: 'm3-de01', title: 'Đề 01', questions: [q('m3-de01-q1', 'A（　）B', ['甲', '比較', '丙', '丁'], 2, { vocab: 'v1' })] }] },
    'tong-hop.json': { sets: [{ id: 'th-de46', title: 'Đề 46', mondai: 5, questions: [q('th-de46-q1', '才能', ['x', '才能がある。', 'y', 'z'], 2)] }] }
  };
  const list = D.listQuestions(files);
  assert.deepEqual(list.map(x => [x.id, x.mondai, x.nguon, x.ja]), [
    ['m3-de01-q1', 3, 'bai-tap', 'A比較B'],
    ['th-de46-q1', 5, 'tong-hop', '才能がある。']
  ]);
  assert.equal(list[0].nghia, 'so sánh');
});

test('syncSkeleton: thêm id mới, giữ bản dịch cũ, báo id thừa', () => {
  const old = { a: { vi: 'xin chào', duyet: true, ghiChu: '' }, z: { vi: 'cũ', duyet: false, ghiChu: '' } };
  const { map, added, orphans } = D.syncSkeleton(old, ['a', 'b']);
  assert.equal(added, 1);
  assert.deepEqual(orphans, ['z']);
  assert.equal(map.a.vi, 'xin chào');
  assert.equal(map.a.duyet, true);
  assert.deepEqual(map.b, { vi: '', duyet: false, ghiChu: '' });
});

test('mergeBatch: ghi chuỗi hoặc {vi, ghiChu}, không đè câu đã duyệt, báo id lạ', () => {
  const map = { a: { vi: '', duyet: false, ghiChu: '' }, b: { vi: 'đã duyệt', duyet: true, ghiChu: '' }, c: { vi: '', duyet: false, ghiChu: '' } };
  const r = D.mergeBatch(map, { a: ' Một. ', b: 'đè', c: { vi: 'Ba.', ghiChu: 'thành ngữ' }, x: 'lạ' });
  assert.equal(r.written, 2);
  assert.deepEqual(r.unknown, ['x']);
  assert.deepEqual(r.lockedSkipped, ['b']);
  assert.equal(map.a.vi, 'Một.');
  assert.equal(map.b.vi, 'đã duyệt');
  assert.deepEqual(map.c, { vi: 'Ba.', duyet: false, ghiChu: 'thành ngữ' });
});

test('applyReview: "Sửa thành" thay bản dịch + duyệt; x (hoa/thường) duyệt; ô trống giữ nguyên', () => {
  const map = { a: { vi: 'A', duyet: false }, b: { vi: 'B', duyet: false }, c: { vi: 'C', duyet: false }, d: { vi: '', duyet: false } };
  const r = D.applyReview(map, [
    { id: 'a', duyet: 'x', suaThanh: '' }, { id: 'b', duyet: '', suaThanh: ' B mới ' },
    { id: 'c', duyet: '', suaThanh: '' }, { id: 'd', duyet: 'X', suaThanh: '' }, { id: 'zz', duyet: 'x' }
  ]);
  assert.deepEqual([map.a.duyet, map.b.duyet, map.c.duyet, map.d.duyet], [true, true, false, false]);
  assert.equal(map.b.vi, 'B mới');
  assert.deepEqual(r, { approved: 2, edited: 1, unknown: ['zz'] });
});

test('approvedText: chỉ trả bản dịch đã duyệt và có chữ', () => {
  const map = { a: { vi: 'A', duyet: true }, b: { vi: 'B', duyet: false }, c: { vi: '', duyet: true } };
  assert.deepEqual(['a', 'b', 'c', 'x'].map(id => D.approvedText(map, id)), ['A', '', '', '']);
});

test('Excel: xuất → người dùng điền x / Sửa thành → nhập lại đúng (file tạm)', () => {
  const qs = [
    { id: 'm1-de01-q1', mondai: 1, nguon: 'bai-tap', de: 'Đề 01', ja: '汚くなった。', dapAn: 'きたなく', tu: '汚い' },
    { id: 'm1-de01-q2', mondai: 1, nguon: 'bai-tap', de: 'Đề 01', ja: '観客。', dapAn: 'かんきゃく', tu: '観客' },
    { id: 'th-de46-q1', mondai: 5, nguon: 'tong-hop', de: 'Đề 46', ja: '才能がある。', dapAn: '才能がある。', tu: '才能' }
  ];
  const map = {
    'm1-de01-q1': { vi: 'Bẩn.', duyet: false, ghiChu: '' },
    'm1-de01-q2': { vi: 'Khán giả.', duyet: true, ghiChu: '' },
    'th-de46-q1': { vi: 'Có tài.', duyet: false, ghiChu: 'xem lại' }
  };
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'dich-')), 'duyet.xlsx');
  fs.writeFileSync(file, buildWorkbook(qs, map));

  // Đọc như người dùng mở Excel: 5 sheet, tiêu đề đúng, câu đã duyệt có sẵn "x", dòng tiêu đề được cố định
  const wb = XLSX.readFile(file);
  assert.deepEqual(wb.SheetNames, ['Mondai 1', 'Mondai 2', 'Mondai 3', 'Mondai 4', 'Mondai 5']);
  const s1 = XLSX.utils.sheet_to_json(wb.Sheets['Mondai 1'], { header: 1, defval: '' });
  assert.deepEqual(s1[0], D.HEADER);
  assert.equal(s1[2][7], 'x');
  const s5 = XLSX.utils.sheet_to_json(wb.Sheets['Mondai 5'], { header: 1, defval: '' });
  assert.equal(s5[1][2], 'Dự đoán · Đề 46');
  assert.equal(s5[1][4], '才能');
  const zip = XLSX.CFB.read(fs.readFileSync(file), { type: 'buffer' });
  const sheetXml = Buffer.from(zip.FileIndex[zip.FullPaths.findIndex(p => /sheet1\.xml$/.test(p))].content).toString();
  assert.match(sheetXml, /state="frozen"/);
  assert.match(sheetXml, /<autoFilter ref="A1:I3"\/>/);

  // Người dùng duyệt: x câu 1, sửa câu M5
  wb.Sheets['Mondai 1'].H2 = { t: 's', v: 'x' };
  wb.Sheets['Mondai 5'].I2 = { t: 's', v: 'Cậu ấy có tài.' };
  XLSX.writeFile(wb, file);

  const r = D.applyReview(map, readReview(fs.readFileSync(file)));
  assert.equal(map['m1-de01-q1'].duyet, true);
  assert.equal(map['th-de46-q1'].vi, 'Cậu ấy có tài.');
  assert.equal(map['th-de46-q1'].duyet, true);
  assert.equal(r.edited, 1);
});

// ---------------------------------------------------------------------------
// File nguồn thật + dữ liệu đã build (chạy `npm run data` trước)
// ---------------------------------------------------------------------------
const SRC = path.join(__dirname, '..', 'scripts', 'dich-cau-de.json');
const DATA = path.join(__dirname, '..', 'public', 'data');
const readData = f => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));
const allQuestions = () => ['mondai1', 'mondai2', 'mondai3', 'mondai4', 'mondai5', 'tong-hop']
  .flatMap(f => readData(f + '.json').sets.flatMap(s => s.questions));

test('dich-cau-de.json có đủ khung cho mọi câu trên web, đúng cấu trúc', () => {
  const map = JSON.parse(fs.readFileSync(SRC, 'utf8'));
  const ids = allQuestions().map(x => x.id);
  assert.equal(ids.length, 1272);
  for (const id of ids) {
    const e = map[id];
    assert.ok(e, `thiếu ${id}`);
    assert.equal(typeof e.vi, 'string');
    assert.equal(typeof e.duyet, 'boolean');
    assert.ok(!/[぀-ヿ]/.test(e.vi), `${id}: bản dịch còn kana`);
  }
});

test('build: q.vi chỉ có ở câu đã duyệt và đúng bằng bản dịch đã duyệt', () => {
  const map = JSON.parse(fs.readFileSync(SRC, 'utf8'));
  for (const item of allQuestions()) {
    assert.equal(item.vi || '', D.approvedText(map, item.id), item.id);
  }
});
