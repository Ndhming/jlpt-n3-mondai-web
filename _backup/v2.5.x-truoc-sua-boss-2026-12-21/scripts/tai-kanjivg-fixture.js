/**
 * Tải 1 lần dữ liệu nét KanjiVG (CC BY-SA 3.0, cùng bản r20250816 web đang dùng) cho 20 chữ N3 phổ biến
 * → tests/fixtures/kanjivg/<chữ-hex>.json ({ ch, paths: [d…], nums: [{x,y,n}…] }). npm test chỉ đọc file này, không gọi mạng.
 * Chạy: node scripts/tai-kanjivg-fixture.js   (thêm --ghi-de để tải lại)
 */
'use strict';
const fs = require('fs');
const path = require('path');

const BASE = 'https://cdn.jsdelivr.net/gh/KanjiVG/kanjivg@r20250816/kanji/';
const CHARS = '一人日大学生先年時間気電話語読書雨道前心';
const OUT = path.join(__dirname, '..', 'tests', 'fixtures', 'kanjivg');

/** Lấy thuộc tính d của các path nét (id có "-s"), theo đúng thứ tự trong file — giống strokes.js */
function extractPaths(svg) {
  const out = [];
  const re = /<path\b[^>]*>/g;
  let m;
  while ((m = re.exec(svg))) {
    const tag = m[0];
    const id = /\bid="([^"]*)"/.exec(tag);
    const d = /\bd="([^"]*)"/.exec(tag);
    if (id && id[1].includes('-s') && d) out.push(d[1]);
  }
  return out;
}

/** Vị trí số thứ tự nét (giống strokes.js) */
function extractNums(svg) {
  const out = [];
  const re = /<text\b[^>]*transform="matrix\(1 0 0 1 ([\d.]+) ([\d.]+)\)"[^>]*>([^<]*)<\/text>/g;
  let m;
  while ((m = re.exec(svg))) out.push({ x: +m[1], y: +m[2], n: m[3] });
  return out;
}

async function main() {
  const force = process.argv.includes('--ghi-de');
  fs.mkdirSync(OUT, { recursive: true });
  for (const ch of CHARS) {
    const code = ch.codePointAt(0).toString(16).padStart(5, '0');
    const file = path.join(OUT, code + '.json');
    if (fs.existsSync(file) && !force) { console.log('có rồi', ch); continue; }
    const res = await fetch(BASE + code + '.svg');
    if (!res.ok) throw new Error(`${ch}: HTTP ${res.status}`);
    const text = await res.text();
    const paths = extractPaths(text);
    const nums = extractNums(text);
    if (!paths.length) throw new Error(`${ch}: không có nét`);
    fs.writeFileSync(file, JSON.stringify({ ch, nguon: 'KanjiVG r20250816, CC BY-SA 3.0', paths, nums }, null, 1) + '\n');
    console.log('tải', ch, paths.length, 'nét');
  }
}

if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1); });
module.exports = { extractPaths, extractNums, CHARS };
