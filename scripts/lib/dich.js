/**
 * Dịch câu đề — hàm thuần (không đọc/ghi file), dùng chung cho script dịch, xuất/nhập Excel và build-data.
 *
 * File nguồn bản dịch: scripts/dich-cau-de.json  { "<id câu>": { vi, duyet, ghiChu } }
 */
'use strict';

const BLANK = '（　）';

/** Câu tiếng Nhật cần dịch theo dạng Mondai: M3 điền đáp án vào （　）, M5 lấy câu đúng, còn lại lấy cả câu. */
function sourceText(q, mondai) {
  const correct = q.choices[q.answer - 1];
  if (mondai === 3) return q.prompt.includes(BLANK) ? q.prompt.replace(BLANK, correct) : q.prompt;
  if (mondai === 5) return correct;
  return q.prompt;
}

/**
 * Danh sách mọi câu theo thứ tự Mondai 1→5 rồi Tổng hợp, kèm thông tin để dịch / duyệt.
 * files: { 'mondai1.json': data, …, 'tong-hop.json': data }
 */
function listQuestions(files) {
  const vocab = new Map();
  for (let m = 1; m <= 5; m++) for (const v of (files[`mondai${m}.json`] || {}).vocab || []) vocab.set(v.id, v);
  const out = [];
  const push = (q, mondai, set, nguon) => {
    const v = q.vocab ? vocab.get(q.vocab) : null;
    out.push({
      id: q.id, mondai, nguon, de: set.title || set.id,
      ja: sourceText(q, mondai),
      target: q.target || '',
      dapAn: q.choices[q.answer - 1],
      tu: v ? v.kanji : '',
      nghia: v ? v.meaning : ''
    });
  };
  for (let m = 1; m <= 5; m++) {
    const d = files[`mondai${m}.json`];
    if (d) for (const s of d.sets) for (const q of s.questions) push(q, m, s, 'bai-tap');
  }
  const th = files['tong-hop.json'];
  if (th) for (const s of th.sets) for (const q of s.questions) push(q, s.mondai, s, 'tong-hop');
  return out;
}

const emptyEntry = () => ({ vi: '', duyet: false, ghiChu: '' });

/** Thêm khung cho id mới, giữ nguyên bản dịch cũ. Trả về { map, added, orphans } (orphans: id không còn trong đề). */
function syncSkeleton(map, ids) {
  const out = {};
  let added = 0;
  for (const id of ids) {
    if (map[id]) out[id] = Object.assign(emptyEntry(), map[id]);
    else { out[id] = emptyEntry(); added++; }
  }
  const idSet = new Set(ids);
  const orphans = Object.keys(map).filter(id => !idSet.has(id));
  for (const id of orphans) out[id] = map[id]; // giữ lại, chỉ cảnh báo
  return { map: out, added, orphans };
}

/** Gộp một lượt dịch { id: "bản dịch" | { vi, ghiChu } } vào map. Không đụng tới câu đã duyệt. */
function mergeBatch(map, batch) {
  const res = { written: 0, unknown: [], lockedSkipped: [] };
  for (const [id, val] of Object.entries(batch)) {
    const e = map[id];
    if (!e) { res.unknown.push(id); continue; }
    if (e.duyet) { res.lockedSkipped.push(id); continue; }
    const obj = typeof val === 'string' ? { vi: val } : val;
    if (obj.vi != null) e.vi = String(obj.vi).trim();
    if (obj.ghiChu != null) e.ghiChu = String(obj.ghiChu).trim();
    res.written++;
  }
  return res;
}

/**
 * Áp dòng duyệt từ Excel: "Sửa thành" có chữ → thay vi + duyệt; "Duyệt" = x → duyệt.
 * rows: [{ id, duyet, suaThanh }]
 */
function applyReview(map, rows) {
  const res = { approved: 0, edited: 0, unknown: [] };
  for (const r of rows) {
    const id = String(r.id || '').trim();
    if (!id) continue;
    const e = map[id];
    if (!e) { res.unknown.push(id); continue; }
    const fix = String(r.suaThanh == null ? '' : r.suaThanh).trim();
    const ok = /^x$/i.test(String(r.duyet == null ? '' : r.duyet).trim());
    if (fix) { e.vi = fix; e.duyet = true; res.edited++; res.approved++; }
    else if (ok && e.vi) { e.duyet = true; res.approved++; }
  }
  return res;
}

/** Bản dịch được đưa lên web: chỉ câu đã duyệt và có chữ. */
function approvedText(map, id) {
  const e = map && map[id];
  return e && e.duyet && e.vi ? e.vi : '';
}

// ---------------------------------------------------------------------------
// Bảng duyệt Excel
// ---------------------------------------------------------------------------
const HEADER = ['id', 'Mondai', 'Đề', 'Câu tiếng Nhật', 'Đáp án đúng', 'Bản dịch', 'Ghi chú của Claude', 'Duyệt (x)', 'Sửa thành'];
const COL_WIDTH = [14, 8, 18, 56, 18, 56, 34, 9, 40];

/** Dòng bảng duyệt theo từng Mondai: { 1: [[...HEADER], [...]], … }. Câu đã duyệt điền sẵn "x". */
function reviewSheets(questions, map) {
  const sheets = {};
  for (let m = 1; m <= 5; m++) sheets[m] = [HEADER.slice()];
  for (const q of questions) {
    const e = map[q.id] || {};
    const de = q.nguon === 'tong-hop' ? `Dự đoán · ${q.de}` : q.de;
    // M5 câu tiếng Nhật đã là câu đúng → cột đáp án ghi từ được hỏi cho dễ đối chiếu
    const dapAn = q.mondai === 5 ? (q.tu || '') : q.dapAn;
    sheets[q.mondai].push([q.id, q.mondai, de, q.ja, dapAn, e.vi || '', e.ghiChu || '', e.duyet ? 'x' : '', '']);
  }
  return sheets;
}

/** Đọc lại các dòng của bảng duyệt (mảng 2 chiều có dòng tiêu đề) → [{ id, duyet, suaThanh }] */
function parseReviewRows(aoa) {
  if (!aoa.length) return [];
  const h = aoa[0].map(x => String(x).trim());
  const col = name => {
    const i = h.indexOf(name);
    if (i < 0) throw new Error(`Bảng duyệt thiếu cột "${name}"`);
    return i;
  };
  const ci = col('id'), cd = col('Duyệt (x)'), cs = col('Sửa thành');
  return aoa.slice(1).filter(r => String(r[ci] || '').trim()).map(r => ({ id: r[ci], duyet: r[cd], suaThanh: r[cs] }));
}

module.exports = {
  BLANK, sourceText, listQuestions, syncSkeleton, mergeBatch, applyReview, approvedText,
  HEADER, COL_WIDTH, reviewSheets, parseReviewRows
};
