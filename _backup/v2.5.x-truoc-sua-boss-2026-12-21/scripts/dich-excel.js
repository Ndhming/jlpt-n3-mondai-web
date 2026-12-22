/**
 * Bảng duyệt bản dịch câu đề (Excel, riêng tư trong tai-nguyen/).
 *
 *   npm run dich:xuat     scripts/dich-cau-de.json → tai-nguyen/duyet-dich.xlsx
 *                         (đã có file thì dừng, tránh ghi đè chỗ đang duyệt; thêm --ghi-de để ghi đè)
 *   npm run dich:nhap     tai-nguyen/duyet-dich.xlsx → scripts/dich-cau-de.json
 *                         "Sửa thành" có chữ → thay bản dịch + duyệt; "Duyệt (x)" = x → duyệt.
 *
 * Đọc/ghi gói xlsx bằng XLSX.CFB (quy tắc dự án). Chèn "cố định dòng tiêu đề" vào XML sheet
 * vì bản xlsx@0.18.5 cộng đồng không tự ghi được.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');
const D = require('./lib/dich.js');

const ROOT = path.join(__dirname, '..');
const XLSX_FILE = path.join(ROOT, 'tai-nguyen', 'duyet-dich.xlsx');
const SRC = path.join(__dirname, 'dich-cau-de.json');
const SHEET = m => `Mondai ${m}`;

const FROZEN = '<sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' +
  '<selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView>';

/** Tạo nội dung file xlsx (Buffer) từ danh sách câu + map bản dịch. */
function buildWorkbook(questions, map) {
  const sheets = D.reviewSheets(questions, map);
  const wb = XLSX.utils.book_new();
  for (let m = 1; m <= 5; m++) {
    const aoa = sheets[m];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = D.COL_WIDTH.map(wch => ({ wch }));
    ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: aoa.length - 1, c: D.HEADER.length - 1 } }) };
    XLSX.utils.book_append_sheet(wb, ws, SHEET(m));
  }
  const raw = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  // Cố định dòng tiêu đề: sửa XML từng sheet trong gói zip bằng XLSX.CFB
  const zip = XLSX.CFB.read(raw, { type: 'buffer' });
  zip.FullPaths.forEach((p, i) => {
    if (!/xl\/worksheets\/sheet\d+\.xml$/.test(p)) return;
    const entry = zip.FileIndex[i];
    const xml = Buffer.from(entry.content).toString('utf8').replace('<sheetView workbookViewId="0"/>', FROZEN);
    entry.content = Buffer.from(xml, 'utf8');
    entry.size = entry.content.length;
  });
  return Buffer.from(XLSX.CFB.write(zip, { type: 'buffer', fileType: 'zip' }));
}

/** Đọc file xlsx (Buffer) → [{ id, duyet, suaThanh }] của mọi sheet "Mondai n". */
function readReview(buf) {
  const zip = XLSX.CFB.read(buf, { type: 'buffer' });
  const wb = XLSX.read(XLSX.CFB.write(zip, { type: 'buffer', fileType: 'zip' }), { type: 'buffer' });
  const rows = [];
  for (const name of wb.SheetNames) {
    if (!/^Mondai \d$/.test(name)) continue;
    rows.push(...D.parseReviewRows(XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '' })));
  }
  return rows;
}

function main() {
  const [cmd, flag] = process.argv.slice(2);
  const { loadQuestions, stats } = require('./dich-cau-de.js');
  const qs = loadQuestions();
  const map = JSON.parse(fs.readFileSync(SRC, 'utf8'));
  if (cmd === 'xuat') {
    if (fs.existsSync(XLSX_FILE) && flag !== '--ghi-de') {
      console.error(`Đã có ${path.relative(ROOT, XLSX_FILE)} — có thể bạn đang duyệt dở.\n` +
        'Chạy "npm run dich:nhap" trước để lưu phần đã duyệt, rồi "npm run dich:xuat -- --ghi-de" nếu muốn xuất lại.');
      process.exit(1);
    }
    fs.writeFileSync(XLSX_FILE, buildWorkbook(qs, map));
    console.log(`Đã xuất ${qs.length} câu → ${XLSX_FILE}`);
    console.table(stats(qs, map));
  } else if (cmd === 'nhap') {
    const r = D.applyReview(map, readReview(fs.readFileSync(XLSX_FILE)));
    fs.writeFileSync(SRC, JSON.stringify(map, null, 1) + '\n');
    console.log(`Đã nhập: ${r.approved} câu được duyệt (trong đó ${r.edited} câu sửa bản dịch).` +
      (r.unknown.length ? ` Id lạ: ${r.unknown.join(', ')}` : ''));
    console.table(stats(qs, map));
  } else {
    console.log('Dùng: node scripts/dich-excel.js xuat [--ghi-de] | nhap');
    process.exit(2);
  }
}

if (require.main === module) main();
module.exports = { buildWorkbook, readReview };
