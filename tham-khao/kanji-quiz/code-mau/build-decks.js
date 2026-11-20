/**
 * Chuyển các file Excel được chọn trong Vocab/ thành JSON cho web: public/data/*.json
 * Chỉ những bộ khai báo trong DECKS mới được đưa lên web; các file khác trong Vocab/ vẫn riêng tư.
 *
 *   npm run decks        (= node scripts/build-decks.js)
 */
const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');
const { parseRows } = require('../public/js/lib/vocab.js');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'public', 'data');

const DECKS = [
  {
    id: 'n3',
    title: 'Kanji N3',
    level: 'N3',
    desc: 'Bộ Kanji N3 tổng hợp',
    source: 'Vocab/TuVung_Kanji_N3.xlsx'
  },
  {
    id: 'n2n3',
    title: 'Kanji N2–N3',
    level: 'N2–N3',
    desc: 'Tổng hợp Kanji N2 và N3',
    source: 'Vocab/Tổng hợp 808 Từ vựng Kanji N3 - N2 (Đã lọc trùng & Bố trí theo Bài).xlsx'
  },
  {
    id: 'n2gt',
    title: 'Từ vựng N2 giáo trình',
    level: 'N2',
    desc: 'Theo giáo trình, chia thành từng phần',
    source: 'Vocab/Từ Vựng N2 - giáo trình/tu vung N2 cực mạnh.xlsx',
    // Mỗi file tu_vung_N2_*.xlsx là một phần của bộ lớn (theo cột STT)
    partsDir: 'Vocab/Từ Vựng N2 - giáo trình',
    partsPattern: /^tu_vung_N2_.+\.xlsx$/i
  }
];

function readRows(file) {
  const wb = XLSX.readFile(path.join(ROOT, file));
  return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
}

// Phần = khoảng STT [min, max] của từng file con, quy đổi thành vị trí trong bộ lớn
function buildParts(deck, rows) {
  const sttToIndex = new Map();
  const kanjiOrder = parseRows(rows).words.map(w => w.kanji);
  rows.slice(1).forEach(r => {
    const idx = kanjiOrder.indexOf(String(r[1] || '').trim());
    if (idx >= 0 && r[0] !== '') sttToIndex.set(Number(r[0]), idx);
  });

  const files = fs.readdirSync(path.join(ROOT, deck.partsDir)).filter(f => deck.partsPattern.test(f));
  const ranges = files.map(f => {
    const stts = readRows(path.join(deck.partsDir, f)).slice(1).map(r => Number(r[0])).filter(Number.isFinite);
    return { min: Math.min(...stts), max: Math.max(...stts) };
  }).sort((a, b) => a.min - b.min);

  return ranges.map((r, i) => {
    const idxs = [...sttToIndex].filter(([stt]) => stt >= r.min && stt <= r.max).map(([, idx]) => idx);
    return { id: 'p' + (i + 1), title: `Phần ${i + 1}`, from: Math.min(...idxs), to: Math.max(...idxs) + 1, range: `${r.min}–${r.max}` };
  });
}

fs.mkdirSync(OUT, { recursive: true });
const manifest = [];

for (const deck of DECKS) {
  const rows = readRows(deck.source);
  const { words, duplicates } = parseRows(rows);
  const file = deck.id + '.json';
  fs.writeFileSync(path.join(OUT, file), JSON.stringify(words.map(w => [w.kanji, w.hiragana, w.han, w.meaning])));

  const entry = { id: deck.id, title: deck.title, level: deck.level, desc: deck.desc, file, count: words.length };
  if (deck.partsDir) entry.parts = buildParts(deck, rows);
  manifest.push(entry);
  console.log(`${deck.id}: ${words.length} từ${duplicates ? ` (bỏ ${duplicates} từ trùng)` : ''}${entry.parts ? `, ${entry.parts.length} phần` : ''}`);
}

fs.writeFileSync(path.join(OUT, 'decks.json'), JSON.stringify(manifest, null, 2));
console.log('→ public/data/decks.json');
