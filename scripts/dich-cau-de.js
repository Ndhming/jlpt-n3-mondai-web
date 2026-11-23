/**
 * Quản lý file bản dịch câu đề scripts/dich-cau-de.json (dữ liệu lấy từ public/data/ đã build).
 *
 *   node scripts/dich-cau-de.js khung              tạo / cập nhật khung cho mọi câu (không ghi đè bản dịch có sẵn)
 *   node scripts/dich-cau-de.js lo [n] [mondai]    in n câu tiếp theo chưa dịch (mặc định 50), dạng gọn để dịch
 *   node scripts/dich-cau-de.js ghi <file.json>    gộp một lượt dịch { id: "bản dịch" | {vi, ghiChu} } vào file nguồn
 *   node scripts/dich-cau-de.js thongke            thống kê đã dịch / đã duyệt theo Mondai
 */
'use strict';

const fs = require('fs');
const path = require('path');
const D = require('./lib/dich.js');

const ROOT = path.join(__dirname, '..');
const DATA = path.join(ROOT, 'public', 'data');
const SRC = path.join(__dirname, 'dich-cau-de.json');

function loadQuestions() {
  const files = {};
  for (const f of ['mondai1.json', 'mondai2.json', 'mondai3.json', 'mondai4.json', 'mondai5.json', 'tong-hop.json'])
    files[f] = JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));
  return D.listQuestions(files);
}
const loadMap = () => (fs.existsSync(SRC) ? JSON.parse(fs.readFileSync(SRC, 'utf8')) : {});
const saveMap = map => fs.writeFileSync(SRC, JSON.stringify(map, null, 1) + '\n');

function stats(qs, map) {
  const rows = {};
  for (const q of qs) {
    const k = (q.nguon === 'tong-hop' ? 'TH ' : '') + 'M' + q.mondai;
    const r = rows[k] || (rows[k] = { cau: 0, dich: 0, duyet: 0, ghiChu: 0 });
    const e = map[q.id] || {};
    r.cau++; if (e.vi) r.dich++; if (e.duyet) r.duyet++; if (e.ghiChu) r.ghiChu++;
  }
  return rows;
}

function main() {
  const [cmd, a, b] = process.argv.slice(2);
  const qs = loadQuestions();
  if (cmd === 'khung') {
    const { map, added, orphans } = D.syncSkeleton(loadMap(), qs.map(q => q.id));
    saveMap(map);
    console.log(`Khung: ${qs.length} câu, thêm mới ${added}.`);
    if (orphans.length) console.log(`Cảnh báo: ${orphans.length} id không còn trong đề: ${orphans.slice(0, 10).join(', ')}`);
  } else if (cmd === 'lo') {
    const map = loadMap();
    const n = Number(a) || 50;
    const pending = qs.filter(q => !(map[q.id] && map[q.id].vi) && (!b || String(q.mondai) === b));
    for (const q of pending.slice(0, n)) {
      const extra = [q.target && `hỏi:${q.target}`, q.mondai !== 5 && q.mondai !== 3 && `đáp:${q.dapAn}`, q.tu && `từ:${q.tu}=${q.nghia}`].filter(Boolean).join(' | ');
      console.log(`${q.id}\tM${q.mondai}\t${q.ja}${extra ? '\t' + extra : ''}`);
    }
    console.log(`— còn ${pending.length} câu chưa dịch${b ? ' (Mondai ' + b + ')' : ''}`);
  } else if (cmd === 'ghi') {
    const map = loadMap();
    const batch = JSON.parse(fs.readFileSync(path.resolve(a), 'utf8'));
    const r = D.mergeBatch(map, batch);
    saveMap(map);
    console.log(`Đã ghi ${r.written} câu.` + (r.unknown.length ? ` Id lạ: ${r.unknown.join(', ')}` : '') + (r.lockedSkipped.length ? ` Bỏ qua (đã duyệt): ${r.lockedSkipped.join(', ')}` : ''));
  } else if (cmd === 'thongke') {
    console.table(stats(qs, loadMap()));
  } else {
    console.log('Dùng: node scripts/dich-cau-de.js khung | lo [n] [mondai] | ghi <file.json> | thongke');
    process.exit(2);
  }
}

if (require.main === module) main();
module.exports = { loadQuestions, stats };
