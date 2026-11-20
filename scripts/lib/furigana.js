/**
 * Tính furigana (dùng khi build, không chạy trên web). Kết quả cho mỗi câu: danh sách đoạn [vị trí, độ dài, cách đọc]
 * — chỉ phủ phần Hán tự, okurigana để nguyên: 落ち着いた → [[0,1,"お"],[2,1,"つ"]].
 */
'use strict';

const KANJI = /[\p{Script=Han}々〆ヶ]/u;
const hira = s => String(s || '').replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Căn cách đọc cho một từ: 落ち着い + おちつい → [[0,1,"お"],[2,1,"つ"]] (vị trí tính trong từ).
 * Không căn được (đọc đặc biệt như 今日 / 一人) → cả cụm Hán tự nhận nguyên cách đọc phần tương ứng.
 */
function align(surface, reading) {
  const chars = Array.from(surface);
  if (!chars.some(c => KANJI.test(c))) return [];
  const r = hira(reading);
  if (!r) return [];
  // Chia thành các cụm: Hán tự liên tiếp / ký tự khác
  const runs = [];
  chars.forEach(c => {
    const k = KANJI.test(c);
    const last = runs[runs.length - 1];
    if (last && last.k === k) last.text += c; else runs.push({ k, text: c });
  });
  const re = new RegExp('^' + runs.map(run => (run.k ? '(.+?)' : escRe(hira(run.text)))).join('') + '$');
  const m = re.exec(r);
  const segs = [];
  if (m) {
    let pos = 0, g = 1;
    for (const run of runs) {
      const len = run.text.length;  // độ dài theo đơn vị UTF-16 (khớp với String.indexOf / slice trên web)
      if (run.k) segs.push([pos, len, m[g++]]);
      pos += len;
    }
    return segs;
  }
  // Cách đọc không gồm đuôi kana của từ (上品な ↔ じょうひん): căn phần trước đuôi
  const tail = /[^\p{Script=Han}々〆ヶ]+$/u.exec(surface);
  if (tail && tail.index > 0) {
    const head = align(surface.slice(0, tail.index), reading);
    if (head.length && head.every(([, , rd]) => rd)) return head;
  }
  // Không khớp: gắn cả từ (bỏ okurigana đầu / cuối nếu trùng)
  let start = 0, end = surface.length, rs = r;
  while (start < end && !KANJI.test(surface[start]) && rs[0] === hira(surface[start])) { start++; rs = rs.slice(1); }
  while (end > start && !KANJI.test(surface[end - 1]) && rs.slice(-1) === hira(surface[end - 1])) { end--; rs = rs.slice(0, -1); }
  return rs ? [[start, end - start, rs]] : [];
}

/** Từ kết quả tách từ của kuromoji (surface_form, reading) → đoạn furigana cho cả câu */
function fromTokens(tokens) {
  const segs = [];
  let pos = 0;
  for (const t of tokens) {
    const s = t.surface_form;
    // Chỉ nhận cách đọc là kana (kuromoji đôi khi trả "々" / "*" cho ký tự lẻ)
    if (t.reading && /^[぀-ヿー]+$/.test(t.reading) && KANJI.test(s)) for (const [a, l, r] of align(s, t.reading)) segs.push([pos + a, l, r]);
    pos += s.length;
  }
  return segs;
}

/**
 * Ghi đè cách đọc đã biết chắc (đáp án đề, cách đọc trong sheet từ vựng) cho mọi chỗ `word` xuất hiện trong `text`.
 * Trả về danh sách đoạn mới (đã sắp xếp).
 */
function applyKnown(text, segs, word, reading, starts) {
  if (!word || !reading || !KANJI.test(word)) return segs;
  const fixed = align(word, reading);
  if (!fixed.length) return segs;
  let out = segs.slice();
  for (let i = text.indexOf(word); i >= 0; i = text.indexOf(word, i + word.length)) {
    // starts: vị trí đầu từ theo kuromoji — chỉ ghi đè khi từ bắt đầu đúng ranh giới (không gắn しま vào 島 trong 半島)
    if (starts && !starts.has(i)) continue;
    const a = i, b = i + word.length;
    out = out.filter(([s, l]) => s + l <= a || s >= b);
    fixed.forEach(([s, l, r]) => out.push([a + s, l, r]));
  }
  return out.sort((x, y) => x[0] - y[0]);
}

/** Vị trí bắt đầu của từng từ (token) trong câu */
function tokenStarts(tokens) {
  const set = new Set();
  let pos = 0;
  for (const t of tokens) { set.add(pos); pos += t.surface_form.length; }
  return set;
}

/** Cách đọc mà đoạn furigana gán cho vùng [start, start+len) (dùng để đối chiếu với đáp án) */
function readingAt(text, segs, start, len) {
  let out = '';
  for (let i = start; i < start + len;) {
    const seg = segs.find(([s]) => s === i);
    if (seg) { out += seg[2]; i += seg[1]; } else { out += hira(text[i]); i++; }
  }
  return out;
}

module.exports = { align, fromTokens, applyKnown, tokenStarts, readingAt, hira, KANJI };
